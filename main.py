"""Bitplay. Веб-приложение и необязательный обработчик команд MAX."""

import asyncio
import hmac
import logging
import os
import re
import ssl
import time
from pathlib import Path
from urllib.parse import urlsplit
from contextlib import suppress

from dotenv import dotenv_values
from aiohttp import web, ClientSession, ClientTimeout, ClientError

BASE = Path(__file__).resolve().parent / "static"
API = "https://platform-api2.max.ru"
LOG = logging.getLogger("bitplay")


def recipient(event):
    kind = event.get("update_type")
    if kind == "bot_started":
        user = event["user"]
        mid = str(event["timestamp"])
    elif kind == "message_created":
        msg = event["message"]
        if msg["recipient"]["chat_type"] != "dialog":
            return None
        text = msg["body"].get("text") or ""
        if text.strip().lower().split(" ")[0] not in {
            "/start",
            "/play",
            "/help",
            "играть",
        }:
            return None
        user = msg["sender"]
        mid = msg["body"]["mid"]
    else:
        return None
    uid = user["user_id"]
    if user.get("is_bot") or type(uid) is not int:
        return None
    return uid, (uid, kind, str(mid))


def welcome(name):
    button = {"type": "open_app", "text": "Играть", "web_app": name}
    return {
        "text": "<b>Bitplay</b>\n\nДевять игр в одном месте. Открой каталог, выбери игру и начни партию. Прогресс сохранится на этом устройстве.",
        "format": "html",
        "attachments": [
            {"type": "inline_keyboard", "payload": {"buttons": [[button]]}}
        ],
    }


def read_config(path=BASE.parent / ".env"):
    values = dotenv_values(path, encoding="utf-8-sig", interpolate=False)
    env = {**{k: v for k, v in values.items() if v}, **os.environ}
    if (values.get("DOMAIN") or "").strip():
        env["DOMAIN"] = values["DOMAIN"]
    return env


def make_app(env=None, api=API):
    env = read_config() if env is None else env
    app = web.Application(client_max_size=262144)

    async def index(request):
        return web.FileResponse(
            BASE / "index.html",
            headers={"Cache-Control": "no-cache", "Referrer-Policy": "no-referrer"},
        )

    async def health(request):
        return web.json_response({"ok": True})

    app.router.add_get("/", index)
    app.router.add_get("/health", health)
    token = env.get("MAX_BOT_TOKEN", "").strip()
    if token:
        name = env.get("MAX_BOT_NAME", "").strip().lstrip("@")
        secret = env.get("MAX_WEBHOOK_SECRET", "")
        url = env.get("DOMAIN", "").strip().rstrip("/")
        if "://" not in url:
            url = "https://" + url
        parsed = urlsplit(url)
        if (
            not name
            or not re.fullmatch("[a-zA-Z0-9-]{24,128}", secret)
            or parsed.scheme != "https"
            or not parsed.hostname
            or parsed.path
            or parsed.query
            or parsed.fragment
            or ":" in parsed.netloc
            or "@" in parsed.netloc
            or not re.fullmatch(r"[a-zA-Z0-9.-]+", parsed.netloc)
        ):
            raise ValueError(
                "Проверьте MAX_BOT_NAME, DOMAIN и MAX_WEBHOOK_SECRET по README.md"
            )
        context = ssl.create_default_context()
        if env.get("MAX_CA_FILE"):
            context.load_verify_locations(env["MAX_CA_FILE"])

        async def post(path, body):
            async with session.post(
                api + path, json=body, ssl=context, allow_redirects=False
            ) as response:
                if response.status // 100 != 2:
                    LOG.error("MAX API %s HTTP %d", path.split("?")[0], response.status)
                    return response.status
                if path == "/subscriptions" and not (await response.json()).get(
                    "success"
                ):
                    return 503
                return 200

        async def subscribe():
            payload = {
                "url": url + "/max/webhook",
                "update_types": ["bot_started", "message_created"],
                "secret": secret,
            }
            await asyncio.sleep(2)
            while True:
                try:
                    status = await post("/subscriptions", payload)
                    if status == 200:
                        LOG.info("Подписка MAX активна")
                        return
                except (ClientError, TimeoutError, ValueError) as e:
                    LOG.warning("Подписка MAX: %s", type(e).__name__)
                await asyncio.sleep(60)

        session = None

        async def client(app):
            nonlocal session
            async with ClientSession(
                timeout=ClientTimeout(total=10), headers={"Authorization": token}
            ) as session:
                task = asyncio.create_task(subscribe())
                try:
                    yield
                finally:
                    task.cancel()
                    with suppress(asyncio.CancelledError):
                        await task

        app.cleanup_ctx.append(client)
        seen = {}
        locks = [asyncio.Lock() for _ in range(64)]
        last = {}

        async def webhook(request):
            supplied = request.headers.get("X-Max-Bot-Api-Secret", "")
            if not hmac.compare_digest(supplied.encode(), secret.encode()):
                raise web.HTTPForbidden()
            try:
                result = recipient(await request.json())
            except (ValueError, TypeError, KeyError, AttributeError):
                raise web.HTTPBadRequest()
            if result:
                uid, key = result
                async with locks[uid % len(locks)]:
                    if key not in seen:
                        await asyncio.sleep(
                            max(0, last.get(uid, 0) + 0.55 - time.monotonic())
                        )
                        try:
                            status = await post(
                                f"/messages?user_id={uid}", welcome(name)
                            )
                        except (ClientError, TimeoutError):
                            raise web.HTTPServiceUnavailable()
                        last[uid] = time.monotonic()
                        if status not in (200, 403, 404):
                            raise web.HTTPServiceUnavailable()
                        seen[key] = True
                        if len(seen) > 5000:
                            seen.pop(next(iter(seen)))
                        if len(last) > 5000:
                            last.pop(next(iter(last)))
            return web.Response(text="OK")

        app.router.add_post("/max/webhook", webhook)
    app.router.add_static("/", BASE, show_index=False)
    return app


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    env = read_config()
    web.run_app(
        make_app(env), host="0.0.0.0", port=int(env.get("PORT", "8080")), access_log=None
    )
