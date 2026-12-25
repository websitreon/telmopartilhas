import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const files = [
  'src/worker.js',
  'src/catalog.js',
  'src/delivery.js',
  'src/media-page.js',
  'public/js/photos.js',
  'public/js/app.js',
  'public/sw.js',
  'public/js/site.js',
  'public/js/results.js',
  'public/js/tracks.js',
  'public/js/portal.js',
  'public/js/admin.js'
];
for (const file of files) {
  if (!existsSync(file)) throw new Error(`Ficheiro em falta: ${file}`);
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}
for (const file of [
  'public/index.html', 'public/pilotos.html', 'public/classificacoes.html',
  'public/galeria.html', 'public/portal.html', 'public/admin/index.html',
  'public/css/site.css', 'public/css/admin.css', 'migrations/0001_initial.sql'
]) if (!existsSync(file)) throw new Error(`Ficheiro em falta: ${file}`);
const config = readFileSync('wrangler.toml', 'utf8');
if (!config.includes('telmo-partilhas-rx-db')) throw new Error('D1 nova não configurada');
console.log('Telmo Partilhas Rallycross: verificações de estrutura e sintaxe concluídas.');
for(const file of ['index','galeria','pilotos','calendario','classificacoes','servicos','reportagens','portal','privacidade','cookies','termos','404']){
 const html=readFileSync('public/'+file+'.html','utf8');
 for(const [,url] of html.matchAll(/(?:src|href)="(\/[^"]*)"/g)){
  const path=url.split(/[?#]/)[0];
  const name='public'+(path==='/'?'/index':path);
  if(!existsSync(name)&&!existsSync(name+'.html'))throw Error(file+' → '+url);
 }
 if(!html.includes('instagram.com/telmo_partilhas_rx/')||!html.includes('facebook.com/TelmoPartilhasRX/'))throw Error('Faltam contactos');
}
for(let n=0;n<10;n++)for(const size of ['','-s'])if(!existsSync('public/assets/rx/'+n+size+'.webp'))throw Error('Fotografia em falta');
execFileSync(process.execPath, ['tests/results.mjs'], {stdio:'inherit'});
