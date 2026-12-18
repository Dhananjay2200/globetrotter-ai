"""Run in a separate process. No production credentials, network, startup or publishing."""
import atexit
import os
import secrets
import socket
import logging
logging.disable(logging.WARNING)
import tempfile
import unittest
from datetime import datetime, timezone
from unittest.mock import patch, MagicMock
from pathlib import Path

tmp = tempfile.TemporaryDirectory()
os.environ.update(APP_ENV="testing", DATABASE_URL="sqlite:///"+Path(tmp.name,"isolated.db").as_posix(),
                  AUTO_START_AUTOMATION="false", ADMIN_USERNAME="testowner", ADMIN_PASSWORD=secrets.token_hex(),
                  ADMIN_EMAIL="test@example.org", TEAM_PASSWORD=secrets.token_hex(), ADMIN_EMAIL_OTP="false",
                  JWT_SECRET_KEY=secrets.token_hex(32), ALLOWED_HOSTS="testserver,localhost",
                  GOOGLE_APPLICATION_CREDENTIALS="", LECTO_API_KEY="",
                  GROQ_API_KEY="", NVIDIA_FALLBACK_MODEL="", GOOGLE_TRANSLATE_API_KEY="",
                  CLOUDFLARE_API_TOKEN="", SMTP_HOST="", SMTP_PASSWORD="", GOOGLE_TRANSLATE_MONTHLY_CHARS="0")
from fastapi import FastAPI
from fastapi.testclient import TestClient
from app.api.routes import auth, admin_ops, travel_desk, topics, images
from app.config import get_settings
from app.database.base import Base
from app.database.models import Topic, Article, ImageAsset, DeskLogin, DeskChallenge, SystemSetting
from app.database.session import SessionLocal, engine
from app.api.routes import workflow as jobs, analytics
from app.graph import workflow
from app.services import translation
from app.services.image_service import DiscoveredImage

cfg = get_settings()
assert engine.url.get_backend_name() == "sqlite" and Path(engine.url.database).parent == Path(tmp.name)
Base.metadata.create_all(engine)
atexit.register(engine.dispose)
app = FastAPI()
for mod in (auth, admin_ops, travel_desk, topics, images, jobs, analytics):
    app.include_router(mod.router)
admin_ops._ensure_tables()


class Desk(unittest.TestCase):
    def setUp(self):
        connect = socket.socket.connect
        def local_only(sock, address):
            if address[0] not in ("127.0.0.1","::1"):
                raise AssertionError("External calls disabled")
            return connect(sock, address)
        self.enterContext(patch.object(socket.socket,"connect",local_only))
        self.enterContext(patch.object(socket, "getaddrinfo", side_effect=AssertionError("DNS disabled")))
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.headers = {"Authorization":"Bearer "+auth.generate_admin_token(cfg.ADMIN_USERNAME,cfg.JWT_SECRET_KEY)}
        with SessionLocal() as db:
            for model in (translation.ArticleTranslation, ImageAsset, Article, Topic, DeskLogin, DeskChallenge, SystemSetting):
                db.query(model).delete()
            db.add(Topic(id=1,canonical_key="kutch",destination="Kutch",country="India",category="Culture",
                         proposed_title="Kutch", unique_angle="Weaving"))
            db.flush()
            db.add(Article(id=1,topic_id=1,title="Kutch weaving",slug="weaving",body_markdown="# Crafts",
                           status="published",published_at=datetime.now(timezone.utc)))
            db.commit()

    def test_pin_published_only(self):
        from app.services.publisher_service import get_public_feed
        from app.services.cache_service import blog_cache
        self.addCleanup(blog_cache.invalidate)
        url = "/travel/admin/hero/"
        self.assertEqual(self.client.post(url+"999", headers=self.headers).status_code,404)
        with SessionLocal() as db:
            db.add(Topic(id=2, canonical_key="goa", destination="Goa", country="India", category="Culture",
                         proposed_title="Goa", unique_angle="Markets"))
            db.flush()
            db.add(Article(topic_id=2, title="Second", slug="second", body_markdown="Guide",
                           status="published", published_at=datetime.now(timezone.utc)))
            db.commit()
            self.assertEqual(self.client.post(url+"1", headers=self.headers).status_code,200)
            self.assertEqual(get_public_feed(db,limit=1)[0]["posts"][0]["article_id"],1)
            self.assertEqual(get_public_feed(db,limit=1,offset=1)[0]["posts"][0]["title"],"Second")

    def test_admin_dashboard(self):
        self.assertEqual(self.client.get("/auth/verify", headers=self.headers).json()["role"], "Owner")
        endpoint = "/travel/admin/server-usage"
        self.assertIn(self.client.get(endpoint).status_code, (401, 403))
        sample = self.client.get(endpoint, headers=self.headers).json()
        for resource in ("cpu", "ram", "disk"):
            self.assertTrue(0 <= sample[resource]["percent"] <= 100)
        metrics = self.client.get("/travel/admin/metrics", headers=self.headers).json()
        self.assertEqual(metrics["totalArticles"], 1)
        self.assertEqual(metrics["publishedToday"], 1)
        with patch("app.services.ga4.report", return_value={}) as report:
            self.client.get("/travel/admin/ga4?days=7&start=2026-01-01&end=2026-01-07", headers=self.headers)
            report.assert_called_once_with(7,"2026-01-01","2026-01-07",detailed=True)

    def test_rotation(self):
        url="/travel/admin/categories"
        self.assertEqual(self.client.get(url).status_code,401)
        rows=[dict(id="a",name="Culture",subtopics=["Craft","Music"]),dict(id="b",name="Nature")]
        r=self.client.put(url,json=rows,headers=self.headers)
        self.assertEqual(r.status_code,200,r.text)
        d=r.json()
        self.assertEqual(d["next"]["name"],"Nature")
        self.assertEqual(d["rows"][0]["nextSubtopic"],"Music")
        self.assertEqual(sum(row["target"] for row in d["rows"]),d["target"])
        self.assertEqual(self.client.put(url,json=rows*2,headers=self.headers).status_code,422)
        self.assertEqual(self.client.get("/topics/metadata").json()["tourism_categories"],["Culture","Nature"])
        self.assertEqual(self.client.get("/travel/admin/metrics",headers=self.headers).json()["recent"][0]["title"],"Kutch weaving")
        with patch.object(workflow,"discover_topics",return_value=[]) as discover:
            with self.assertRaises(RuntimeError):
                workflow.discover_node({})
            self.assertEqual(discover.call_args.kwargs["target_category"], "Nature")

    def test_translation_preview(self):
        url = "/travel/articles/1/translation/gu"
        with patch.object(translation, "_generate", side_effect=[{"title":"Preview"},{"content":"Guide"}]) as generate:
            for _ in range(2):
                self.assertEqual(self.client.post(url+"?preview=true").json(), {"title":"Preview"})
            self.assertEqual(generate.call_args.args[2], {"title":"Kutch weaving"})
            self.assertEqual(self.client.post(url).json(), {"title":"Preview","content":"Guide"})
            self.assertEqual(generate.call_args.args[2], {"content":"# Crafts"})
            self.assertEqual(generate.call_count, 2)
        with patch.object(translation, "_generate", side_effect=translation.HTTPException(429,"Translation allowance reached.")):
            self.assertEqual(self.client.post(url.replace("/gu","/fr")+"?preview=true").status_code,429)

    def test_translation_cache(self):
        url="/travel/articles/1/translation/gu"
        self.assertEqual(self.client.post(url).status_code,503)
        with patch.object(translation,"_generate",return_value={"title":"Travel","content":"Translated"}) as generate:
            for _ in range(2):
                self.assertEqual(self.client.post(url).json()["content"],"Translated")
            generate.assert_called_once()
            self.assertEqual(self.client.get("/travel/translations/gu?ids=1").json()["1"]["title"],"Travel")
            with SessionLocal() as db:
                db.get(Article,1).status="draft"
                db.commit()
            self.assertEqual(self.client.post(url).status_code,404)

    def test_owner_and_team(self):
        login={"username":cfg.ADMIN_USERNAME,"password":cfg.ADMIN_PASSWORD}
        # A configured owner address requires a code even when the old flag is false.
        with patch("app.services.desk_login.send_code") as send:
            self.assertFalse(self.client.post("/auth/login",json=login).json()["token"])
            login["code"]=send.call_args.args[1]
            self.assertTrue(self.client.post("/auth/login",json=login).json()["token"])
            self.assertEqual(self.client.post("/auth/login",json=login).status_code,401)
        mail = secrets.token_hex(6)+"@example.org"
        r=self.client.post("/admin-ops/users/invite",headers=self.headers,json=dict(username="guide",email=mail,role="Viewer"))
        self.assertEqual(r.status_code,200,r.text)
        member=r.json()["user"]["id"]
        login=dict(username="guide",password=cfg.TEAM_PASSWORD)
        with patch("app.services.desk_login.send_code") as send:
            self.assertIn("***",self.client.post("/auth/login",json=login).json()["masked_email"])
            login["code"]=send.call_args.args[1]
            token=self.client.post("/auth/login",json=login).json()["token"]
        headers={"Authorization":"Bearer "+token}
        self.assertEqual(self.client.get("/auth/verify",headers=headers).json()["role"],"Viewer")
        self.assertEqual(self.client.put("/travel/admin/categories",headers=headers,json=[]).status_code,403)
        self.assertEqual(self.client.put(f"/admin-ops/users/{member}/login",json={"username":""},headers=self.headers).status_code,200)
        self.assertEqual(self.client.get("/auth/verify",headers=headers).status_code,401)

    def test_cover(self):
        from app.graph.nodes.image_search import discover_and_attach_images
        with SessionLocal() as db, patch("app.graph.nodes.image_search.discover_article_images") as search:
            photo=DiscoveredImage(image_url="https://images.unsplash.com/a?w=100",provider="unsplash",creator="A",
                license_name="Unsplash",attribution="A",alt_text="Kutch")
            search.return_value=[photo]
            self.assertTrue(discover_and_attach_images(db,1)[0].is_featured)
            photo.image_url="https://images.unsplash.com/a?w=900"
            self.assertFalse(discover_and_attach_images(db,1))
            photo.image_url="https://images.unsplash.com/b"
            self.assertTrue(discover_and_attach_images(db,1))
            self.assertEqual(db.query(ImageAsset).filter_by(is_featured=True).count(),1)
        self.assertEqual(self.client.get("/travel/admin/media",headers=self.headers).json()[0]["image_url"],photo.image_url)

    def test_duplicate_before_limit(self):
        from app.services import image_service as service
        from app.services.travel_media import image_key
        urls = ["https://images.unsplash.com/a?w=80", "https://images.unsplash.com/b"]
        photos = [DiscoveredImage(image_url=url,provider="unsplash",creator="A",
                  license_name="Unsplash",attribution="A",alt_text="Kutch") for url in urls]
        with patch.object(service,"search_unsplash",return_value=photos), patch.object(service,"search_pexels",return_value=[]):
            results = service.discover_article_images("Kutch","India",target_count=1,
                       excluded_keys={image_key("https://images.unsplash.com/a?w=400")})
            self.assertEqual(results[0].image_url,urls[1])

    def test_generation_modes(self):
        with SessionLocal() as db:
            row = db.get(Article,1)
            row.status = "quality_passed"
            row.quality_score = 9
            db.commit()
        result = dict(status="quality_passed", article_id=1, passes_quality=True,quality_score=9)
        with patch.object(jobs,"run_globetrotter_pipeline",return_value=result), patch.object(jobs,"publish_article") as publish:
            for mode, expected in [("buffer","quality_passed"),("publish","published"),("draft","draft")]:
                submitted=self.client.post("/workflow/jobs",json={"mode":mode,"destination":"Kutch"},headers=self.headers)
                self.assertEqual(submitted.status_code,202,submitted.text)
                status=self.client.get("/workflow/jobs/"+submitted.json()["id"],headers=self.headers)
                self.assertEqual(status.json()["status"],expected,status.text)
            publish.assert_called_once()
            self.assertFalse(publish.call_args.kwargs["force"])

    def test_fail_closed_quality(self):
        from app.services import evaluator_service as evaluator
        import json
        with patch.object(evaluator,"get_chat_llm") as factory:
            evaluate = lambda sources: evaluator.evaluate_article_quality("Guide","Kutch","India","Nature",
                "Local crafts","## Travel",1000,{},sources,[])
            factory.return_value.invoke.return_value.content="{}"
            self.assertFalse(evaluate([{"url":"https://example.org"}]).passes_threshold)
            factory.return_value.invoke.return_value.content=json.dumps({"dimension_scores":{
                key:9 for key in evaluator.EVALUATION_DIMENSIONS}})
            self.assertFalse(evaluate([]).passes_threshold)
            self.assertTrue(evaluate([{"url":"https://example.org"}]).passes_threshold)

    def test_traffic_and_mail(self):
        from sqlalchemy import text
        self.assertEqual(self.client.get("/analytics/traffic",headers=self.headers).json()["daily_series"],[])
        with SessionLocal() as db:
            db.execute(text("INSERT INTO admin_source_requests(id,requester_email) VALUES (42,'test@example.org')"))
            db.commit()
        with patch.object(admin_ops,"_send_smtp_mail",return_value={"emailed":True}) as send:
            r=self.client.post("/admin-ops/source-requests/42/reject",json={"reason":"No source"},headers=self.headers)
            self.assertTrue(r.json()["emailed"])
            self.assertIn("No source", send.call_args.args[2])

    def test_overlap(self):
        from app.services.travel_desk import duplicate_layer
        with SessionLocal() as db:
            body = " ".join("word"+str(i) for i in range(100))
            db.get(Article,1).body_markdown=body
            db.commit()
            fresh=Article(id=2,body_markdown=body,title="Another guide",slug="unique")
            self.assertEqual(duplicate_layer(db,fresh),3)
            fresh.slug="weaving"
            self.assertEqual(duplicate_layer(db,fresh),4)
            self.assertEqual(workflow.route_after_quality_check({"is_duplicate":True}),"exhausted")

    def test_scheduler_gate(self):
        from app.services import scheduler_service as scheduler
        with patch.object(scheduler, "run_globetrotter_pipeline") as run, patch.object(scheduler, "publish_article") as publish:
            run.return_value = {"status":"duplicate_rejected","article_id":1}
            self.assertFalse(scheduler.automation_manager.execute_single_autonomous_iteration()["success"])
            publish.assert_not_called()
            run.return_value = {"status":"quality_passed","article_id":1}
            publish.return_value = (MagicMock(id=1), {"website_url":"https://example.org/"})
            self.assertTrue(scheduler.automation_manager.execute_single_autonomous_iteration()["success"])
            publish.assert_called_once()

    def test_provider_and_ga_errors(self):
        import asyncio
        import httpx
        from fastapi import HTTPException
        from unittest.mock import mock_open
        from app.services import provider_health as health, ga4
        settings = cfg.model_copy(update={k:"" for k in ("NVIDIA_API_KEY","TAVILY_API_KEY","PEXELS_API_KEY","UNSPLASH_ACCESS_KEY")})
        settings.GROQ_API_KEY = secrets.token_hex()
        with patch.object(health,"Settings",return_value=settings), patch.object(health,"dotenv_values",return_value={}), patch.object(httpx.AsyncClient,"request",return_value=httpx.Response(429)):
            report = asyncio.run(health.check_providers())
            self.assertIn("Rate limited",str(report))
            self.assertNotIn(settings.GROQ_API_KEY,str(report))
        with patch.object(cfg,"GA4_PROPERTY_ID","123"), patch.object(cfg,"GOOGLE_APPLICATION_CREDENTIALS","dummy"), patch("builtins.open",mock_open(read_data="{}")), patch("google.auth.load_credentials_from_dict",return_value=(None,None)), patch.object(ga4,"AuthorizedSession") as session:
            session.return_value.__enter__.return_value.post.return_value.status_code = 403
            with self.assertRaises(HTTPException) as error:
                ga4.report(7)
            self.assertEqual(error.exception.status_code,403)

    def test_generated_cover(self):
        import httpx
        from io import BytesIO
        from PIL import Image
        from app.services import travel_media
        buffer = BytesIO()
        Image.new("RGB",(640,400)).save(buffer,"PNG")
        response = httpx.Response(200,request=httpx.Request("POST","https://example.org"),content=buffer.getvalue(),headers={"content-type":"image/png"})
        with SessionLocal() as db, patch.object(cfg,"CLOUDFLARE_API_TOKEN","test"), patch.object(cfg,"CLOUDFLARE_ACCOUNT_ID","mock"), patch.object(httpx,"post",return_value=response):
            args = (db,db.get(Article,1),db.get(Topic,1))
            cover = travel_media.illustrate(*args)
            db.commit()
            self.assertIsNone(travel_media.illustrate(*args))
            result = self.client.get(cover.image_url.removeprefix("/api/v1"))
            self.assertEqual(result.headers["content-type"],"image/webp")

    def test_optional_services(self):
        self.assertEqual(self.client.get("/travel/admin/ga4",headers=self.headers).status_code,503)
        self.assertEqual(self.client.get("/travel/languages").json(),{})
        with patch("app.llm.ChatOpenAI") as factory, patch.object(cfg,"GROQ_API_KEY","fake"), patch.object(cfg,"NVIDIA_API_KEY","fake"):
            from app.llm import get_chat_llm
            get_chat_llm()
            self.assertEqual(factory.call_count,2)
            factory.return_value.with_fallbacks.assert_called_once()
        with patch.object(cfg,"GOOGLE_TRANSLATE_MONTHLY_CHARS",5):
            translation._reserve(4)
            with self.assertRaises(translation.HTTPException) as err:
                translation._reserve(2)
            self.assertEqual(err.exception.status_code,429)


if __name__ == "__main__":
    unittest.main()
