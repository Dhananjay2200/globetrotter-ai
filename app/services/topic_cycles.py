"""Round-robin topic cycle telemetry for WorldTourism (IST day boundaries)."""
from __future__ import annotations

import math
from datetime import datetime
from typing import Any, Dict, Optional

from sqlalchemy.orm import Session

from app.services import travel_desk


def get_topic_cycle_stats(db: Session, daily_limit: Optional[int] = None) -> Dict[str, Any]:
    """Return round-robin cycle progress and per-category written/target counts."""
    data = travel_desk.tracker(db)
    rows = data.get("rows") or []
    limit = max(1, int(daily_limit or data.get("target") or 200))
    total_topics = len(rows)
    total_cycles = math.ceil(limit / total_topics) if total_topics else 0
    next_row = data.get("next")
    next_name = next_row["name"] if next_row else None

    if total_topics:
        completed_cycles = min(
            (r["today"] if r["today"] < r["target"] else total_cycles for r in rows),
            default=0,
        )
    else:
        completed_cycles = 0
    current_cycle = min(completed_cycles + 1, total_cycles) if total_cycles else 0

    topics = []
    for i, r in enumerate(rows):
        written_today = int(r.get("today") or 0)
        target_today = int(r.get("target") or 0)
        remaining = max(0, target_today - written_today)
        topics.append({
            "id": r.get("id"),
            "name": r["name"],
            "order": i + 1,
            "written_today": written_today,
            "target_today": target_today,
            "remaining_today": remaining,
            "total_written": int(r.get("total") or 0),
            "subtopics": r.get("subtopics") or [],
            "next_subtopic": r.get("nextSubtopic"),
            "is_next": r["name"] == next_name and remaining > 0,
            "in_current_cycle_done": remaining == 0 or written_today >= current_cycle,
        })

    return {
        "day": str(datetime.now(travel_desk.IST).date()),
        "daily_limit": limit,
        "total_topics": total_topics,
        "total_cycles": total_cycles,
        "completed_cycles": completed_cycles,
        "current_cycle": current_cycle,
        "published_today": int(data.get("publishedToday") or 0),
        "total_published_all_time": sum(t["total_written"] for t in topics),
        "next_topic": next_name,
        "topics": topics,
    }
