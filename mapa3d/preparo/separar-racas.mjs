// Divide modelos/pecas.* em dois: o que é CC0 (modelos/) e o que veio dos pacotes com licença própria (racas/).
// uso: node separar-racas.mjs <demo-3d/modelos> <public/mapa3d>
import fs from 'node:fs'; import path from 'node:path';
const [de, para] = process.argv.slice(2), D = JSON.parse(fs.readFileSync(path.join(de, 'pecas.json'), 'utf8')), B = fs.readFileSync(path.join(de, 'pecas.bin'));
const propria = (n) => /^[MF]_(elfo|orc|draconato)_|^(imp|puglin)_/.test(n);
const TEX = ['pele_elfo_M', 'pele_elfo_F', 'pele_orc_M', 'pele_orc_F', 'pele_draconato', 'olho_verde', 'olho_orc', 'cabelo_3', 'puglin_1', 'puglin_2', 'puglin_3', 'imp_1', 'imp_2', 'imp_3'];
const nomes = Object.keys(D.pecas).sort((a, b) => D.pecas[a].p - D.pecas[b].p), CAMPOS = ['p', 'n', 'u', 'j', 'w', 'i', 'd'];
const lados = { modelos: { pecas: {}, b: [], at: 0 }, racas: { pecas: {}, b: [], at: 0 } };
nomes.forEach((n, k) => {
  const p = D.pecas[n], ini = p.p, fim = k + 1 < nomes.length ? D.pecas[nomes[k + 1]].p : B.length, L = lados[propria(n) ? 'racas' : 'modelos'];
  for (const c of CAMPOS) if (p[c] !== undefined && (p[c] < ini || p[c] >= fim)) throw new Error('fora de ordem: ' + n);
  const q = { ...p }; for (const c of CAMPOS) if (q[c] !== undefined) q[c] += L.at - ini;
  L.pecas[n] = q; L.b.push(B.subarray(ini, fim)); L.at += fim - ini; if (L.at % 4) { const f = 4 - L.at % 4; L.b.push(Buffer.alloc(f)); L.at += f; }
});
const esq = (f) => Object.fromEntries(Object.entries(D.esqueletos).filter(([k]) => f(k)));
for (const [n, L] of Object.entries(lados)) {
  const dir = path.join(para, n); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'pecas.bin'), Buffer.concat(L.b));
  const h = n === 'modelos'; fs.writeFileSync(path.join(dir, 'pecas.json'), JSON.stringify(h ? { esqueletos: esq((k) => k.length === 1), ossosAnim: D.ossosAnim, clipes: D.clipes, pecas: L.pecas } : { esqueletos: esq((k) => k.length > 1), pecas: L.pecas }));
  console.log(n, Object.keys(L.pecas).length, 'peças', L.at);
}
fs.copyFileSync(path.join(de, 'anim.bin'), path.join(para, 'modelos/anim.bin'));
for (const f of fs.readdirSync(de)) if (f.endsWith('.webp')) fs.copyFileSync(path.join(de, f), path.join(para, TEX.includes(f.slice(0, -5)) ? 'racas' : 'modelos', f));
