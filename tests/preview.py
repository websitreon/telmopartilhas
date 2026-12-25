"""Só para a cópia de teste local com a chave efémera de teste e a base local."""
from playwright.sync_api import sync_playwright,expect
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox'])
 url='http://127.0.0.1:8787/'
 def login(page):
  assert page.goto(url).status==503
  page.fill('input[name=password]',os.environ['TEST_PREVIEW'])
  page.click('button')
  expect(page.locator('#cover')).to_be_visible(timeout=5000)
 a=b.new_page()
 a.on('pageerror',lambda e: print(e))
 login(a)
 print('Entrada OK')
 a.click('a.primary')
 expect(a.locator('.photo')).to_have_count(10)
 print('Galeria OK')
 for width in [320,390,768,1440]:
  a.set_viewport_size(dict(width=width,height=890))
  a.goto(url+'calendario')
  expect(a.locator('.rx-rounds article')).to_have_count(6)
  expect(a.locator('.rx-tracks article')).to_have_count(5)
  expect(a.locator('#pista-macao')).to_contain_text('Data por confirmar')
  expect(a.locator('.rx-tracks a[href^="https://www.google.com/maps"]')).to_have_count(5)
  assert a.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
  a.locator('.rx-rounds a').first.click()
  assert a.url.endswith('#pista-lousada')
  a.goto(url+'calendario#pista-sever')
  expect(a.locator('#pista-sever')).to_be_focused()
  print('Pistas 2027 OK',width)
  expect(a.locator('.season-list .finish a')).to_have_count(8)
  a.locator('.season-list .finish a').last.click()
  expect(a.locator('.finals article')).to_have_count(7)
  expect(a.locator('.finals tbody tr')).to_have_count(57)
  a.locator('summary').first.click()
  expect(a.locator('details[open] a').first).to_be_visible()
  a.click('#resetRace')
  expect(a.locator('.finals article')).to_have_count(61)
  expect(a.locator('.finals tbody tr')).to_have_count(393)
  expect(a.locator('details a')).to_have_count(1078)
  assert a.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
  a.select_option('#division','KartCross')
  expect(a.locator('.finals article')).to_have_count(8)
  a.fill('#racer','fabio machado')
  expect(a.locator('.matched').first).to_contain_text('Fábio Machado')
  a.fill('#racer','#028')
  a.select_option('#race','161')
  expect(a.locator('.matched')).to_have_count(1)
  a.reload()
  expect(a.locator('.matched')).to_contain_text('04:33.853')
  a.fill('#racer','xyzxyz')
  expect(a.locator('#races')).to_contain_text('Sem resultados')
  expect(a.locator('#timingSession')).to_be_visible()
  print('Resultados OK',width)
 c=b.new_page(viewport={'width':390,'height':845})
 login(c)
 assert a.goto(url+'galeria').status==503
 print('Sessão substituída OK')
 c.click('form[action="/sair"] button')
 expect(c.locator('input[name=password]')).to_be_visible()
 assert c.goto(url+'galeria').status==503
 print('Saída OK')
