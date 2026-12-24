import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const files = [
  'src/worker.js',
  'public/js/site.js',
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
