/**
 * Leva 25 com o servidor de verdade (banco temporário) e o Mestre falso: o dono liga e desliga os dados reais,
 * a forja (rotas e loja de joias), a ação de raça e a técnica de efeito do Monge no combate.
 * Rodar: npm test
 */
"use strict";
const { comVideo } = require("./video-dado-teste");   // dado real só com o vídeo da rolagem
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-leva25-"));
process.env.DB_PATH = path.join(pasta, "teste.db");
process.env.OPENROUTER_API_KEY = "chave-falsa";
process.env.LOG_REQUESTS = "0";
process.env.IMAGENS_DE_FUNDO = "0";
process.env.IMAGENS_DE_MAPA = "0";
process.env.LIMITE_IA_MAX = "100000";
process.env.RATE_MULTIPLICADOR = "1000";
process.env.IA_AUSENTE = "0";
delete process.env.ADMIN_PASS;
require("./mestre-falso");
const { server, db } = require("../server");

let base, ana, beto;
after(() => { server.close(); server.closeAllConnections?.(); db.close(); fs.rmSync(pasta, { recursive: true, force: true }); });

async function api(metodo, rota, { corpo, token, build } = {}) {
  const headers = { "Content-Type": "application/json", "x-app-build": String(build || 27) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(base + rota, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined });
  const txt = await r.text();
  let d; try { d = JSON.parse(txt); } catch { d = txt; }
  return { st: r.status, d };
}
const post = (rota, corpo, j, o = {}) => api("POST", rota, { corpo, token: j?.token, ...o });
const get = (rota, j, o = {}) => api("GET", rota, { token: j?.token, ...o });
async function conta(nome, email) {
  const r = await post("/api/auth/registrar", { nome, email, senha: "senha123" });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  return { token: r.d.token, id: r.d.usuario.id, nome };
}
const atr = { for: 10, des: 16, con: 14, int: 10, sab: 14, car: 8 };
const FICHAS = {
  Ana: { nome: "Ana", raca: "Draconato", linhagem: "gelo", classe: "Monge", atributos: atr, ca: 10, pericias: ["Acrobacia"], ataques: [{ nome: "Golpe desarmado", bonus: 0, dano: "1d6" }] },
  Beto: { nome: "Beto", raca: "Gnomo", classe: "Artífice", atributos: { ...atr, int: 16, des: 12, sab: 10 }, ca: 10, pericias: ["Arcanismo"],
    ataques: [{ nome: "Besta leve", bonus: 3, dano: "1d8+1", alcance: "distancia" }], magias: [{ nome: "Raio Faiscante" }, { nome: "Reparo Arcano" }] },
};
const lerFicha = (codigo, uid) => JSON.parse(db.prepare("SELECT dados FROM fichas WHERE codigo = ? AND uid = ?").get(codigo, uid).dados);
const mudarFicha = (codigo, uid, campos) => db.prepare("UPDATE fichas SET dados = ? WHERE codigo = ? AND uid = ?").run(JSON.stringify({ ...lerFicha(codigo, uid), ...campos }), codigo, uid);
const lerCombate = (codigo) => JSON.parse(db.prepare("SELECT combate FROM mesas WHERE codigo = ?").get(codigo).combate || "null");

async function mesaEmJogo(jogadores) {
  const [dono, ...outros] = jogadores;
  const { d } = await post("/api/mesa/criar", { nome: dono.nome }, dono);
  for (const j of outros) await post(`/api/mesa/entrar/${d.codigo}`, { nome: j.nome }, j);
  for (const j of jogadores) {
    db.prepare("DELETE FROM criacoes WHERE uid = ?").run(j.id);
    const r = await post("/api/salvar-ficha", { codigo: d.codigo, ficha: FICHAS[j.nome] }, j);
    assert.equal(r.st, 200, JSON.stringify(r.d));
  }
  assert.equal((await post("/api/comecar-aventura", { codigo: d.codigo }, dono)).st, 200);
  return d.codigo;
}
/** Combate montado à mão: a vez é de `primeiro`; dois goblins fracos ao lado. */
function combateFixo(codigo, pjs, primeiro) {
  const gob = (i) => ({ id: `ini_${i}`, nome: `Goblin ${i + 1}`, pv: 30, pvMax: 30, ca: 5, ataque: 0, dano: "1", des: 0, alcance: "corpo" });
  const ordem = [primeiro, ...pjs.filter((j) => j !== primeiro)];
  const c = {
    rodada: 1, vez: 0, inicioVez: Date.now(), id: `luta_${Math.random().toString(36).slice(2, 8)}`,
    ordem: [...ordem.map((j) => ({ id: j.id, tipo: "pj", nome: j.nome, ini: 20 })), { id: "ini_0", tipo: "ini", nome: "Goblin 1", ini: 5 }, { id: "ini_1", tipo: "ini", nome: "Goblin 2", ini: 4 }],
    inimigos: [gob(0), gob(1)],
    mapa: { colunas: 10, linhas: 14, descricao: "Pátio", terreno: [], imagem: "" },
    posicoes: { [pjs[0].id]: { x: 3, y: 8 }, [pjs[1].id]: { x: 6, y: 9 }, ini_0: { x: 3, y: 7 }, ini_1: { x: 4, y: 7 } }, deslocamento: {},
  };
  db.prepare("UPDATE mesas SET combate = ?, rolagem = NULL WHERE codigo = ?").run(JSON.stringify(c), codigo);
}

before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
  ana = await conta("Ana", "ana-l25@teste.com");
  beto = await conta("Beto", "beto-l25@teste.com");
});

test("fichas novas: Monge Draconato de gelo e Artífice Gnomo com a CA e as magias da classe", async () => {
  const codigo = await mesaEmJogo([ana, beto]);
  const a = lerFicha(codigo, ana.id), b = lerFicha(codigo, beto.id);
  assert.deepEqual([a.raca, a.classe, a.linhagem, a.ca], ["Draconato", "Monge", "gelo", 15]);
  assert.equal(a.ataques[0].dano, "1d6+3");
  assert.deepEqual([b.raca, b.classe, b.ca], ["Gnomo", "Artífice", 12]);
  assert.deepEqual(b.magias.map((m) => m.nome).sort(), ["Raio Faiscante", "Reparo Arcano"]);
  const mesa = (await get(`/api/mesa/${codigo}`, ana)).d;
  assert.equal(mesa.dadosReais, true, "padrão: pode rolar dado real");
  assert.equal(mesa.acoesRaciais.Draconato.id, "sopro");
});

test("dados reais: só o dono desliga; desligado, o servidor recusa o valor e rola sozinho", async () => {
  const codigo = await mesaEmJogo([ana, beto]);
  assert.equal((await post("/api/configurar-mesa", { codigo, dadosReais: false }, beto)).st, 403);
  const r = await post("/api/configurar-mesa", { codigo, dadosReais: false }, ana);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.equal((await get(`/api/mesa/${codigo}`, beto)).d.dadosReais, false);
  combateFixo(codigo, [ana, beto], ana);
  assert.equal((await post("/api/acao-combate", { codigo, tipo: "ataque", nome: "Golpe desarmado", alvo: "ini_0" }, ana)).st, 200);
  const recusa = await post("/api/rolar", await comVideo(server, { codigo, valor: 20 }, ana), ana);
  assert.equal(recusa.st, 409);
  assert.equal(recusa.d.error, "O dono da mesa deixou só a rolagem automática.");
  assert.equal((await post("/api/rolar", { codigo }, ana)).st, 200, "a rolagem automática segue");
  assert.equal((await post("/api/configurar-mesa", { codigo, dadosReais: true }, ana)).st, 200);
  assert.equal((await get(`/api/mesa/${codigo}`, ana)).d.dadosReais, true);
});

test("forja: estado, engastar pela rota, fora do combate só; loja vende joias ao app novo e esconde do antigo", async () => {
  const codigo = await mesaEmJogo([ana, beto]);
  mudarFicha(codigo, beto.id, { nivel: 5, ouro: 500, inventario: [...lerFicha(codigo, beto.id).inventario, { nome: "Besta leve", qtd: 1, tipo: "equipamento" }, { nome: "Rubi lascado", qtd: 3, tipo: "outro" }] });
  const est = (await get(`/api/mesa/${codigo}/forja`, beto)).d;
  assert.equal(est.aberta, true);
  assert.ok(est.armas.some((x) => x.nome === "Besta leve"), JSON.stringify(est.armas));
  assert.ok(est.joias.some((j) => j.nome === "Rubi lascado" && j.qtd === 3));
  const r = await post("/api/forja/engastar", { codigo, arma: "Besta leve", joia: "Rubi lascado" }, beto);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.equal(r.d.item, "Besta leve de Rubi");
  assert.equal(r.d.ouro, 500 - 4, "Artífice: 25% mais barato");
  const f = lerFicha(codigo, beto.id);
  assert.ok(f.ataques.some((a) => a.nome === "Besta leve de Rubi"), "o ataque equipado acompanha o nome novo");
  const loja = (await get(`/api/mesa/${codigo}/loja`, beto)).d;
  assert.ok(loja.itens.some((i) => i.categoria === "joia" && i.nome === "Rubi lascado"), "app novo vê joias");
  const antiga = (await get(`/api/mesa/${codigo}/loja`, beto, { build: 26 })).d;
  assert.ok(!antiga.itens.some((i) => i.categoria === "joia"), "app antigo não vê joias");
  combateFixo(codigo, [ana, beto], ana);
  assert.equal((await post("/api/forja/combinar", { codigo, joia: "Rubi lascado" }, beto)).st, 409, "no combate a forja fecha");
});

test("combate: sopro do Draconato uma vez por luta e técnica de efeito do Monge (Passo do Vento) sem rolagem", async () => {
  const codigo = await mesaEmJogo([ana, beto]);
  mudarFicha(codigo, ana.id, { nivel: 2, ataques: [...lerFicha(codigo, ana.id).ataques, { nome: "Passo do Vento" }] });
  combateFixo(codigo, [ana, beto], ana);
  assert.equal((await post("/api/acao-racial", { codigo, tipo: "ilusao" }, ana)).st, 409, "ilusão é do Gnomo");
  const pvAntes = lerCombate(codigo).inimigos[0].pv;
  const s = await post("/api/acao-racial", { codigo, tipo: "sopro", alvo: "ini_0" }, ana);
  assert.equal(s.st, 200, JSON.stringify(s.d));
  const c = lerCombate(codigo);
  assert.ok(c.inimigos[0].pv < pvAntes, "o sopro feriu");
  assert.ok(c.racial?.[ana.id]?.sopro, "gastou o uso do combate");
  // o sopro gastou a ação: a vez passou ou a ação está marcada; volta a vez para Ana com a ação livre
  c.vez = 0; c.turno = {}; delete c.turnos; delete c.bloco;      // leva 28: os turnos de cada herói ficam em c.turnos
  db.prepare("UPDATE mesas SET combate = ? WHERE codigo = ?").run(JSON.stringify(c), codigo);
  const outra = await post("/api/acao-racial", { codigo, tipo: "sopro", alvo: "ini_0" }, ana);
  assert.equal(outra.st, 409);
  assert.match(outra.d.error, /uma vez por combate/);
  const p = await post("/api/acao-combate", { codigo, tipo: "ataque", nome: "Passo do Vento" }, ana);
  assert.equal(p.st, 200, JSON.stringify(p.d));
  assert.equal(db.prepare("SELECT rolagem FROM mesas WHERE codigo = ?").get(codigo).rolagem, null, "técnica de efeito não pede rolagem");
});
