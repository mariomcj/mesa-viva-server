// Junta o código do mapa 3D num arquivo só: public/mapa3d/mapa3d.js. Rode depois de mudar qualquer coisa em mapa3d/fontes/.
// Usa o empacotador e o three.js que já vêm com a landing: cd site-landing && npm ci && cd .. && node mapa3d/empacotar.mjs
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import path from 'node:path'; import fs from 'node:fs'; import { createHash } from 'node:crypto';
const aqui = path.dirname(fileURLToPath(import.meta.url)), site = path.join(aqui, '../site-landing/'), pede = createRequire(site + 'package.json');
const { build } = await import('file:///' + path.join(path.dirname(pede.resolve('rolldown/package.json')), 'dist/index.mjs').replace(/\\/g, '/'));
// O mesmo vale para os .bin: sem a versão no endereço, a lista nova de peças seria lida com o arquivo velho guardado no Cloudflare
const marca = (f) => createHash('sha256').update(fs.readFileSync(path.join(aqui, '../public/mapa3d', f))).digest('hex').slice(0, 8);
// a pasta arte/ (visual detalhado) tem uma versão só para todos os arquivos
const dirArte = path.join(aqui, '../public/mapa3d/arte'), daArte = createHash('sha256'); for (const t of ['completa', 'leve']) for (const f of fs.readdirSync(path.join(dirArte, t)).sort()) daArte.update(t + '/' + f).update(fs.readFileSync(path.join(dirArte, t, f)));
fs.writeFileSync(path.join(aqui, 'fontes/versoes.js'), '// Gerado por empacotar.mjs\nexport const VERSOES = ' + JSON.stringify({ ...Object.fromEntries(['modelos/pecas.bin', 'modelos/anim.bin', 'cenario/pecas.bin'].map((f) => [f, marca(f)])), arte: daArte.digest('hex').slice(0, 8) }) + ';\n');
await build({ input: path.join(aqui, 'fontes/tv.js'), resolve: { alias: { three: path.join(site, 'node_modules/three/build/three.module.js') } }, transform: { target: 'es2017' },
  output: { file: path.join(aqui, '../public/mapa3d/mapa3d.js'), format: 'iife', minify: true } });
const saida = path.join(aqui, '../public/mapa3d/mapa3d.js');
fs.writeFileSync(saida, '/* Mapa 3D do Mesa Viva (fontes em mapa3d/). Inclui three.js r187, licença MIT: ver LICENSE-three.txt */\n' + fs.readFileSync(saida, 'utf8'));
// O Cloudflare e os aparelhos guardam o .js por horas: a versão no endereço muda junto com o conteúdo
const versao = createHash('sha256').update(fs.readFileSync(saida)).digest('hex').slice(0, 8);
for (const p of ['mapa3d/app.html', 'mapa3d/previa.html', 'mapa3d/filme.html', 'mapa3d/masmorra.html', 'projecao.html']) {
  const f = path.join(aqui, '../public', p), antes = fs.readFileSync(f, 'utf8'), depois = antes.replace(/mapa3d\.js(\?v=\w+)?'/, `mapa3d.js?v=${versao}'`);
  if (depois !== antes) fs.writeFileSync(f, depois);
}
console.log('mapa3d.js', versao, (fs.statSync(saida).size / 1024).toFixed(0), 'KB');
