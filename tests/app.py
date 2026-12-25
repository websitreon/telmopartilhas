"""Executar contra Wrangler com MAINTENANCE=on."""
import os
from playwright.sync_api import sync_playwright,expect
root=os.getenv('TEST_ORIGIN','http://127.0.0.1:8787')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
    for width,height,platform in [(1366,800,'pc'),(390,844,'ios'),(320,700,'android')]:
        ctx=browser.new_context(viewport=dict(width=width,height=height),user_agent={'pc':'Desktop Chrome','ios':'iPhone Safari','android':'Android Chrome'}[platform])
        page=ctx.new_page()
        page.set_default_timeout(7500)
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.on('console',lambda msg:print(msg.text[:170]) if msg.type=='error' else None)
        assert page.goto(root+'/').status==503
        banner=page.locator('.tp-install')
        expect(banner).to_be_in_viewport()
        assert banner.bounding_box()['y']==0
        if os.getenv('SNAPS'): page.screenshot(path=os.getenv('SNAPS')+'home'+str(width)+'.png')
        banner.click()
        expect(page.locator('#'+platform)).to_have_attribute('open','')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.wait_for_function('navigator.serviceWorker.getRegistration().then(r=>Boolean(r?.active))')
        page.evaluate('document.fonts.ready')
        if os.getenv('SNAPS'): page.screenshot(path=os.getenv('SNAPS')+str(width)+'.png',full_page=True)
        client=ctx.new_cdp_session(page)
        client.send('Page.enable')
        manifest=client.send('Page.getAppManifest')
        assert not client.send('Page.getInstallabilityErrors')['installabilityErrors']
        assert not manifest['errors']
        assert page.request.get(root+'/api/public/home').status==503
        assert page.request.get(root+'/assets/rx/3.webp').status==503
        assert page.goto(root+'/portal').status==503
        expect(page.locator('form[action="/entrar"]')).to_be_visible()
        ctx.set_offline(True)
        page.goto(root+'/galeria')
        expect(page.get_by_text('Sem ligação',exact=True)).to_be_visible()
        assert page.evaluate('caches.keys()') == []
        ctx.set_offline(False)
        page.get_by_text('Tentar novamente').click()
        expect(page.locator('form[action="/entrar"]')).to_be_visible()
        assert not errors,errors
        ctx.close()
        print(width,'OK')
    browser.close()
