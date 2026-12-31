"""Two complete UI journeys with animations, save/resume, unlocked and locked endings."""
from pathlib import Path
import os

from playwright.sync_api import sync_playwright

url = os.getenv("TEST_URL", "http://127.0.0.1:8080/")
capture = os.getenv("CAPTURE")

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM") or None,headless=True)
    for w,h in [(390,844),(1350,930),(320,620)]:
        page = browser.new_page(viewport={"width":w,"height":h},has_touch=w<700)
        page.route("https://st.max.ru/**",lambda r:r.fulfill(content_type="text/javascript",body=""))
        page.set_default_timeout(4500)
        errors=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.on("response", lambda r: errors.append(r.url) if r.status>=400 else None)
        page.goto(url)

        def click(action):
            page.locator(f'[data-act="{action}"]').first.click()

        def validate():
            assert not errors,errors
            assert page.evaluate("""() => document.documentElement.scrollWidth <= innerWidth &&
                [...document.querySelectorAll('button:not(.endcard,.primary), .endcard span, .choice span, .plot, .storyNumbers')].every(e=>e.scrollWidth<=e.clientWidth+2)"""),page.evaluate("""[...document.querySelectorAll('button:not(.endcard,.primary), .endcard span, .choice span, .plot, .storyNumbers')].filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>[e.className,e.innerText,e.clientWidth,e.scrollWidth])""")

        def shot(name):
            if capture and w!=320:
                page.wait_for_timeout(760)
                page.screenshot(path=str(Path(capture)/f"{name}-{w}.png"))
        def play(moves):
            for m in moves.split():
                validate()
                click("move:"+m)
            validate()

        click("genres")
        click("filter:3")
        assert page.locator('article').count()==2
        click("game:6")
        page.locator(".scene").wait_for()
        shot("chapter")
        play("answer save attack")
        shot("duel")
        click("back")
        page.locator(".hero").wait_for()
        page.reload()
        click("game:6")
        assert "11 / 15" in page.locator(".boss").inner_text()
        play("parry attack right ask forge parry attack parry attack attack chord")
        assert page.locator(".plot h2").inner_text()=="Две ложки"
        click("back")
        click("slide:2")
        click("game:8")
        page.locator(".scene").wait_for()
        shot("tram")
        play("parts boy fire lada listen ration bridge fiddle wire lamp eat both")
        assert page.locator(".plot h2").inner_text()=="Весь вагон"
        click("back")
        click("page:stats")
        page.locator(".summary").wait_for()
        validate()
        assert page.locator(".endcard:not(:disabled)").count()==2
        assert page.locator(".endcard:disabled").count()==6
        click("epilogue:6-home")
        assert "ложку" in page.locator("dialog").inner_text()
        click("close")
        click("epilogue:8-chorus")
        assert "скрипка" in page.locator("dialog").inner_text()
        click("close")
        click("page:games")
        page.locator(".hero").wait_for()
        page.emulate_media(reduced_motion="reduce")
        page.reload()
        assert page.evaluate("document.getAnimations().length") == 0
        click("game:6")
        click("move:sneak")
        assert page.evaluate("document.getAnimations().length") == 0
        assert not errors,errors
        print(w,h,"OK")
        page.close()
    browser.close()
