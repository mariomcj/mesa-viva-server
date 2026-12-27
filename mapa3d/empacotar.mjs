// Junta o código do mapa 3D num arquivo só: public/mapa3d/mapa3d.js. Rode depois de mudar qualquer coisa em mapa3d/fontes/.
// Usa o empacotador e o three.js que já vêm com a landing: cd site-landing && npm ci && cd .. && node mapa3d/empacotar.mjs
import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url'; import path from 'node:path'; import fs from 'node:fs';
const aqui = path.dirname(fileURLToPath(import.meta.url)), site = path.join(aqui, '../site-landing/'), pede = createRequire(site + 'package.json');
const { build } = await import('file:///' + path.join(path.dirname(pede.resolve('rolldown/package.json')), 'dist/index.mjs').replace(/\\/g, '/'));
await build({ input: path.join(aqui, 'fontes/tv.js'), resolve: { alias: { three: path.join(site, 'node_modules/three/build/three.module.js') } }, transform: { target: 'es2017' },
  output: { file: path.join(aqui, '../public/mapa3d/mapa3d.js'), format: 'iife', minify: true } });
const saida = path.join(aqui, '../public/mapa3d/mapa3d.js');
fs.writeFileSync(saida, '/* Mapa 3D do Mesa Viva (fontes em mapa3d/). Inclui three.js r187, licença MIT: ver LICENSE-three.txt */\n' + fs.readFileSync(saida, 'utf8'));
console.log('mapa3d.js', (fs.statSync(saida).size / 1024).toFixed(0), 'KB');
