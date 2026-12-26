/**
 * Prêmios da batalha com o servidor de verdade (banco temporário, Mestre falso, montador falso do cartão): uma luta
 * curta conta quem derrubou quem, o diário ganha a linha dos prêmios com os dados do cartão (e o inglês pronto), o app
 * vê os cartões na mesa, a TV vê o último e o endereço com chave entrega o PNG.
 * Rodar: npm test
 */
"use strict";
const { comVideo } = require("./video-dado-teste");   // dado real só com o vídeo da rolagem
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-premios-"));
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
delete process.env.ADMIN_PASS;
require("./mestre-falso");
const { server, db, premios } = require("../server");

let base;
after(() => { server.close(); server.closeAllConnections?.(); db.close(); fs.rmSync(pasta, { recursive: true, force: true }); });

async function api(metodo, rota, { corpo, token, idioma } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (idioma) headers["x-idioma"] = idioma;
  const r = await fetch(base + rota, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined });
  const buf = Buffer.from(await r.arrayBuffer());
  let d; try { d = JSON.parse(buf.toString("utf8")); } catch { d = buf; }
  return { st: r.status, d, tipo: r.headers.get("content-type") };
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
const gob = (i) => ({ id: `ini_${i}`, nome: `Goblin ${i + 1}`, pv: 1, pvMax: 1, ca: 5, ataque: 0, dano: "1", des: 0, alcance: "corpo" });
const espera = () => new Promise((ok) => setImmediate(ok));
const combateAtual = (codigo) => db.prepare("SELECT combate FROM mesas WHERE codigo = ?").get(codigo).combate;

let mario, lucia, montados = [];
before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
  mario = await conta("Mário", "mario@premios.br");
  lucia = await conta("Lúcia", "lucia@premios.br");
  // sem ffmpeg nos testes: o montador falso grava um PNG mínimo e guarda o que recebeu
  premios.usarRenderizador(async (p) => { montados.push(p); fs.writeFileSync(p.saida, Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])); });
});

async function mesaEmJogo() {
  const { d } = await post("/api/mesa/criar", { nome: mario.nome }, mario);
  await post(`/api/mesa/entrar/${d.codigo}`, { nome: lucia.nome }, lucia);
  for (const j of [mario, lucia]) {
    db.prepare("DELETE FROM criacoes WHERE uid = ?").run(j.id);
    assert.equal((await post("/api/salvar-ficha", { codigo: d.codigo, ficha: fichaBase(j.nome) }, j)).st, 200);
  }
  assert.equal((await post("/api/comecar-aventura", { codigo: d.codigo }, mario)).st, 200);
  return d.codigo;
}

test("uma luta curta: o diário ganha os prêmios, o app vê o cartão, a TV vê o último e a imagem sai pelo endereço com chave", async () => {
  const codigo = await mesaEmJogo();
  const inimigos = [gob(0), gob(1)];
  db.prepare("UPDATE mesas SET combate = ?, rolagem = NULL WHERE codigo = ?").run(JSON.stringify({
    rodada: 1, vez: 0, inicioVez: Date.now(), id: "luta_premios",
    ordem: [{ id: mario.id, tipo: "pj", nome: "Mário", ini: 20 }, { id: lucia.id, tipo: "pj", nome: "Lúcia", ini: 19 }, ...inimigos.map((i) => ({ id: i.id, tipo: "ini", nome: i.nome, ini: 5 }))],
    inimigos }), codigo);
  // o Mário derruba o primeiro goblin com um 20; a Lúcia derruba o último (o golpe final)
  assert.equal((await post("/api/acao-combate", { codigo, tipo: "ataque", nome: "Machado de batalha", alvo: "ini_0" }, mario)).st, 200);
  assert.equal((await post("/api/rolar", await comVideo(server, { codigo, valor: 20 }, mario), mario)).st, 200);
  await espera();
  if (JSON.parse(combateAtual(codigo)).vez === 0) await post("/api/encerrar-turno", { codigo }, mario);
  assert.equal((await post("/api/acao-combate", { codigo, tipo: "ataque", nome: "Machado de batalha", alvo: "ini_1" }, lucia)).st, 200);
  assert.equal((await post("/api/rolar", await comVideo(server, { codigo, valor: 15 }, lucia), lucia)).st, 200);
  for (let i = 0; i < 5; i++) await espera();
  assert.equal(combateAtual(codigo), null, "o combate acabou");
  await premios.esperar();

  // o cartão foi montado com os dois, a Lúcia (golpe final) como Herói
  assert.equal(montados.length, 1);
  const m = montados[0];
  assert.equal(m.titulo, "VITÓRIA!");
  assert.equal(m.vitoria, true);
  assert.deepEqual(m.lista.map((x) => x.id), ["heroi", "ceifador"], "o id escolhe o emblema");
  assert.ok(m.fundo && fs.existsSync(m.fundo), "o fundo do cartão é a imagem da cena que a mesa já tem");
  assert.match(m.subtitulo, /^Prêmios da batalha · .* · Dia 1$|^Prêmios da batalha · Dia 1$/);
  assert.deepEqual(m.lista.map((x) => [x.nome, x.titulo, x.linha, x.mvp]), [
    ["Lúcia", "Herói da Batalha", "1 derrubado · golpe final", true],
    ["Mário", "Ceifador", "1 inimigo derrubado", false]]);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM premios_placar").get().n, 0, "o placar é apagado no fim");

  // o diário: a linha dos prêmios com os dados do cartão; em inglês, a frase pronta
  const log = (await get(`/api/mesa/${codigo}/log`, mario)).d;
  const linha = log.find((e) => e.dados?.premios);
  assert.ok(linha, log.map((e) => e.texto).join(" | "));
  assert.equal(linha.tipo, "sys");
  assert.equal(linha.texto, "Prêmios da batalha: Lúcia, Herói da Batalha (1 derrubado · golpe final); Mário, Ceifador (1 inimigo derrubado).");
  const p = linha.dados.premios;
  assert.match(p.url, /\/cartoes\/[0-9a-f-]{36}-[0-9a-f]{24}\.jpg$/);
  assert.deepEqual(p.lista.map((x) => x.titulo), ["Herói da Batalha", "Ceifador"]);
  assert.ok(!("uid" in p.lista[0]));
  assert.ok(log.findIndex((e) => e.dados?.premios) > log.findIndex((e) => e.texto === "Combate encerrado. Vitória do grupo!"));
  const logEn = (await get(`/api/mesa/${codigo}/log`, mario, "en")).d;
  assert.equal(logEn.find((e) => e.dados?.premios).textoEn, "Battle awards: Lúcia, Hero of the Battle (1 downed · final blow); Mário, Reaper (1 enemy downed).");

  // o app: a lista de cartões da mesa; a TV: o último
  const mesa = (await get(`/api/mesa/${codigo}`, lucia)).d;
  assert.equal(mesa.cartoes.length, 1);
  assert.equal(mesa.cartoes[0].url, p.url);
  assert.equal(mesa.cartoes[0].lista[1].nome, "Mário");
  assert.equal(premios.paraTv(codigo).url, p.url);

  // o PNG pelo endereço com chave; com a chave errada, nada
  const rota = new URL(p.url).pathname;
  const img = await get(rota);
  assert.equal(img.st, 200);
  assert.equal(img.tipo, "image/jpeg");
  assert.deepEqual([...img.d.subarray(0, 2)], [0xff, 0xd8]);
  assert.equal((await get(rota.replace(/-[0-9a-f]{24}\.jpg$/, "-000000000000000000000000.jpg"))).st, 404);
});

test("o turno dos inimigos não dá pontos a ninguém e quem leva dano de pé aparece no placar", async () => {
  const codigo = await mesaEmJogo();
  // um goblin forte que bate na Lúcia no turno dele; o Mário erra e passa a vez
  const forte = { id: "ini_0", nome: "Goblin chefe", pv: 30, pvMax: 30, ca: 30, ataque: 30, dano: "3", des: 0, alcance: "corpo" };
  db.prepare("UPDATE mesas SET combate = ?, rolagem = NULL WHERE codigo = ?").run(JSON.stringify({
    rodada: 1, vez: 0, inicioVez: Date.now(), id: "luta_turno",
    ordem: [{ id: mario.id, tipo: "pj", nome: "Mário", ini: 20 }, { id: "ini_0", tipo: "ini", nome: "Goblin chefe", ini: 10 }, { id: lucia.id, tipo: "pj", nome: "Lúcia", ini: 5 }],
    inimigos: [forte] }), codigo);
  assert.equal((await post("/api/acao-combate", { codigo, tipo: "ataque", nome: "Machado de batalha", alvo: "ini_0" }, mario)).st, 200);
  assert.equal((await post("/api/rolar", await comVideo(server, { codigo, valor: 2 }, mario), mario)).st, 200);
  for (let i = 0; i < 5; i++) await espera();
  if (JSON.parse(combateAtual(codigo)).vez === 0) await post("/api/encerrar-turno", { codigo }, mario);
  for (let i = 0; i < 5; i++) await espera();
  const pl = JSON.parse(db.prepare("SELECT dados FROM premios_placar WHERE codigo = ? AND combate = 'luta_turno'").get(codigo).dados);
  assert.deepEqual([pl.p[mario.id].ataques, pl.p[mario.id].acertos, pl.p[mario.id].dano], [1, 0, 0]);
  const levou = (pl.p[mario.id].recebido || 0) + (pl.p[lucia.id]?.recebido || 0);
  assert.ok(levou > 0, JSON.stringify(pl));
  assert.equal(pl.semAutor, false);
});
