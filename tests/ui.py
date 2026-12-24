"""Executar apenas num Worker local descartável, depois de instalar Playwright."""
import os
from playwright.sync_api import sync_playwright, expect

BASE = "http://127.0.0.1:8787"
PAGES = ["", "galeria", "classificacoes", "portal", "pilotos", "servicos", "calendario", "noticias", "privacidade", "cookies", "termos"]

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM") or None)
    for width in [1440, 768, 390]:
        tab = browser.new_page(viewport={"width": width, "height": 940})
        errors = []
        tab.on("pageerror", lambda error: errors.append(str(error)))
        assert tab.request.get(BASE+"/api/admin/overview").status == 403
        for path in PAGES:
            tab.goto(BASE+"/"+path)
            expect(tab.locator("#content")).not_to_contain_text("A carregar…")
            expect(tab.locator("#content")).not_to_contain_text("Não foi possível")
            assert tab.evaluate("document.body.scrollWidth <= window.innerWidth"), (width, path)
            if path == "":
                tab.click("#next")
                expect(tab.locator("#slide")).to_have_text("02")
                tab.click("#prev")
                tab.screenshot(path=f"../home{width}.jpg")
                if width < 1000:
                    tab.click("#menu")
                    expect(tab.locator("nav")).to_be_visible()
                    tab.click("#menu")
                tab.locator("details.wrap summary").click()
                tab.fill("details.wrap input","Duelo")
                tab.click("details.wrap button")
                expect(tab.locator("details.wrap .stack")).to_contain_text("Duelo")
            if path == "galeria":
                tab.locator(".photo").first.click()
                tab.click("#forward")
                tab.click("#save")
                expect(tab.locator("#save")).to_contain_text("Guardada")
                tab.keyboard.press("Escape")
                tab.check("#fav")
                tab.click(".tools button")
                expect(tab.locator(".photo")).to_have_count(1)
            if path == "servicos":
                tab.fill("[name=email]","demo@example.invalid")
                tab.fill("#contacto textarea","Teste local")
                tab.check("#consent")
                tab.click("#contacto button")
                expect(tab.locator("#contacto output")).to_contain_text("recebido")
        assert not errors, errors
        print(width, "OK")
        tab.close()
    browser.close()
