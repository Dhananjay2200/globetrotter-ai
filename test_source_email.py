"""Offline source request regression test. Run with DATABASE_URL=sqlite:///:memory:."""
import unittest
from unittest.mock import patch
from types import SimpleNamespace

from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from app.api.routes import admin_ops as ops


class SourceEmailTest(unittest.TestCase):
    def test_request_and_resend(self):
        engine = create_engine("sqlite:///:memory:")
        self.addCleanup(engine.dispose)
        for model in (ops.Article, ops.ResearchSource):
            model.__table__.create(engine)
        session = sessionmaker(bind=engine)
        with patch.object(ops, "engine", engine), patch.object(ops, "SessionLocal", session), \
                patch.object(ops, "_send_smtp_mail") as mail:
            ops._ensure_tables()
            with session.begin() as db:
                db.add(ops.Article(id=1000, topic_id=42, title="Travel guide", slug="guide",
                                   body_markdown="Guide", website_url="https://worldtourism.in/blog/guide"))
                url = "https://example.org/research"
                db.add_all([ops.ResearchSource(article_id=1000, url=url),
                            ops.ResearchSource(topic_id=42, url=url),
                            ops.ResearchSource(topic_id=42, url="https://example.org/other"),
                            ops.ResearchSource(topic_id=42, url="javascript:invalid")])
                db.execute(text("INSERT INTO admin_source_requests (url,status) VALUES ('WT-1000','sent')"))
                db.flush()
                self.assertEqual(ops._source_article(db, "https://worldtourism.in/blog/guide/?x=1").id, 1000)
            ops.create_public_source_request(ops.PublicSourceRequestCreate(
                article_code_or_url="wt-1000", requester_name="Reader", requester_email="reader@example.org"),
                SimpleNamespace(headers={}, client=None))
            new, old = ops.list_source_requests()["requests"]
            for item in (new, old):
                self.assertEqual(item["article_id"], 1000)
                self.assertEqual([s["value"] for s in item["stored_sources"]], [url, "https://example.org/other"])
            self.assertTrue(old["missing_sent_sources"])
            for body in ("Archive record on file", "https://worldtourism.in/blog/guide"):
                with self.assertRaises(ops.HTTPException) as error:
                    ops.send_sources_by_email(new["id"], ops.SendSourcesPayload(body=body), "editor")
                self.assertEqual(error.exception.status_code, 422)
            mail.assert_not_called()
            mail.return_value = {"emailed": True}
            result = ops.send_sources_by_email(new["id"], ops.SendSourcesPayload(body=url), "editor")
            self.assertEqual(result["status"], "sent")
            mail.assert_called_once_with("reader@example.org", "Sources for: Travel guide", url)
