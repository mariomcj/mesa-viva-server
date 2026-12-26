/**
 * Presente de Natal: as regras (dia de Brasília, joia rara, inventário cheio, um por conta por dia) e uma luta
 * curta no servidor de verdade (banco temporário, Mestre falso) que termina com o presente no diário e na ficha.
 * Rodar: npm test
 */
"use strict";
const { comVideo } = require("./video-dado-teste");   // dado real só com o vídeo da rolagem
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");
const Database = require("better-sqlite3");
const NT = require("../natal");
const FJ = require("../forja");
const R = require("../regras");
const I = require("../ingles");

// ── regras ──
test("o dia é o de Brasília: 24/12 às 23h em Brasília ainda é 24, mesmo já sendo 25 em UTC", () => {
  assert.equal(NT.diaEmBrasilia(Date.UTC(2026, 11, 25, 2, 0)), "2026-12-24");
  assert.equal(NT.diaEmBrasilia(Date.UTC(2026, 11, 25, 3, 0)), "2026-12-25");
  assert.equal(NT.diaEmBrasilia(Date.UTC(2026, 11, 26, 2, 59)), "2026-12-25");
  assert.equal(NT.diaEmBrasilia(Date.UTC(2026, 11, 26, 3, 0)), "2026-12-26");
});

test("os dias: 24 e 25/12 por padrão, outra lista pelo ambiente, \"0\" desliga", () => {
  assert.deepEqual(NT.diasDoPresente(undefined), ["2026-12-24", "2026-12-25"]);
  assert.deepEqual(NT.diasDoPresente(""), ["2026-12-24", "2026-12-25"]);
  assert.deepEqual(NT.diasDoPresente("0"), []);
  assert.deepEqual(NT.diasDoPresente("2026-12-31, 2027-01-01, lixo"), ["2026-12-31", "2027-01-01"]);
});

test("o presente: 100 de ouro e uma joia lapidada (rara) de tipo sorteado; junta com uma igual", () => {
  const tipos = Object.keys(FJ.JOIAS);
  assert.equal(NT.joiaSorteada(() => 0), `${tipos[0]}:lapidada`);
  assert.equal(NT.joiaSorteada(() => 0.9999), `${tipos[tipos.length - 1]}:lapidada`);
  const f = { nome: "Thorin", ouro: 5, inventario: [] };
  const p = NT.presentear(f, () => 0);
  assert.equal(p.texto, "Presente de Natal para Thorin: 100 de ouro e Rubi lapidado!");
  assert.equal(f.ouro, 105);
  assert.equal(f.inventario.length, 1);
  assert.equal(f.inventario[0].joia, "rubi:lapidada");
  assert.equal(f.inventario[0].raridade, "raro");
  NT.presentear(f, () => 0);
  assert.equal(f.inventario.length, 1);
  assert.equal(f.inventario[0].qtd, 2, "a segunda joia igual junta na mesma linha");
  assert.equal(I.paraIngles(p.texto), "Christmas gift for Thorin: 100 gold and Cut ruby!");
});

test("inventário cheio: a joia vira o valor dela em ouro", () => {
  const cheio = Array.from({ length: R.MAX_ITENS }, (_, i) => ({ nome: `Pedra ${i}`, qtd: 1, tipo: "outro" }));
  const f = { nome: "Ana", ouro: 0, inventario: cheio };
  const p = NT.presentear(f, () => 0);
  assert.equal(f.inventario.length, R.MAX_ITENS);
  assert.equal(f.ouro, 100 + FJ.joiaDoCodigo("rubi:lapidada").valor);
  assert.equal(p.texto, `Presente de Natal para Ana: ${f.ouro} de ouro!`);
  assert.equal(I.paraIngles(p.texto), `Christmas gift for Ana: ${f.ouro} gold!`);
});

test("um presente por conta por dia, em qualquer mesa; fora dos dias, nada", () => {
  const banco = new Database(":memory:");
  let t = Date.UTC(2026, 11, 24, 15, 0);
  const salvas = [], linhas = [];
  const nt = NT.instalar({ db: banco, agora: () => t, dias: () => NT.diasDoPresente(""), rng: () => 0, salvarFicha: (c, f) => salvas.push([c, f.nome]), registrar: (c, l) => linhas.push([c, l.texto]) });
  const a = { uid: "u1", nome: "Thorin", ouro: 0, inventario: [] }, b = { uid: "u2", nome: "Ana", ouro: 0, inventario: [] };
  assert.equal(nt.aoVencer("MESA1", [a, b]).length, 2);
  assert.equal(nt.aoVencer("MESA1", [a, b]).length, 0, "a segunda vitória no mesmo dia não dá outro");
  assert.equal(nt.aoVencer("MESA2", [{ ...a, inventario: [] }]).length, 0, "nem em outra mesa");
  assert.deepEqual(salvas, [["MESA1", "Thorin"], ["MESA1", "Ana"]]);
  assert.equal(linhas.length, 2);
  t = Date.UTC(2026, 11, 25, 15, 0);                     // dia 25: ganha de novo
  assert.equal(nt.aoVencer("MESA2", [a]).length, 1);
  assert.equal(a.ouro, 200);
  t = Date.UTC(2026, 11, 26, 15, 0);                     // dia 26: acabou
  assert.equal(nt.aoVencer("MESA2", [a, b]).length, 0);
  t = Date.UTC(2026, 11, 23, 15, 0);                     // antes também não
  assert.equal(nt.aoVencer("MESA2", [a, b]).length, 0);
  banco.close();
});

// ── servidor de verdade ──
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-natal-"));
process.env.DB_PATH = path.join(pasta, "teste.db");
process.env.CARTOES_PASTA = path.join(pasta, "cartoes");
process.env.VIDEO_PASTA = path.join(pasta, "videos");
process.env.OPENROUTER_API_KEY = "chave-falsa";
process.env.LOG_REQUESTS = "0";
process.env.IMAGENS_DE_FUNDO = "0";
process.env.IMAGENS_DE_MAPA = "0";
process.env.LIMITE_IA_MAX = "100000";
process.env.RATE_MULTIPLICADOR = "1000";
process.env.IA_AUSENTE = "0";
process.env.ENCONTROS_DE_ESTRADA = "0";
process.env.PREMIOS_COMBATE = "0";
process.env.PRESENTE_NATAL_DIAS = NT.diaEmBrasilia(Date.now());   // o teste roda em qualquer data
delete process.env.ADMIN_PASS;
require("./mestre-falso");
const { server, db } = require("../server");

let base;
after(() => { server.close(); server.closeAllConnections?.(); db.close(); fs.rmSync(pasta, { recursive: true, force: true }); });

async function api(metodo, rota, { corpo, token, idioma } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (idioma) headers["x-idioma"] = idioma;
  const r = await fetch(base + rota, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined });
  const t = await r.text();
  let d; try { d = JSON.parse(t); } catch { d = t; }
  return { st: r.status, d };
}
const post = (rota, corpo, j) => api("POST", rota, { corpo, token: j?.token });
const get = (rota, j, idioma) => api("GET", rota, { token: j?.token, idioma });
async function conta(nome, email) {
  const r = await post("/api/auth/registrar", { nome, email, senha: "senha123" });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  return { token: r.d.token, id: r.d.usuario.id, nome };
}
const fichaBase = (nome) => ({ nome, raca: "Anão", classe: "Guerreiro", atributos: { for: 16, des: 12, con: 14, int: 8, sab: 12, car: 10 },
  ca: 16, pericias: ["Atletismo"], ataques: [{ nome: "Machado de batalha", bonus: 5, dano: "1d8+3" }] });
const espera = () => new Promise((ok) => setImmediate(ok));
const combateAtual = (codigo) => db.prepare("SELECT combate FROM mesas WHERE codigo = ?").get(codigo).combate;
const fichaDe = (codigo, uid) => JSON.parse(db.prepare("SELECT dados FROM fichas WHERE codigo = ? AND uid = ?").get(codigo, uid).dados);

let mario;
before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
  mario = await conta("Mário", "mario@natal.br");
});

async function mesaComLuta() {
  const { d } = await post("/api/mesa/criar", { nome: mario.nome }, mario);
  db.prepare("DELETE FROM criacoes WHERE uid = ?").run(mario.id);
  assert.equal((await post("/api/salvar-ficha", { codigo: d.codigo, ficha: fichaBase(mario.nome) }, mario)).st, 200);
  assert.equal((await post("/api/comecar-aventura", { codigo: d.codigo }, mario)).st, 200);
  const gob = { id: "ini_0", nome: "Goblin 1", pv: 1, pvMax: 1, ca: 5, ataque: 0, dano: "1", des: 0, alcance: "corpo" };
  db.prepare("UPDATE mesas SET combate = ?, rolagem = NULL WHERE codigo = ?").run(JSON.stringify({
    rodada: 1, vez: 0, inicioVez: Date.now(), id: `luta_${d.codigo}`,
    ordem: [{ id: mario.id, tipo: "pj", nome: "Mário", ini: 20 }, { id: gob.id, tipo: "ini", nome: gob.nome, ini: 5 }], inimigos: [gob] }), d.codigo);
  return d.codigo;
}
async function vencer(codigo) {
  assert.equal((await post("/api/acao-combate", { codigo, tipo: "ataque", nome: "Machado de batalha", alvo: "ini_0" }, mario)).st, 200);
  assert.equal((await post("/api/rolar", await comVideo(server, { codigo, valor: 20 }, mario), mario)).st, 200);
  for (let i = 0; i < 5; i++) await espera();
  assert.equal(combateAtual(codigo), null, "o combate acabou");
}

test("vencer um combate hoje dá o presente no diário e na ficha; a segunda vitória do dia não dá outro", async () => {
  const codigo = await mesaComLuta();
  const ouroAntes = fichaDe(codigo, mario.id).ouro || 0;
  await vencer(codigo);
  const log = (await get(`/api/mesa/${codigo}/log`, mario)).d;
  const linha = log.find((e) => /^Presente de Natal para Mário: 100 de ouro e .+ (lapidado|lapidada)!$/.test(e.texto || ""));
  assert.ok(linha, log.map((e) => e.texto).join(" | "));
  assert.equal(linha.tipo, "sys");
  assert.ok(log.indexOf(linha) > log.findIndex((e) => e.texto === "Combate encerrado. Vitória do grupo!"));
  const logEn = (await get(`/api/mesa/${codigo}/log`, mario, "en")).d;
  assert.match(logEn.find((e) => e.id === linha.id)?.textoEn || "", /^Christmas gift for Mário: 100 gold and Cut .+!$/);
  const f = fichaDe(codigo, mario.id);
  const joia = f.inventario.find((x) => x.joia?.endsWith(":lapidada"));
  assert.ok(joia, JSON.stringify(f.inventario));
  assert.ok(f.ouro >= ouroAntes + 100, `ouro ${ouroAntes} → ${f.ouro}`);

  const outra = await mesaComLuta();
  await vencer(outra);
  const log2 = (await get(`/api/mesa/${outra}/log`, mario)).d;
  assert.ok(!log2.some((e) => /^Presente de Natal/.test(e.texto || "")), "um por conta por dia");
});
