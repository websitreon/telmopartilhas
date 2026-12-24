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
 c=b.new_page(viewport={'width':390,'height':845})
 login(c)
 assert a.goto(url+'galeria').status==503
 print('Sessão substituída OK')
 c.click('form[action="/sair"] button')
 expect(c.locator('input[name=password]')).to_be_visible()
 assert c.goto(url+'galeria').status==503
 print('Saída OK')
