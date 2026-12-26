"""Executar contra Wrangler local e a base descartável com 0001 e tests/prova.sql."""
from playwright.sync_api import sync_playwright,expect
import os,re
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
 for width in [390,1440,768,320,1152]:
  a=b.new_page(has_touch=width==390,viewport={'width':width,'height':920})
  a.set_default_timeout(4000)
  errors=[]
  a.on('pageerror',lambda e: errors.append(str(e)))
  for path in ['', 'reportagens','servicos','privacidade','cookies','termos','calendario','pilotos','classificacoes','portal','galeria']:
   r=a.goto('http://127.0.0.1:8787/'+path)
   assert r.ok,path
   if path=='servicos' and width==390:
    for label in ['Pedir fotografias','Pedir reportagem','Pedir autorização']:
     a.get_by_role('link',name=label).click()
     expect(a.locator('#pedido h3')).to_have_text(label)
     expect(a.locator('#pedido textarea')).to_be_editable()
     a.click('#copy')
     expect(a.locator('output')).not_to_be_empty()
   if path=='classificacoes':
    expect(a.locator('#timing tbody tr')).to_have_count(2)
    expect(a.locator('#external-clock iframe')).to_have_count(0)
    remote='https://www.kronoracing.com/online'
    # Teste isolado do painel. Não contactar o fornecedor em testes.
    a.route(remote,lambda route:route.abort())
    expect(a.locator('.krono-panel a')).to_have_attribute('href',remote)
    a.click('#compare')
    expect(a.locator('#external-clock iframe')).to_have_attribute('src',remote)
    assert a.evaluate("document.documentElement.scrollWidth<=innerWidth"),width
    a.click('#check-clock')
    expect(a.locator('#check-clock')).to_be_enabled()
    a.select_option('#timingSession',index=1)
    expect(a.locator('#timing tbody tr').first).to_contain_text('0:40.050')
    a.click('#compare')
    expect(a.locator('#external-clock iframe')).to_have_count(0)
   if path=='pilotos':
    expect(a.locator('#list .panel')).to_have_count(2)
    a.select_option('#driver-source','2026')
    a.fill('#driver-query','fabio machado')
    expect(a.locator('#list h3').first).to_contain_text('Fábio Machado')
    a.fill('#driver-query','#028')
    expect(a.locator('#list')).to_contain_text('Fábio Machado')
    a.click('#driver-clear')
    expect(a.locator('#driver-query')).to_have_value('')
   if path=='calendario':
    expect(a.locator('.rx-rounds article')).to_have_count(6)
    expect(a.locator('.season-list article')).to_have_count(8)
    a.locator('.rx-rounds a').first.click()
    expect(a.locator('#pista-lousada:target')).to_be_visible()
   if path=='portal':
    expect(a.locator('#driver-login')).to_be_visible()
    a.check('#reveal')
    expect(a.locator('#driver-login [name=password]')).to_have_attribute('type','text')
    a.uncheck('#reveal')
   if path=='galeria':expect(a.locator('.photo')).to_have_count(10)
   if path=='':
    install=a.locator('.hero .actions a[href="/classificacoes#direto"] + .install-app')
    expect(install).to_have_attribute('href','/app')
    expect(install).to_be_in_viewport()
    expect(a.locator('.tp-install')).to_have_count(0)
    expect(a.locator('.tile')).to_have_count(3)
    expect(a.locator('.scene')).to_be_visible()
    expect(a.locator('#cover')).to_have_attribute('src','/assets/rx/lousada-1912.webp?v=41')
    expect(a.locator('dialog[open],#enter-track')).to_have_count(0)
    expect(a.locator('.grid-cars')).to_be_visible()
    a.locator('#cover').evaluate("e => e.decode()")
    expect(a.locator(".headline h1")).to_have_text("Rallycross")
    if width==390:
     a.touchscreen.tap(200,280)
     expect(a.locator("dialog[open]")).to_be_visible()
     a.keyboard.press("Escape")
     a.evaluate("window.scrollTo(0,320)")
     a.wait_for_timeout(450)
     assert a.locator(".headline").evaluate("el=>el.style.transform.includes('rotateX') && !el.style.transform.includes('rotateX(0deg)')")
     a.evaluate("window.scrollTo(0,0)")
     a.wait_for_timeout(500)
    expect(a.locator(".wing,.frames,#play-slides")).to_have_count(0)
    assert a.evaluate("""()=>{const img=document.querySelector('#cover'),b=img.getBoundingClientRect(),h=document.querySelector('.hero').getBoundingClientRect();return img.naturalWidth===1912 && b.left<=1 && b.right>=innerWidth-1 && b.top<=h.top+1 && b.bottom>=h.bottom-parseFloat(getComputedStyle(document.querySelector(".hero")).borderBottomWidth)-0.1}""")
    expect(a.get_by_role('link',name='Explorar galeria',exact=True).first).to_have_attribute('href','/galeria')
    if width==1440:
     a.mouse.move(900,230)
     expect(a.locator('.headline')).to_have_attribute('style',re.compile('translate3d'))
     a.emulate_media(reduced_motion='reduce')
     expect(a.locator('.headline')).to_have_css('transform','none')
     a.emulate_media(reduced_motion='no-preference')
    if width in (390,1440,320):
     if width==320:a.emulate_media(reduced_motion='reduce')
     if width==390:a.tap('#enter-grid')
     else:a.click('#enter-grid')
     if width!=320:
      expect(a.locator('.track-run[open] canvas')).to_be_visible()
      if width==390:
       if a.locator('.pause-lap').is_visible():
        a.tap('.pause-lap')
        expect(a.locator('.pause-lap')).to_have_text('Retomar')
        for label in ('0,5×','0,25×','1×'):
         a.tap('.pace')
         expect(a.locator('.pace')).to_have_text(label)
        a.tap('.pause-lap')
        expect(a.locator('.pause-lap')).to_have_text('Pausar')
       a.tap('.skip-run')
     expect(a.locator('#content')).to_be_focused(timeout=20000)
     expect(a.locator('.track-run')).to_have_count(0)
     assert abs(a.locator('#content').bounding_box()['y'])<2
     a.emulate_media(reduced_motion='no-preference')
     a.evaluate("window.scrollTo({top:0,behavior:'instant'})")
    expect(a.locator('#contacto .networks a')).to_have_count(2)
    expect(a.locator('.exit-preview')).to_have_count(0)
    a.locator('.to-top').click()
    a.wait_for_function('window.scrollY===0')

    tile=a.locator('.tile').first
    tile.locator('[data-proof]').nth(1).click()
    expect(tile.locator('.print img')).to_have_attribute('src','/assets/rx/9-s.webp')
    tile.locator('.print').click()
    expect(a.locator('dialog[open] img')).to_have_attribute('src','/assets/rx/9.webp')
    expect(a.locator('.vstrip button')).to_have_count(3)
    a.keyboard.press('ArrowRight')
    expect(a.locator('.vheading h2')).to_have_text('Duelo na terra')
    a.locator('.vstrip button').first.click()
    expect(a.locator('.vstrip button').first).to_have_attribute('aria-current','true')
    a.click('#close')
    tile.locator('[data-proof]').nth(1).press('ArrowLeft')
    expect(tile.locator('.print img')).to_have_attribute('src','/assets/rx/7-s.webp')
    a.click('#find')
    a.fill('#searchBox input','104')
    expect(a.locator('#matches')).to_contain_text('Sousa')
    a.click('#dismiss')
    a.click('.view-photo')
    expect(a.locator('#forward')).to_be_hidden()
    a.click('#zoom')
    expect(a.locator('.lens')).to_have_class('lens enlarged')
    a.click('#zoom')
    expect(a.locator('dialog[open] img')).to_be_visible()
    a.click('#close')

    if width<=1150:
     a.click('#menu')
     expect(a.locator('nav')).to_be_visible()
     a.click('#menu')
    if width in [390,1440]:a.screenshot(path=f'../ed{width}.jpg',quality=75)
    expect(a.locator('.rx-rounds article')).to_have_count(3)
    expect(a.locator('.season-list article')).to_have_count(3)
    result=a.locator('.season-list article').first
    expect(result.locator('li').first).to_contain_text('Fábio Machado')
    result.locator('select').select_option('SuperCars')
    expect(result.locator('li').first).to_contain_text('Sérgio Dias')
    assert 'categoria=SuperCars' in result.locator('.final-link').get_attribute('href')
   assert a.evaluate("document.documentElement.scrollWidth<=innerWidth"),(width,path)
  if width==390:
   a.goto('http://127.0.0.1:8787/galeria?event=e')
   a.fill('.tools [name=q]','terra')
   a.click('.tools button')
   assert 'event=e' in a.url
   expect(a.locator('.no-photos')).to_be_visible()
   a.click('.no-photos a')
   expect(a.locator('.photo')).to_have_count(10)
  a.locator('.photo').first.click()
  a.click('#forward')
  a.locator("dialog[open] img").first.evaluate("img => img.decode()")
  a.click('#save')
  a.click('#close')
  a.check('#fav')
  expect(a.locator('.photo')).to_have_count(1)
  a.locator('.photo').first.click()
  a.locator('dialog a').click()
  assert 'photo=rx8' in a.locator('textarea').input_value()
  a.click('#copy')
  expect(a.locator('output')).not_to_be_empty()
  assert not errors,errors
  print(width,'OK')
  a.close()
