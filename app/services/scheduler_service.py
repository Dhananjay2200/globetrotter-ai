"""
GlobeTrotter AI - Automation & Scaling Scheduler Service.
Target: 200 high-quality, verified travel blog posts per 24 hours.
Pacing: 1 post every 5 minutes (300 seconds).
Features:
  - Persistent state stored in PostgreSQL (system_settings) so CI/CD deploys
    and server restarts automatically resume Autopilot without stopping.
  - Single-leader PID locking across multi-worker uvicorn/gunicorn/pm2 setups.
  - 100% Autonomous worldwide region and category balancing.
  - Automatic publishing of quality-passed articles.
"""

import json
import os
import threading
import time
from datetime import datetime, timezone, timedelta
from typing import Dict, Any, List, Optional, Callable
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database.session import SessionLocal
from app.database.models import Article, SystemSetting
from app.graph.workflow import run_globetrotter_pipeline
from app.services.publisher_service import publish_article
from app.utils.logging import logger

AUTOMATION_STATE_KEY = "automation_state"


def _pid_is_alive(pid: Optional[int]) -> bool:
    """Checks whether a local worker PID is still running."""
    if not pid or not isinstance(pid, int) or pid <= 0:
        return False
    if pid == os.getpid():
        return True
    try:
        os.kill(pid, 0)
        return True
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    except (OSError, SystemError, ValueError):
        return False


def _parse_iso(val: Optional[str]) -> Optional[datetime]:
    if not val:
        return None
    try:
        dt = datetime.fromisoformat(val)
        if dt.tzinfo is None:
            return dt.replace(tzinfo=timezone.utc)
        return dt
    except Exception:
        return None


class AutomationManager:
    """
    Singleton Manager for the 24/7 autonomous 200 articles/day publishing engine.
    Persists desired running state and counters in PostgreSQL `system_settings`.
    """

    def __init__(self):
        self._state_lock = threading.Lock()
        self._thread: Optional[threading.Thread] = None
        self._stop_event = threading.Event()
        self._shutdown_preserving_state = False

        settings = get_settings()
        self.interval_seconds = 300
        self.daily_target = int(getattr(settings, "DAILY_ARTICLE_LIMIT", 200) or 200)
        self._ist = timezone(timedelta(hours=5, minutes=30))
        self.current_day = datetime.now(self._ist).date()

        # Runtime Statistics & Telemetry (mirrored to DB)
        self.articles_generated_today = 0
        self.total_runs = 0
        self.successful_runs = 0
        self.failed_runs = 0
        self.last_run_at: Optional[datetime] = None
        self.next_run_at: Optional[datetime] = None
        self.started_at: Optional[datetime] = None
        self.logs: List[str] = []
        self._max_logs = 100

        self._mem_state: Dict[str, Any] = {
            "is_running": False,
            "interval_seconds": self.interval_seconds,
            "daily_target": self.daily_target,
            "total_runs": 0,
            "successful_runs": 0,
            "failed_runs": 0,
            "started_at": None,
            "last_run_at": None,
            "next_run_at": None,
            "owner_pid": None,
        }

    @property
    def _is_running(self) -> bool:
        return bool(self._mem_state.get("is_running"))

    @_is_running.setter
    def _is_running(self, value: bool) -> None:
        self._mem_state["is_running"] = bool(value)

    def _default_state(self, default_running: bool = False) -> Dict[str, Any]:
        return {
            "is_running": default_running,
            "interval_seconds": self.interval_seconds,
            "daily_target": self.daily_target,
            "total_runs": self.total_runs,
            "successful_runs": self.successful_runs,
            "failed_runs": self.failed_runs,
            "started_at": self.started_at.isoformat() if self.started_at else None,
            "last_run_at": self.last_run_at.isoformat() if self.last_run_at else None,
            "next_run_at": self.next_run_at.isoformat() if self.next_run_at else None,
            "owner_pid": self._mem_state.get("owner_pid"),
        }

    def _read_state(self, prefer_mem_if_no_row: bool = True) -> Dict[str, Any]:
        settings = get_settings()
        if settings.APP_ENV == "testing":
            return dict(self._mem_state)

        state = dict(self._mem_state) if prefer_mem_if_no_row else self._default_state(False)
        db = SessionLocal()
        try:
            row = db.query(SystemSetting).filter(SystemSetting.key == AUTOMATION_STATE_KEY).first()
            if row and row.value:
                loaded = json.loads(row.value)
                if isinstance(loaded, dict):
                    state.update(loaded)
                    self._mem_state.update(state)
        except Exception as exc:
            logger.debug(f"[Automation] Using in-memory fallback reading state: {exc}")
        finally:
            db.close()
        return state

    def _mutate_state(self, mutator: Callable[[Dict[str, Any]], Any], create_default_running: bool = False) -> Dict[str, Any]:
        settings = get_settings()
        with self._state_lock:
            state = dict(self._mem_state)
            if settings.APP_ENV == "testing":
                mutator(state)
                self._mem_state.update(state)
                return state

            db = SessionLocal()
            try:
                query = db.query(SystemSetting).filter(SystemSetting.key == AUTOMATION_STATE_KEY)
                if db.bind and db.bind.dialect.name == "postgresql":
                    query = query.with_for_update()
                row = query.first()

                if row and row.value:
                    loaded = json.loads(row.value)
                    if isinstance(loaded, dict):
                        state.update(loaded)
                elif create_default_running:
                    state["is_running"] = bool(settings.AUTO_START_AUTOMATION)

                mutator(state)
                serialized = json.dumps(state, default=str)
                if row is None:
                    row = SystemSetting(key=AUTOMATION_STATE_KEY, value=serialized)
                    db.add(row)
                else:
                    row.value = serialized
                db.commit()
                self._mem_state.update(state)
            except Exception as exc:
                db.rollback()
                logger.debug(f"[Automation] Persisting state fallback to memory: {exc}")
                mutator(state)
                self._mem_state.update(state)
            finally:
                db.close()
            return state

    def add_log(self, message: str):
        """Appends timestamped message to recent memory log buffer."""
        now_str = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
        formatted = f"[{now_str}] {message}"
        self.logs.append(formatted)
        if len(self.logs) > self._max_logs:
            self.logs.pop(0)
        logger.info(f"[Automation Daemon] {message}")

    def _published_today_count(self) -> int:
        db: Session = SessionLocal()
        try:
            now_ist = datetime.now(self._ist)
            today_start = datetime(now_ist.year, now_ist.month, now_ist.day, tzinfo=self._ist).astimezone(timezone.utc)
            count = db.query(Article).filter(
                Article.status == "published",
                Article.published_at >= today_start,
            ).count()
            self.articles_generated_today = max(self.articles_generated_today, count)
            return self.articles_generated_today
        except Exception:
            return self.articles_generated_today
        finally:
            db.close()

    def get_status(self) -> Dict[str, Any]:
        """Returns the current state and telemetry of the automation daemon."""
        state = self._read_state(prefer_mem_if_no_row=True)
        is_running = bool(state.get("is_running"))
        interval_seconds = int(state.get("interval_seconds") or self.interval_seconds or 300)
        daily_target = int(state.get("daily_target") or self.daily_target or 200)
        next_run_dt = _parse_iso(state.get("next_run_at")) or self.next_run_at
        last_run_dt = _parse_iso(state.get("last_run_at")) or self.last_run_at
        started_dt = _parse_iso(state.get("started_at")) or self.started_at

        seconds_until_next = None
        if is_running and next_run_dt:
            delta = (next_run_dt - datetime.now(timezone.utc)).total_seconds()
            seconds_until_next = max(0, int(delta))

        # Check 24-hour IST rollover (12:00 AM IST)
        today_date = datetime.now(self._ist).date()
        if today_date != self.current_day:
            self.articles_generated_today = 0
            self.current_day = today_date

        # Query database counts: articles published today (IST) vs all-time totals
        db: Session = SessionLocal()
        try:
            now_ist = datetime.now(self._ist)
            today_start = datetime(now_ist.year, now_ist.month, now_ist.day, tzinfo=self._ist).astimezone(timezone.utc)
            today_count = db.query(Article).filter(
                Article.status == "published",
                Article.published_at >= today_start
            ).count()
            total_articles = db.query(Article).count()
            total_published = db.query(Article).filter(Article.status == "published").count()
            current_today = max(self.articles_generated_today, today_count)
        except Exception:
            current_today = self.articles_generated_today
            total_articles = 0
            total_published = 0
        finally:
            db.close()

        # Calculate time until next midnight UTC reset
        now_utc = datetime.now(timezone.utc)
        midnight_utc = (now_utc + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
        seconds_until_reset = int((midnight_utc - now_utc).total_seconds())

        return {
            "is_running": is_running,
            "interval_seconds": interval_seconds,
            "interval_minutes": round(interval_seconds / 60, 2),
            "daily_target": daily_target,
            "articles_generated_today": current_today,
            "total_articles": total_articles,
            "total_published": total_published,
            "progress_percent": round(min(100.0, (current_today / daily_target) * 100), 1) if daily_target > 0 else 0.0,
            "current_cycle_date": today_date.isoformat(),
            "seconds_until_reset": seconds_until_reset,
            "total_runs": int(state.get("total_runs") or self.total_runs),
            "successful_runs": int(state.get("successful_runs") or self.successful_runs),
            "failed_runs": int(state.get("failed_runs") or self.failed_runs),
            "started_at": started_dt.isoformat() if started_dt else None,
            "last_run_at": last_run_dt.isoformat() if last_run_dt else None,
            "next_run_at": next_run_dt.isoformat() if next_run_dt else None,
            "seconds_until_next_run": seconds_until_next,
            "recent_logs": self.logs[-15:],
        }

    def execute_single_autonomous_iteration(self) -> Dict[str, Any]:
        """
        Executes one full autonomous cycle:
          Discovery -> Dedup -> Research -> Writer -> SEO -> Media -> Quality Gate -> Publish.
        """
        now_utc = datetime.now(timezone.utc)
        self.total_runs += 1
        self.last_run_at = now_utc

        def _mark_run_start(s: Dict[str, Any]) -> None:
            s["total_runs"] = max(int(s.get("total_runs") or 0) + 1, self.total_runs)
            s["last_run_at"] = now_utc.isoformat()

        self._mutate_state(_mark_run_start)
        self.add_log(f"Starting Autonomous Generation Iteration #{self.total_runs}...")

        try:
            from app.api.routes.admin_ops import get_quality_threshold
            final_state = run_globetrotter_pipeline(initial_state={
                "quality_threshold": get_quality_threshold(),
                "max_revisions": 1,
            })

            status = final_state.get("status")

            if status == "duplicate_rejected":
                reason = final_state.get("deduplication_reason", "Topic already exists")
                self.add_log(f"Topic was flagged as duplicate ({reason}). Retrying novel angle on next cycle.")
                return {"success": False, "status": status, "reason": reason}

            article_id = final_state.get("article_id")
            quality_score = final_state.get("quality_score")
            destination = final_state.get("destination")
            country = final_state.get("country")
            title = final_state.get("article_title")

            if status == "quality_passed" and article_id:
                db: Session = SessionLocal()
                try:
                    job, payload = publish_article(db=db, article_id=article_id)
                    self.successful_runs += 1
                    self.articles_generated_today += 1
                    self._mutate_state(
                        lambda s: s.__setitem__("successful_runs", max(int(s.get("successful_runs") or 0) + 1, self.successful_runs))
                    )

                    self.add_log(
                        f"SUCCESS! Published Article ID {article_id} ('{destination}', {country}) | "
                        f"Score: {quality_score}/10 | URL: {payload['website_url']} | "
                        f"Today's Progress: {self.articles_generated_today}/{self.daily_target}"
                    )

                    return {
                        "success": True,
                        "status": "published",
                        "article_id": article_id,
                        "title": title,
                        "destination": destination,
                        "country": country,
                        "quality_score": quality_score,
                        "website_url": payload["website_url"],
                        "job_id": job.id,
                    }
                finally:
                    db.close()
            else:
                self.failed_runs += 1
                self._mutate_state(
                    lambda s: s.__setitem__("failed_runs", max(int(s.get("failed_runs") or 0) + 1, self.failed_runs))
                )
                self.add_log(f"Article ID {article_id} status is '{status}'. Marked for manual review.")
                return {"success": False, "status": status, "article_id": article_id}

        except Exception as exc:
            self.failed_runs += 1
            self._mutate_state(
                lambda s: s.__setitem__("failed_runs", max(int(s.get("failed_runs") or 0) + 1, self.failed_runs))
            )
            self.add_log(f"Iteration error: {str(exc)}")
            logger.error(f"[Automation Manager] Pipeline exception: {exc}", exc_info=True)
            return {"success": False, "error": str(exc)}

    def _worker_loop(self, initial_delay: int = 0):
        """Background thread executing the recurring generation loop with persistent state checks."""
        my_pid = os.getpid()
        self.add_log(
            f"Worker loop started on PID {my_pid}. Target: {self.daily_target} posts/day. "
            f"Pacing: 1 post every {self.interval_seconds}s ({round(self.interval_seconds / 60, 2)} mins)."
        )

        def _sleep_checking_state(total_wait: int) -> bool:
            slept = 0
            while slept < total_wait and not self._stop_event.is_set():
                step = min(2, total_wait - slept)
                self._stop_event.wait(timeout=step)
                slept += step
                if self._stop_event.is_set():
                    return False
                live_st = self._read_state(prefer_mem_if_no_row=True)
                if not live_st.get("is_running"):
                    return False
                if live_st.get("owner_pid") not in (None, my_pid):
                    return False
            return not self._stop_event.is_set()

        try:
            if initial_delay > 0 and not _sleep_checking_state(initial_delay):
                return

            while not self._stop_event.is_set():
                st = self._read_state(prefer_mem_if_no_row=True)
                if not st.get("is_running"):
                    break
                if st.get("owner_pid") not in (None, my_pid):
                    break

                today_date = datetime.now(self._ist).date()
                if today_date != self.current_day:
                    self.articles_generated_today = 0
                    self.current_day = today_date
                    self.add_log(
                        f"New 24-hour cycle began for {today_date.isoformat()}. Daily counter reset to 0/{self.daily_target}."
                    )

                target = int(st.get("daily_target") or self.daily_target)
                interval = int(st.get("interval_seconds") or self.interval_seconds)
                published_today = self._published_today_count()

                if published_today >= target:
                    self.add_log(f"Daily target of {target} articles reached ({published_today}/{target})! Pausing until midnight IST.")
                    now_ist = datetime.now(self._ist)
                    tomorrow_ist = (now_ist + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
                    wait_seconds = max(1, int((tomorrow_ist - now_ist).total_seconds()))
                    if not _sleep_checking_state(wait_seconds):
                        break
                    self.articles_generated_today = 0
                    self.current_day = datetime.now(self._ist).date()
                    self.add_log(
                        f"24-hour cycle rolled over to {self.current_day.isoformat()}. Daily counter reset to 0/{target}."
                    )
                    continue

                self.execute_single_autonomous_iteration()

                next_time = datetime.now(timezone.utc) + timedelta(seconds=interval)
                self.next_run_at = next_time
                self._mutate_state(lambda s: s.__setitem__("next_run_at", next_time.isoformat()))
                self.add_log(f"Pacing cooldown. Next iteration scheduled at {next_time.strftime('%H:%M:%S UTC')}.")

                if not _sleep_checking_state(interval):
                    break
        finally:
            # Release worker leadership without turning off persisted desired is_running on restart
            def _release_owner(s: Dict[str, Any]) -> None:
                if s.get("owner_pid") == my_pid:
                    s["owner_pid"] = None

            self._mutate_state(_release_owner)
            self.add_log("Worker loop stopped.")

    def ensure_running_on_startup(self) -> bool:
        """
        Called during FastAPI lifespan startup by every worker.
        Ensures exactly ONE worker resumes Autopilot if enabled in DB/config so CI/CD deploys
        and restarts never turn off Autopilot.
        """
        settings = get_settings()
        if settings.APP_ENV == "testing":
            return False

        my_pid = os.getpid()
        claimed = {
            "won": False,
            "interval": self.interval_seconds,
            "target": self.daily_target,
            "delay": 10,
        }

        def _try_claim(s: Dict[str, Any]) -> None:
            if not s.get("is_running"):
                return
            owner = s.get("owner_pid")
            if owner and _pid_is_alive(owner):
                if owner == my_pid and self._thread and self._thread.is_alive():
                    return
                if owner != my_pid:
                    return

            interval = int(s.get("interval_seconds") or self.interval_seconds or 300)
            if interval == 432:
                interval = 300
                s["interval_seconds"] = 300
            target = int(s.get("daily_target") or self.daily_target or 200)
            next_dt = _parse_iso(s.get("next_run_at"))
            remaining = int((next_dt - datetime.now(timezone.utc)).total_seconds()) if next_dt else 10
            delay = max(10, min(interval, remaining))

            s["owner_pid"] = my_pid
            if not s.get("started_at"):
                s["started_at"] = datetime.now(timezone.utc).isoformat()
            s["next_run_at"] = (datetime.now(timezone.utc) + timedelta(seconds=delay)).isoformat()
            claimed["won"] = True
            claimed["interval"] = interval
            claimed["target"] = target
            claimed["delay"] = delay

        self._mutate_state(_try_claim, create_default_running=True)
        if claimed["won"] and not (self._thread and self._thread.is_alive()):
            self.interval_seconds = claimed["interval"]
            self.daily_target = claimed["target"]
            self.started_at = datetime.now(timezone.utc)
            self.next_run_at = self.started_at + timedelta(seconds=claimed["delay"])
            self._stop_event.clear()
            self._shutdown_preserving_state = False
            self._thread = threading.Thread(
                target=self._worker_loop,
                args=(claimed["delay"],),
                daemon=True,
            )
            self._thread.start()
            self.add_log(
                f"Autopilot auto-resumed on PID {my_pid} after startup (next run in {claimed['delay']}s)."
            )
            return True
        return False

    def release_leadership_on_shutdown(self) -> None:
        """Stops local worker thread on server shutdown/redeploy while preserving DB `is_running`."""
        self._shutdown_preserving_state = True
        self._stop_event.set()
        my_pid = os.getpid()

        def _release_only(s: Dict[str, Any]) -> None:
            if s.get("owner_pid") == my_pid:
                s["owner_pid"] = None

        self._mutate_state(_release_only)

    def start(self, interval_seconds: Optional[int] = None, daily_target: Optional[int] = None) -> bool:
        """Starts the autonomous generation engine in a background thread."""
        current = self._read_state(prefer_mem_if_no_row=True)
        owner = current.get("owner_pid")
        my_pid = os.getpid()

        if current.get("is_running"):
            if owner is None and self._thread and self._thread.is_alive():
                self.add_log("Start requested, but daemon is already active.")
                return False
            if owner == my_pid and (self._thread is None or self._thread.is_alive()):
                if self._thread is not None:
                    self.add_log("Start requested, but daemon is already active.")
                    return False
            if owner and owner != my_pid and _pid_is_alive(owner):
                self.add_log("Start requested, but daemon is already active on another worker.")
                return False
            if self._mem_state.get("is_running") and self._thread and self._thread.is_alive():
                self.add_log("Start requested, but daemon is already active.")
                return False

        if interval_seconds:
            self.interval_seconds = interval_seconds
        if daily_target:
            self.daily_target = daily_target

        now_utc = datetime.now(timezone.utc)
        self.started_at = now_utc
        self.next_run_at = now_utc

        def _activate(s: Dict[str, Any]) -> None:
            s["is_running"] = True
            s["interval_seconds"] = self.interval_seconds
            s["daily_target"] = self.daily_target
            s["owner_pid"] = my_pid
            s["started_at"] = now_utc.isoformat()
            s["next_run_at"] = now_utc.isoformat()

        self._mutate_state(_activate)
        self._stop_event.clear()
        self._shutdown_preserving_state = False

        self._thread = threading.Thread(target=self._worker_loop, args=(0,), daemon=True)
        self._thread.start()
        self.add_log("Autonomous Engine successfully initiated.")
        return True

    def stop(self) -> bool:
        """Stops the autonomous generation engine gracefully and persists paused state."""
        current = self._read_state(prefer_mem_if_no_row=True)
        is_thread_alive = bool(self._thread and self._thread.is_alive())
        if not current.get("is_running") and not is_thread_alive:
            self.add_log("Stop requested, but daemon is not running.")
            return False

        self.add_log("Stopping Autonomous Engine gracefully...")
        self._stop_event.set()
        self.next_run_at = None

        def _deactivate(s: Dict[str, Any]) -> None:
            s["is_running"] = False
            s["owner_pid"] = None
            s["next_run_at"] = None

        self._mutate_state(_deactivate)
        return True


# Global Singleton Instance
automation_manager = AutomationManager()
