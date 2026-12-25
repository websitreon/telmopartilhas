"""Executar contra Wrangler local e a base descartável com 0001 e tests/prova.sql."""
from playwright.sync_api import sync_playwright,expect
import os
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
 for width in [390,1440,768,320,1152]:
  a=b.new_page(viewport={'width':width,'height':920})
  a.set_default_timeout(4000)
  errors=[]
  a.on('pageerror',lambda e: errors.append(str(e)))
  for path in ['', 'reportagens','servicos','privacidade','cookies','termos','calendario','pilotos','classificacoes','portal','galeria']:
   r=a.goto('http://127.0.0.1:8787/'+path)
   assert r.ok,path
   if path=='classificacoes':
    expect(a.locator('#timing tbody tr')).to_have_count(2)
    a.select_option('#timingSession',index=1)
    expect(a.locator('#timing tbody tr').first).to_contain_text('0:40.050')
   if path=='pilotos':expect(a.locator('#list .panel')).to_have_count(2)
   if path=='calendario':
    expect(a.locator('.rx-rounds article')).to_have_count(6)
    expect(a.locator('.season-list article')).to_have_count(8)
    a.locator('.rx-rounds a').first.click()
    expect(a.locator('#pista-lousada:target')).to_be_visible()
   if path=='portal':expect(a.locator('#driver-login')).to_be_visible()
   if path=='galeria':expect(a.locator('.photo')).to_have_count(10)
   if path=='':
    expect(a.locator('.tile')).to_have_count(3)
    tile=a.locator('.tile').first
    tile.locator('[data-proof]').nth(1).click()
    expect(tile.locator('.print img')).to_have_attribute('src','/assets/rx/9-s.webp')
    tile.locator('.print').click()
    expect(a.locator('dialog[open] img')).to_have_attribute('src','/assets/rx/9.webp')
    a.click('#close')
    tile.locator('[data-proof]').nth(1).press('ArrowLeft')
    expect(tile.locator('.print img')).to_have_attribute('src','/assets/rx/7-s.webp')
    a.click('#find')
    a.fill('#searchBox input','104')
    expect(a.locator('#matches')).to_contain_text('Sousa')
    a.click('#dismiss')
    a.click('#play-slides')
    expect(a.locator('#slide')).to_have_text('02')
    a.click('#play-slides')
    a.click('#prev')
    a.click('#expand')
    a.click('#zoom')
    expect(a.locator('.lens')).to_have_class('lens enlarged')
    a.click('#zoom')
    expect(a.locator('dialog[open] img')).to_be_visible()
    a.click('#close')
    a.click('#next')
    expect(a.locator('#slide')).to_have_text('02')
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
  a.locator('.photo').first.click()
  a.click('#forward')
  a.wait_for_function('document.querySelector("dialog img").naturalWidth>0')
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
