"""Smoke test for the optional, fully offline HTML edition."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright


path = Path(__file__).resolve().parents[1] / "Bitplay.html"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM") or None,headless=True)
    for w,h in [(390,844),(1280,800)]:
        page = browser.new_page(viewport={"width":w,"height":h},offline=True)
        page.set_default_timeout(4000)
        errors=[]
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("request", lambda r: errors.append(r.url[:100]) if r.url.startswith("http") else None)
        page.goto(path.as_uri())

        def click(action):
            page.locator(f'[data-act="{action}"]').first.click()

        def check():
            assert not errors,errors
            assert page.evaluate("""async () => {
                await document.fonts.ready;
                await Promise.all([...document.images].map(i=>i.decode()));
                return [...document.images].every(i=>i.naturalWidth>0) &&
                    [...document.fonts].every(f=>f.status!=='error');
            }""")

        check()
        assert page.locator("article").count()==9
        for slide in [1,2,0]:
            click(f"slide:{slide}")
            check()
        click("settings")
        click("quiet")
        click("close")
        for i in range(9):
            click(f"game:{i}")
            page.locator(".room").wait_for()
            check()
            if i==6:
                click("move:answer")
                check()
            click("back")
            page.locator(".hero").wait_for()
        click("page:stats")
        check()
        assert not errors,errors
        print(w,h,"OK")
        page.close()
    browser.close()
