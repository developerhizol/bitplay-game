"""Запуск при работающем локальном сервере. Реальные запросы к MAX заменены имитацией Bridge."""

from playwright.sync_api import sync_playwright
import os
from pathlib import Path

url = os.getenv("TEST_URL", "http://127.0.0.1:8080/")
screens = os.getenv("CAPTURE")
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROMIUM") or None, headless=True)
    for w, h in [(390, 844), (1350, 930), (320, 620), (768, 1024), (844, 390)]:
        errors = []
        p = b.new_page(viewport=dict(width=w, height=h), has_touch=True)
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.route(
            "https://st.max.ru/**",
            lambda r: r.fulfill(
                content_type="application/javascript",
                body="window.WebApp={initDataUnsafe:{user:{id:123}},BackButton:{onClick(fn){window.testBack=fn},show(){},hide(){}}}",
            ),
        )
        p.set_default_timeout(4800)
        p.goto(url)

        def click(a):
            p.locator('[data-act="' + a + '"]').first.click()
            if a.startswith("page:"):
                p.wait_for_selector("main."+a[5:])
            if a.startswith("game:"):
                p.wait_for_selector("main.r"+a[5:])
            if a=="back":
                p.wait_for_selector("header")

        def width():
            assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"), (
                w,
                p.locator("body").inner_text()[:100],
            )
            assert not errors, errors
            assert p.evaluate(
                """Array.from(document.querySelectorAll('.board,.words')).every(el=>{
                const heights = Array.from(el.children,c=>c.offsetHeight)
                return Math.max(...heights)-Math.min(...heights)<=1
            })"""
            ), "Неровная сетка"

        def capture(name):
            if screens and w in (390, 1350):
                p.wait_for_timeout(760)
                p.screenshot(path=str(Path(screens) / f"{name}-{w}.png"))

        assert p.locator("article").count() == 9
        width()
        capture("catalog")
        click("fav:0")
        click("page:favs")
        assert p.locator("article").count() == 1
        click("page:games")
        click("slide:1")
        assert p.locator("h1").text_content() == "Морской бой"
        click("slide:2")
        click("settings")
        p.locator('dialog [data-act="sound"]').click()
        assert p.locator("dialog .switch.on").count() == 1
        click("quiet")
        click("close")
        for i in range(9):
            click("game:" + str(i))
            width()
            click("rules")
            assert p.locator("dialog").is_visible()
            click("close")
            if i == 0:
                p.locator(".mines button").first.click(button="right")
                assert p.locator(".marked").count() == 1
                click("move:m24")
                assert p.locator(".open").count() > 0
            if i == 1:
                p.locator(".sea button").first.tap()
                assert p.locator(".sea button:disabled").count() == 1
            if i == 2:
                click("pause")
                p.wait_for_timeout(380)
                click("pause")
                assert p.locator(".snake span").nth(77).get_attribute("class") == "head"
            if i == 3:
                p.keyboard.press("ArrowDown")
                if w == 390:
                    area = p.locator(".tiles").bounding_box()
                    cdp = p.context.new_cdp_session(p)
                    for k, dy in [
                        ("touchStart", 140),
                        ("touchMove", 60),
                        ("touchEnd", 0),
                    ]:
                        cdp.send(
                            "Input.dispatchTouchEvent",
                            {
                                "type": k,
                                "touchPoints": (
                                    [{"x": 180, "y": area["y"] + dy}] if dy else []
                                ),
                            },
                        )
                    p.wait_for_timeout(160)
                    assert p.evaluate(
                        "JSON.parse(localStorage['bitplay.v1.123']).states[3].field.slice(0,4).some(Boolean)"
                    )
            if i == 4:
                answer = p.evaluate(
                    "JSON.parse(localStorage['bitplay.v1.123']).states[4].word"
                )
                for c in answer:
                    click("move:" + c)
                click("move:ok")
                assert p.locator(".finish strong").inner_text() == "Победа!"
                click("again")
            if i == 5:
                j = p.evaluate(
                    "JSON.parse(localStorage['bitplay.v1.123']).states[5].path[1]"
                )
                click("move:m" + str(j))
                assert "59" in p.locator(".metrics").inner_text()
            if i == 6:
                click("move:answer")
                click("move:save")
                click("move:attack")
                assert "11 / 15" in p.locator(".boss").inner_text()
                click("log")
                assert "Поднять балку" in p.locator("dialog").inner_text()
                click("close")
            if i == 7:
                click("move:shop0")
                click("move:work")
            if i == 8:
                click("move:parts")
            width()
            if i in (0, 1, 3, 5, 6, 8):
                capture("game" + str(i))
            click("reset")
            p.keyboard.press("Escape")
            p.evaluate("window.testBack()")
        p.reload()
        click("game:0")
        assert p.locator(".marked").count() == 1
        click("reset")
        click("again")
        assert p.locator(".marked").count() == 0
        click("back")
        click("page:stats")
        assert int(p.locator(".summary strong").first.inner_text()) >= 1
        width()
        print(w, h, "OK")
        p.close()
    b.close()
