import asyncio
import unittest
from aiohttp import web
from aiohttp.test_utils import TestServer, TestClient
from main import make_app


class WebTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.calls = []

        async def api(r):
            self.calls.append(
                (r.path, dict(r.query), r.headers.get("Authorization"), await r.json())
            )
            return web.json_response({"success": True})

        backend = web.Application()
        backend.router.add_post("/{name}", api)
        self.api = TestServer(backend)
        await self.api.start_server()
        self.addAsyncCleanup(self.api.close)
        self.secret = "test-secret-for-simulation"
        env = dict(
            MAX_BOT_TOKEN="test-token",
            MAX_BOT_NAME="bitplay_bot",
            MAX_WEBHOOK_SECRET=self.secret,
            DOMAIN="example.org",
        )
        self.client = TestClient(
            TestServer(make_app(env, str(self.api.make_url("/")).rstrip("/")))
        )
        await self.client.start_server()
        self.addAsyncCleanup(self.client.close)
        self.event = {
            "update_type": "bot_started",
            "timestamp": 123,
            "user": {"user_id": 1001},
        }

    async def send(self, event, secret=None):
        return await self.client.post(
            "/max/webhook",
            headers={"X-Max-Bot-Api-Secret": secret or self.secret},
            json=event,
        )

    async def test_health(self):
        self.assertEqual(await (await self.client.get("/health")).json(), {"ok": True})

    async def test_assets(self):
        for p in [
            "/",
            "/app.js",
            "/engine.js",
            "/style.css",
            "/art/cover0.webp",
            "/art/snow8.webp",
            "/art/bell8.webp",
            "/chronicles.js",
            "/lobby.js",
            "/effects.js",
            "/motion.js",
            "/art/vault.webp",
            "/mark.svg",
        ]:
            self.assertEqual((await self.client.get(p)).status, 200)

    async def test_private(self):
        for p in ["/main.py", "/README.md", "/.env", "/habr/article.md"]:
            self.assertEqual((await self.client.get(p)).status, 404)

    async def test_auth(self):
        self.assertEqual((await self.send(self.event, "wrong")).status, 403)
        self.assertFalse(self.calls)

    async def test_bad_event(self):
        self.assertEqual((await self.send({"update_type": "bot_started"})).status, 400)

    async def test_double_start(self):
        results = await asyncio.gather(self.send(self.event), self.send(self.event))
        self.assertTrue(all(r.status == 200 for r in results))
        self.assertEqual(len(self.calls), 1)
        path, q, auth, payload = self.calls[0]
        self.assertEqual(
            (path, q, auth), ("/messages", {"user_id": "1001"}, "test-token")
        )
        self.assertEqual(
            payload["attachments"][0]["payload"]["buttons"][0][0],
            dict(type="open_app", web_app="bitplay_bot", text="Играть"),
        )

    async def test_message(self):
        e = {
            "update_type": "message_created",
            "message": {
                "body": {"text": "/play", "mid": "id"},
                "recipient": {"chat_type": "chat"},
                "sender": {"user_id": 77},
            },
        }
        await self.send(e)
        self.assertFalse(self.calls)
        e["message"]["recipient"]["chat_type"] = "dialog"
        await self.send(e)
        self.assertEqual(len(self.calls), 1)

    async def test_subscription(self):
        await asyncio.sleep(2.2)
        self.assertEqual(self.calls[0][0], "/subscriptions")
        self.assertEqual(self.calls[0][3]["url"], "https://example.org/max/webhook")
        self.assertEqual(self.calls[0][3]["secret"], self.secret)

    async def test_configuration(self):
        with self.assertRaises(ValueError):
            make_app({"MAX_BOT_TOKEN": "test"})

    async def test_domain_file(self):
        from main import read_config
        from tempfile import TemporaryDirectory
        from pathlib import Path
        from unittest.mock import patch
        import os
        with TemporaryDirectory() as d, patch.dict(os.environ, DOMAIN="other.org"):
            path = Path(d) / ".env"
            path.write_text("DOMAIN=https://example.org/\n")
            self.assertEqual(read_config(path)["DOMAIN"], "https://example.org/")
            path.write_text("DOMAIN=\n")
            self.assertEqual(read_config(path)["DOMAIN"], "other.org")

    async def test_bad_domains(self):
        for value in ["", "http://example.org", "example.org/path", "example.org:8080", "a@b.org"]:
            with self.assertRaises(ValueError):
                make_app(dict(MAX_BOT_TOKEN="test", MAX_BOT_NAME="test",
                              MAX_WEBHOOK_SECRET="a"*32, DOMAIN=value))
