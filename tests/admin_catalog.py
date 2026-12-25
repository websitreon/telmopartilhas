"""Apenas com o Worker de teste em loopback, autenticação de teste e D1/R2 descartáveis."""
import secrets,os
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox'])
 a=b.new_page()
 errors=[]
 a.on('pageerror',lambda e: errors.append(str(e)))
 a.set_default_timeout(9000)
 u='http://127.0.0.1:8787/'
 a.goto(u)
 a.fill('input[name=password]',os.environ['TEST_PREVIEW'])
 a.click('button')
 expect(a.locator('#cover')).to_be_visible()
 a.goto(u+'admin/')
 a.wait_for_selector('#choices select',state='attached')
 expect(a.locator('#drivers-list [data-profile]')).to_have_count(108)
 expect(a.locator('#session-event option')).to_have_count(7)
 expect(a.locator('#past-list button')).to_have_count(61)
 expect(a.locator('#media-list img')).to_have_count(10)
 for w in [390,768,1440,320]:
  a.set_viewport_size({'width':w,'height':910})
  for link in a.locator('nav a').all():
   link.click()
   assert a.evaluate("document.documentElement.scrollWidth<=innerWidth"),(w,a.url)
  print('Admin OK',w)
 a.set_viewport_size({'width':1440,'height':920})
 def go(key):a.click('nav a[href="#'+key+'"]')
 go('fotografias')
 a.click('[data-edit="rx9"]')
 a.fill('#photo-edit [name=title]','Volta de teste')
 a.click('#photo-edit button')
 expect(a.locator('#photo-result')).to_contain_text('guardadas')
 go('sessoes')
 a.locator('#past-list button').first.click()
 expect(a.locator('#past-times')).to_contain_text('Tiago Costa')
 print('Arquivo e edição OK')
 go('pilotos')
 pwd=secrets.token_urlsafe(24)
 email=secrets.token_hex(4)+'@example.invalid'
 for k,v in [('name','Nome de Teste'),('email',email),('password',pwd),('phone','123'),('car_number','246'),('team','Teste')]:
  a.fill('#driver-form [name='+k+']',v)
 a.click('#driver-form button')
 expect(a.locator('#driver-status')).to_contain_text('sucesso')
 expect(a.locator('#drivers-list')).to_contain_text(email)
 a.locator('[data-profile]').first.click()
 a.fill('#driver-form [name=email]','perfil@example.invalid')
 pwd2=secrets.token_urlsafe(20)
 a.fill('#driver-form [name=password]',pwd2)
 a.click('#driver-form button')
 expect(a.locator('#drivers-list')).to_contain_text('perfil@example.invalid')
 print('Contas OK')
 go('inscricoes')
 a.select_option('#entry-event',index=1)
 for i in [1,2]:
  a.select_option('#entry-driver',index=i+2)
  a.click('#entry-form button')
  expect(a.locator('#entries-list .list-row')).to_have_count(i)
 go('sessoes')
 a.select_option('#session-event',index=1)
 a.fill('#session-form [name=name]','Teste')
 a.click('#session-form button')
 a.click('[data-session-action=start]')
 expect(a.locator('[data-session-action=finish]')).to_be_visible()
 go('tempos')
 expect(a.locator('#lap-entry option')).to_have_count(3)
 for i,t in [(1,'40.123'),(2,'39.789')]:
  a.select_option('#lap-entry',index=i)
  a.fill('[name=lap_seconds]',t)
  a.click('#manual-lap-form button')
  expect(a.locator('#laps')).to_contain_text(t)
 expect(a.locator('#laps .list-row').first).to_contain_text('39.789')
 print('Cronometragem OK')
 go('fotografias')
 driver_id=a.locator('#media-driver option').filter(has_text='Nome de Teste').get_attribute('value')
 a.click('[data-deliver="rx9"]')
 a.select_option('#delivery select',driver_id)
 a.click('#delivery button')
 expect(a.locator('#delivery-status')).to_contain_text('atualizada')
 a.select_option('#media-driver',driver_id)
 a.set_input_files('#files',['public/assets/rx/0.webp','public/assets/rx/1.webp'])
 a.click('#media-form button')
 expect(a.locator('#media-status')).to_contain_text('2 de 2')
 a.goto(u+'galeria')
 expect(a.locator('.photo')).to_have_count(10)
 expect(a.locator('.photo').first).to_have_attribute('data-caption','Volta de teste')
 a.goto(u+'portal')
 a.fill('#driver-login [name=email]',email)
 a.fill('#driver-login [name=password]',pwd)
 a.click('#driver-login button')
 expect(a.locator('#driver-logout')).to_be_visible()
 expect(a.locator('#my-images img')).to_have_count(3)
 links=a.locator('#my-images a[download]')
 from pathlib import Path
 saved=[]
 for i in [0,2]:
  target=links.nth(i); saved.append(target.get_attribute('href'))
  with a.expect_download() as grab:target.click()
  download=grab.value
  assert download.suggested_filename.endswith('.webp')
  payload=download.path().read_bytes()
  choices=[9] if i==2 else [0,1]
  assert any(payload==Path(f'public/assets/rx/{n}.webp').read_bytes() for n in choices)
 a.locator('#my-images .photo').first.click()
 expect(a.locator('dialog[open] a[download]')).to_have_attribute('href',saved[0])
 a.click('#zoom');a.click('#close')
 a.click('#driver-logout')
 expect(a.locator('#driver-login')).to_be_visible()
 for link in saved:assert a.evaluate('async path => (await fetch(path)).status',link)==401
 a.fill('#driver-login [name=email]','perfil@example.invalid')
 a.fill('#driver-login [name=password]',pwd2)
 a.click('#driver-login button')
 expect(a.locator('#driver-logout')).to_be_visible()
 expect(a.locator('#my-images img')).to_have_count(0)
 for link in saved:assert a.evaluate('async path => (await fetch(path)).status',link)==404
 print('Downloads e isolamento OK')
 assert not errors,errors
 # Só na base local de teste. Exercitar 2 páginas com ficheiros reais do portefólio.
 a.goto(u+'admin/')
 a.wait_for_selector('#choices select',state='attached')
 go('fotografias')
 a.set_input_files('#files','public/assets/rx/2-s.webp')
 a.evaluate("""async () => {
  const file=document.querySelector('#files').files[0];
  for(let n=0;n<50;n++){
   const data=new FormData();
   data.append('file',file);data.append('is_public','1');
   data.append('title', n===0?'Mação · Série antiga':'Imagem '+n);
   const res=await fetch('/admin/painel/api/admin/media',{method:'POST',body:data});
   if(!res.ok)throw Error('Falha no lote de teste '+n);
  }
 }""")
 a.click('#refresh')
 expect(a.locator('#more-media')).to_be_visible()
 a.click('#more-media')
 expect(a.locator('#media-list img')).to_have_count(62)
 a.goto(u+'galeria')
 expect(a.locator('.photo')).to_have_count(58)
 a.click('#more-photos')
 expect(a.locator('.photo')).to_have_count(60)
 a.fill('.tools [name=q]','macao')
 a.click('.tools button')
 expect(a.locator('.photo')).to_have_count(1)
 link=a.locator('.photo img').get_attribute('src').split('/')[-1]
 a.goto(u+'galeria?photo='+link)
 expect(a.locator('dialog[open]')).to_contain_text('Mação')
 a.click('#save')
 a.click('#close')
 a.check('#fav')
 expect(a.locator('.photo.marked')).to_have_count(1)
 print('Paginação D1, R2, pesquisa e partilha OK')
 a.goto(u)
 expect(a.locator('footer .legal .exit-preview')).to_have_count(1)
 for width in [1440,1152,1001,851,768,621,510,390,320]:
  a.set_viewport_size({'width':width,'height':920})
  assert a.evaluate("document.documentElement.scrollWidth<=innerWidth"),width
  expect(a.locator('.exit-preview button')).to_be_visible()
 a.click('.exit-preview button')
 expect(a.locator('input[name=password]')).to_be_visible()
 print('Saída da pré-visualização OK')
