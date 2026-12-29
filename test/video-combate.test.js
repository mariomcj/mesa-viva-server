/**
 * Vídeo do combate, sem IA: o roteiro do replay visto de cima e, com o servidor de verdade, o que a luta deixa guardado,
 * o pedido de gravação em 3D (só o dono), o envio com chave que vale uma vez, o vídeo visto de cima (app antigo ou
 * celular que não grava) e o arquivo baixado pelo endereço com chave. Sem ffmpeg: quem monta é falso. Banco temporário.
 */
"use strict";
const { comVideo } = require("./video-dado-teste");   // dado real só com o vídeo da rolagem
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const os = require("os");
const path = require("path");
const fs = require("fs");

const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "mesa-viva-video-"));
process.env.DB_PATH = path.join(pasta, "teste.db");
process.env.VIDEO_PASTA = path.join(pasta, "videos");
process.env.OPENROUTER_API_KEY = "chave-falsa";
process.env.LOG_REQUESTS = "0";
process.env.IMAGENS_DE_FUNDO = "0";
process.env.IMAGENS_DE_MAPA = "0";
process.env.LIMITE_IA_MAX = "100000";
process.env.RATE_MULTIPLICADOR = "1000";
process.env.IA_AUSENTE = "0";
delete process.env.ADMIN_PASS;
const falso = require("./mestre-falso");
const { server, db, video } = require("../server");
const V = require("../video-combate");

let base;
after(() => { server.close(); server.closeAllConnections?.(); db.close(); fs.rmSync(pasta, { recursive: true, force: true }); });

async function api(metodo, rota, { corpo, token } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(base + rota, { method: metodo, headers, body: corpo ? JSON.stringify(corpo) : undefined });
  const txt = await r.text();
  let d; try { d = JSON.parse(txt); } catch { d = txt; }
  return { st: r.status, d, tipo: r.headers.get("content-type"), anexo: r.headers.get("content-disposition") };
}
const post = (rota, corpo, j) => api("POST", rota, { corpo, token: j?.token });
const get = (rota, j) => api("GET", rota, { token: j?.token });
async function conta(nome, email) {
  const r = await post("/api/auth/registrar", { nome, email, senha: "senha123" });
  assert.equal(r.st, 200, JSON.stringify(r.d));
  return { token: r.d.token, id: r.d.usuario.id, nome };
}
const fichaBase = (nome) => ({ nome, raca: "Anão", classe: "Guerreiro", atributos: { for: 16, des: 12, con: 14, int: 8, sab: 12, car: 10 },
  ca: 16, pericias: ["Atletismo"], ataques: [{ nome: "Machado de batalha", bonus: 5, dano: "1d8+3" }] });
async function mesaEmJogo(jogadores) {
  const [dono, ...outros] = jogadores;
  const { d } = await post("/api/mesa/criar", { nome: dono.nome }, dono);
  for (const j of outros) await post(`/api/mesa/entrar/${d.codigo}`, { nome: j.nome }, j);
  for (const j of jogadores) {
    db.prepare("DELETE FROM criacoes WHERE uid = ?").run(j.id);
    assert.equal((await post("/api/salvar-ficha", { codigo: d.codigo, ficha: fichaBase(j.nome) }, j)).st, 200);
  }
  assert.equal((await post("/api/comecar-aventura", { codigo: d.codigo }, dono)).st, 200);
  return d.codigo;
}
const gob = (i) => ({ id: `ini_${i}`, nome: `Goblin ${i + 1}`, pv: 1, pvMax: 1, ca: 5, ataque: 0, dano: "1", des: 0, alcance: "corpo" });
function combateFixo(pjs) {
  const inimigos = [gob(0), gob(1)];
  return {
    rodada: 1, vez: 0, inicioVez: Date.now(), id: `luta_${Math.random().toString(36).slice(2, 8)}`,
    ordem: [...pjs.map((j) => ({ id: j.id, tipo: "pj", nome: j.nome, ini: 20 })), ...inimigos.map((i) => ({ id: i.id, tipo: "ini", nome: i.nome, ini: 5 }))],
    inimigos,
    mapa: { colunas: 10, linhas: 14, descricao: "Ponte velha", terreno: [], imagem: "" },
    posicoes: { [pjs[0].id]: { x: 3, y: 9 }, [pjs[1].id]: { x: 6, y: 9 }, ini_0: { x: 3, y: 6 }, ini_1: { x: 6, y: 6 } }, deslocamento: {},
  };
}
const espera = () => new Promise((ok) => setImmediate(ok));
const estado = async (codigo, j) => (await get(`/api/mesa/${codigo}`, j)).d;

/** Luta curta com mapa: cada um anda uma casa e derruba um goblin com 20 natural. */
async function lutar(codigo, mario, lucia) {
  db.prepare("UPDATE mesas SET combate = ?, rolagem = NULL WHERE codigo = ?").run(JSON.stringify(combateFixo([mario, lucia])), codigo);
  assert.equal((await post("/api/mover", { codigo, x: 3, y: 8 }, mario)).st, 200);
  assert.equal((await post("/api/acao-combate", { codigo, tipo: "ataque", nome: "Machado de batalha", alvo: "ini_0" }, mario)).st, 200);
  assert.equal((await post("/api/rolar", await comVideo(server, { codigo, valor: 20 }, mario), mario)).st, 200);
  await espera();
  if (JSON.parse(db.prepare("SELECT combate FROM mesas WHERE codigo = ?").get(codigo).combate).vez === 0) await post("/api/encerrar-turno", { codigo }, mario);
  assert.equal((await post("/api/mover", { codigo, x: 6, y: 7 }, lucia)).st, 200);
  await espera();
  assert.equal((await post("/api/acao-combate", { codigo, tipo: "ataque", nome: "Machado de batalha", alvo: "ini_1" }, lucia)).st, 200);
  assert.equal((await post("/api/rolar", await comVideo(server, { codigo, valor: 20 }, lucia), lucia)).st, 200);
  for (let i = 0; i < 5; i++) await espera();
  assert.equal(db.prepare("SELECT combate FROM mesas WHERE codigo = ?").get(codigo).combate, null, "o combate acabou");
}

let mario, lucia, montados = [];
before(async () => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  base = `http://127.0.0.1:${server.address().port}`;
  mario = await conta("Mário", "mario@video.br");
  lucia = await conta("Lúcia", "lucia@video.br");
  // sem ffmpeg nos testes: o montador falso grava um arquivo pequeno e guarda o que recebeu
  video.usarRenderizador(async (p) => { montados.push(p); fs.writeFileSync(p.saida, Buffer.from("video-falso")); return 21.5; });
});

// ── Regras puras ──

test("roteiro do replay: golpes do diário (personagem, inimigo, área), quedas, legendas e destaques", () => {
  assert.deepEqual(V.golpesDaLinha({ tipo: "roll", texto: "Goblin 2 ataca Ana: 20+4 = 24 vs CA 14 → crítico, acertou, 9 de dano — Ana cai" }),
    [{ de: "Goblin 2", alvo: "Ana", acertou: true, dano: 9, critico: true }]);
  assert.deepEqual(V.golpesDaLinha({ tipo: "roll", texto: "Goblin 1 ataca Ana: 3+4 = 7 vs CA 14 → errou" }),
    [{ de: "Goblin 1", alvo: "Ana", acertou: false, dano: 0, critico: false }]);
  assert.deepEqual(V.golpesDaLinha({ tipo: "roll", texto: "Lia · Bola de Fogo vs Goblin 1: 14+5 = 19 vs CA 13 (dado real)", res: "acertou, 12 de dano", ok: true }),
    [{ de: "Lia", alvo: "Goblin 1", acertou: true, dano: 12, critico: false }]);
  assert.deepEqual(V.golpesDaLinha({ tipo: "sys", texto: "Goblin 2 se esquiva em parte da área: 6 de dano, e cai." }),
    [{ de: "", alvo: "Goblin 2", acertou: true, dano: 6, critico: false, area: true }]);
  assert.deepEqual(V.golpesDaLinha({ tipo: "roll", texto: "Lia · Salvaguarda de Destreza: 12+2 = 14 vs CD 13" }), []);

  const dados = { pjs: [{ id: "u1", nome: "Lia" }], inimigos: [{ id: "g1", nome: "Goblin 1" }, { id: "g2", nome: "Goblin 2" }], idioma: "pt" };
  const q = (pos, pv, logAte) => ({ pos, pv, logAte });
  const quadros = [
    q({ u1: [1, 9], g1: [1, 3], g2: [4, 3] }, { u1: 10, g1: 7, g2: 7 }, 1),
    q({ u1: [1, 9], g1: [1, 3], g2: [4, 3] }, { u1: 10, g1: 7, g2: 7 }, 2),      // nada mudou: some do replay
    q({ u1: [1, 8], g1: [1, 3], g2: [4, 3] }, { u1: 10, g1: 0, g2: 1 }, 5),
    q({ u1: [1, 8], g1: [1, 3], g2: [4, 3] }, { u1: 10, g1: 0, g2: 1 }, 6),      // errou: só o diário andou
  ];
  const logs = [
    { id: 2, tipo: "sys", texto: "Lia encerra o turno." },
    { id: 3, tipo: "roll", texto: "Lia · Bola de Fogo vs Goblin 1: 20+5 = 25 vs CA 13", res: "acertou, 12 de dano", ok: true },
    { id: 4, tipo: "sys", texto: "Goblin 2 também é atingido pela área: 6 de dano." },
    { id: 6, tipo: "roll", texto: "Goblin 2 ataca Lia: 2+4 = 6 vs CA 14 → errou", ok: true },
  ];
  const p = V.planejar(dados, quadros, logs);
  assert.equal(p.passos.length, 2);
  assert.equal(p.passos[0].legenda, "Crítico! Lia acerta Goblin 1: 12 de dano (+1) — Goblin 1 cai!");
  assert.deepEqual(p.passos[0].golpes.map((g) => [g.id, g.dano]), [["g1", 12], ["g2", 6]]);
  // quem ataca (a área é de quem lançou) e o instante do impacto: os golpes da mesma área batem juntos
  assert.deepEqual(p.passos[0].golpes.map((g) => [g.de, g.area]), [["u1", false], ["u1", true]]);
  assert.equal(p.passos[0].golpes[0].t, p.passos[0].golpes[1].t);
  assert.ok(p.passos[0].golpes[0].t > p.passos[0].mov && p.passos[0].golpes[0].t < p.passos[0].dur, JSON.stringify(p.passos[0]));
  assert.deepEqual(p.passos[0].pvDepois, { u1: 10, g1: 0, g2: 1 });
  assert.deepEqual(p.passos[0].caem, ["g1"]);
  assert.equal(p.passos[1].legenda, "Goblin 2 erra Lia");
  assert.ok(p.destaques.includes("Lia acerta em cheio (crítico) Goblin 1 com 12 de dano") && p.destaques.includes("Goblin 1 cai"), p.destaques.join(" | "));
  assert.equal(V.planejar({ ...dados, idioma: "en" }, quadros, logs).passos[1].legenda, "Goblin 2 misses Lia");

  // dois golpes no mesmo passo: a legenda conta o que derrubou, não o primeiro
  const dois = V.planejar(dados, [q({ u1: [1, 9], g1: [1, 3], g2: [1, 8] }, { u1: 5, g1: 7, g2: 7 }, 1), q({ u1: [1, 9], g1: [1, 3], g2: [1, 8] }, { u1: 0, g1: 2, g2: 7 }, 3)], [
    { id: 2, tipo: "roll", texto: "Lia · Arco vs Goblin 1: 12+5 = 17 vs CA 13", res: "acertou, 5 de dano", ok: true },
    { id: 3, tipo: "roll", texto: "Goblin 2 ataca Lia: 15+4 = 19 vs CA 14 → acertou, 5 de dano — Lia cai" },
  ]);
  assert.equal(dois.passos[0].legenda, "Goblin 2 acerta Lia: 5 de dano — Lia cai!");

  // luta longa: tudo mais rápido e os passos só de andar se juntam, para o replay caber em ~45 s
  const muitos = Array.from({ length: 200 }, (_, i) => q({ u1: [i % 10, 9], g1: [1, 3] }, { u1: 10, g1: 7 }, i));
  const longo = V.planejar(dados, muitos, []);
  const total = longo.passos.reduce((s, x) => s + x.dur, 0);
  assert.ok(total <= 46, `${longo.passos.length} passos, ${total} s`);
  assert.ok(longo.passos.length >= 20, `${longo.passos.length} passos`);
  // e com golpes em todo passo, cada golpe ainda tem tempo de ser visto
  const golpeado = Array.from({ length: 60 }, (_, i) => q({ u1: [1, 9], g1: [1, 8] }, { u1: 10, g1: 7 }, i + 1));
  const logsGolpes = Array.from({ length: 60 }, (_, i) => ({ id: i + 1, tipo: "roll", texto: "Goblin 1 ataca Lia: 3+4 = 7 vs CA 14 → errou" }));
  const brigado = V.planejar(dados, golpeado, logsGolpes);
  assert.equal(brigado.passos.length, 59);
  assert.ok(brigado.passos.every((x) => x.dur >= 0.5), String(brigado.passos[0].dur));
});

test("o vídeo mostra só a parte do mapa onde a luta aconteceu (com folga), com casas maiores", () => {
  const mapa = { colunas: 16, linhas: 22 };
  const passos = [{ de: { a: [8, 12], b: [10, 9] }, para: { a: [8, 13], b: [9, 12] } }];
  const caixa = V.caixaDaLuta(mapa, passos);
  assert.deepEqual(caixa, [6, 7, 12, 15], "7 colunas e 9 linhas no mínimo, em volta das peças");
  const g = V.geometria(mapa, caixa), inteiro = V.geometria(mapa);
  assert.ok(g.lado > inteiro.lado * 1.8, `${g.lado} × ${inteiro.lado}`);
  assert.ok(g.w <= 680 && g.oy + g.h <= 1280 - 180);
  assert.deepEqual(V.caixaDaLuta(mapa, []), [0, 0, 15, 21], "sem peças: o mapa todo");
  assert.deepEqual(V.caixaDaLuta({ colunas: 5, linhas: 6 }, [{ de: { a: [0, 0] }, para: { a: [4, 5] } }]), [0, 0, 4, 5], "nunca passa da borda");
});

test("quebra de legenda", () => {
  assert.equal(V.quebrar("Ana acerta em cheio o primeiro goblin da ponte velha", 20), "Ana acerta em cheio\no primeiro goblin da\nponte velha");
});

// ── Servidor ──

test("fim da luta (leva 25): ninguém recebe pergunta; o dono gera em Ajustes; os outros só veem os prontos", async () => {
  const codigo = await mesaEmJogo([mario, lucia]);
  await lutar(codigo, mario, lucia);
  const doDono = await estado(codigo, mario);
  assert.equal(doDono.ofertaVideo, null, "sem cartão no fim da luta");
  assert.equal(doDono.videos.length, 1, "o combate fica em Ajustes → Vídeos");
  const v = doDono.videos[0];
  assert.equal(v.estado, "recusado", "à espera: o app mostra Gerar");
  assert.equal(v.vitoria, true);
  assert.deepEqual([v.creditos, v.creditosAnimado, v.cobranca, v.filme], [0, 0, false, true], "não custa nada, e o app novo grava em 3D");
  const daLucia = await estado(codigo, lucia);
  assert.equal(daLucia.ofertaVideo, null);
  assert.equal(daLucia.videos.length, 0, "os outros só veem os vídeos prontos (ou sendo gerados)");

  assert.equal((await post(`/api/mesa/${codigo}/video-combate/${v.id}/gerar`, {}, lucia)).st, 403, "só o dono gera");
  assert.equal((await post(`/api/mesa/${codigo}/video-combate/naoexiste/gerar`, {}, mario)).st, 404);
  // uma oferta que ficou de antes da leva 25 aparece como à espera, sem cartão
  db.prepare("UPDATE videos_combate SET estado = 'oferta' WHERE id = ?").run(v.id);
  const antiga = await estado(codigo, mario);
  assert.equal(antiga.ofertaVideo, null);
  assert.equal(antiga.videos[0].estado, "recusado");
  assert.equal((await estado(codigo, mario)).fase, "jogo");
});

test("gerar visto de cima: segundo plano, sem IA nem créditos, replay com peças; o arquivo baixa pelo endereço com chave", async () => {
  montados = [];
  const codigo = await mesaEmJogo([mario, lucia]);
  await lutar(codigo, mario, lucia);
  const { id } = (await estado(codigo, mario)).videos[0];
  const imagensAntes = falso.registro.pedidosImagem.length, usosAntes = db.prepare("SELECT COUNT(*) AS n FROM uso_ia_mesa").get().n;
  const r = await post(`/api/mesa/${codigo}/video-combate/${id}/gerar`, {}, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.ok(["gerando", "pronto"].includes((await estado(codigo, mario)).videos[0].estado), "em segundo plano (com a IA falsa, às vezes já acabou)");
  assert.equal((await post(`/api/mesa/${codigo}/video-combate/${id}/gerar`, {}, mario)).st, 409, "não gera duas vezes");
  await video.esperar();

  assert.equal(falso.registro.pedidosImagem.length, imagensAntes, "nenhuma ilustração");
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM uso_ia_mesa").get().n, usosAntes, "e nenhum uso da IA");
  assert.equal(montados.length, 1);
  const p = montados[0];
  assert.deepEqual(p.pecas.map((x) => [x.nome, x.pj]).sort(), [["Goblin 1", false], ["Goblin 2", false], ["Lúcia", true], ["Mário", true]]);
  assert.ok(p.roteiro.passos.length >= V.MIN_PASSOS, JSON.stringify(p.roteiro.passos.map((x) => x.legenda)));
  assert.ok(p.roteiro.passos.some((x) => /Mário acerta Goblin 1/.test(x.legenda)), JSON.stringify(p.roteiro.passos.map((x) => x.legenda)));
  assert.equal(p.fim, "VITÓRIA!");
  assert.ok(p.titulo);

  const pronto = (await estado(codigo, lucia)).videos[0];
  assert.equal(pronto.estado, "pronto");
  assert.equal(pronto.duracao, 21.5);
  assert.match(pronto.url, /\/videos\/[0-9a-f-]{36}-[0-9a-f]{24}\.mp4$/);
  const caminho = new URL(pronto.baixar).pathname + new URL(pronto.baixar).search;
  const arq = await get(caminho);
  assert.equal(arq.st, 200);
  assert.equal(arq.d, "video-falso");
  assert.equal(arq.tipo, "video/mp4");
  assert.match(arq.anexo || "", /attachment; filename="?mesa-viva-combate-\d{4}-\d{2}-\d{2}\.mp4/);
  assert.equal((await get(caminho.replace(/-[0-9a-f]{24}\.mp4/, "-000000000000000000000000.mp4"))).st, 404, "sem a chave certa, nada");
  assert.ok(db.prepare("SELECT texto FROM log WHERE codigo = ? ORDER BY id DESC LIMIT 5").all(codigo).some((l) => /O vídeo do combate ".+" está pronto/.test(l.texto)));
});

/** Um envio como o do celular: o cabeçalho, os sons e um começo de H.264. */
function envioFalso({ formato = "h264", quadros = 900, sons = [[0, "combate_entrada", 0.8], [4.2, "acerto_corte_1", 1.2]], video = Buffer.concat([Buffer.from([0, 0, 0, 1, 0x67]), Buffer.alloc(4000, 9)]) } = {}) {
  const texto = Buffer.from(JSON.stringify({ v: 1, formato, quadros, sons })), n = Buffer.alloc(4);
  n.writeUInt32LE(texto.length);
  return Buffer.concat([Buffer.from("MV3D"), n, texto, video]);
}
const enviar = async (caminho, corpo) => { const r = await fetch(base + caminho, { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: corpo }); return { st: r.status, d: await r.json().catch(() => ({})) }; };

test("gravar em 3D: o dono recebe o roteiro com terreno, corpos e armas da luta; o envio vale uma vez e vira o vídeo da mesa", async () => {
  const recebidos = [];
  video.usarFinalizador(async (p) => { recebidos.push(p); fs.writeFileSync(p.saida, Buffer.from("filme-falso")); return p.filme.quadros / 30; });
  const codigo = await mesaEmJogo([mario, lucia]);
  await lutar(codigo, mario, lucia);
  const { id } = (await estado(codigo, mario)).videos[0], rota = `/api/mesa/${codigo}/video-combate/${id}/gravar`;
  assert.equal((await post(rota, {}, lucia)).st, 403, "só o dono grava");
  const r = await post(rota, {}, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  const R3 = r.d.roteiro;
  assert.equal(R3.aproximado, false, "a luta guardou o cenário");
  assert.deepEqual([R3.titulo, R3.vitoria, R3.fim, R3.golpes], ["Ponte velha", true, "VITÓRIA!", 2]);
  assert.ok(R3.mapa.lugar && R3.clima);
  const heroi = R3.gente.find((g) => g.id === mario.id), goblin = R3.gente.find((g) => g.id === "ini_0");
  assert.equal(heroi.figura.raca, "anao"); assert.equal(heroi.figura.classe, "guerreiro"); assert.equal(goblin.figura.raca, "goblin"); assert.equal(goblin.pvMax, 1);
  const eventos = R3.passos.flatMap((p) => p.eventos);
  assert.deepEqual(eventos.map((e) => [e.de, e.para, e.critico, e.derruba]), [[mario.id, "ini_0", true, ["ini_0"]], [lucia.id, "ini_1", true, ["ini_1"]]], "cada queda no golpe que a causou");
  assert.deepEqual(eventos.map((e) => e.destaque), ["critico", "final"]);
  assert.ok(eventos.every((e) => e.golpe?.forma), "a forma do golpe, para a animação e o som");
  assert.equal((await estado(codigo, mario)).videos[0].estado, "recusado", "pedir não muda nada: a pessoa pode desistir");

  // um pedido novo vale no lugar do anterior
  const envio = (await post(rota, {}, mario)).d.envio;
  assert.match(envio, /^\/api\/video-combate\/filme\/[0-9a-f]{48}$/);
  assert.equal((await enviar(r.d.envio, envioFalso())).st, 404, "a chave de antes caiu");
  assert.equal((await enviar(`/api/video-combate/filme/${"0".repeat(48)}`, envioFalso())).st, 404, "sem chave, nada");
  assert.equal((await enviar(envio, Buffer.alloc(5000, 1))).st, 400, "lixo não entra");
  assert.equal((await enviar(envio, envioFalso({ quadros: 999999 }))).st, 400);
  // a gravação que para no celular deixa o motivo no registro do servidor, uma linha por chave, e a chave continua valendo
  const linhas = [], deAntes = console.error; console.error = (...x) => linhas.push(x.join(" "));
  try {
    assert.equal((await post(`${envio}/falha`, { motivo: "codec", quanto: 58, quadros: 1021, mb: 25, passos: 80, onde: "passo 40", detalhe: "caiu\n[video] <falso>" })).st, 200);
    assert.equal((await post(`${envio}/falha`, { motivo: "codec" })).st, 404, "uma vez só");
    assert.equal((await post(`/api/video-combate/filme/${"0".repeat(48)}/falha`, { motivo: "codec" })).st, 404);
  } finally { console.error = deAntes; }
  const anotado = linhas.filter((l) => /a gravação parou/.test(l));
  assert.equal(anotado.length, 1); assert.match(anotado[0], /\(codec\) em 58%, passo 40 de 80, 1021 quadros, 25 MB/); assert.doesNotMatch(anotado[0], /\n|</);
  assert.equal((await estado(codigo, mario)).videos[0].estado, "recusado");
  assert.equal((await enviar(envio, envioFalso())).st, 200, "e a chave ainda serve para o vídeo certo");
  assert.notEqual((await enviar(envio, envioFalso())).st, 200, "uma vez só");
  await video.esperar();
  assert.equal(recebidos.length, 1);
  assert.deepEqual(recebidos[0].filme.sons.map((s) => s.nome), ["combate_entrada", "acerto_corte_1"]);
  assert.match(recebidos[0].musica, /combate_\w+\.ogg$/);
  const pronto = (await estado(codigo, lucia)).videos[0];
  assert.deepEqual([pronto.estado, pronto.tipo, pronto.titulo, pronto.duracao], ["pronto", "3d", "Ponte velha", 30], "todos da mesa veem");
  assert.equal((await get(new URL(pronto.url).pathname)).d, "filme-falso");
  assert.equal((await post(rota, {}, mario)).st, 409, "já está pronto");
});

test("o vídeo grande chega em partes: a que caiu repete, faltando uma não monta, e as partes somem do disco", async () => {
  const recebidos = [];
  video.usarFinalizador(async (p) => { recebidos.push(p.filme); fs.writeFileSync(p.saida, Buffer.from("filme-falso")); return p.filme.quadros / 30; });
  const pastas = () => fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith("mesa-viva-envio-")).length, deAntes = pastas();
  const codigo = await mesaEmJogo([mario, lucia]);
  await lutar(codigo, mario, lucia);
  const { id } = (await estado(codigo, mario)).videos[0], rota = `/api/mesa/${codigo}/video-combate/${id}/gravar`;
  const MB = 1024 * 1024, imagens = Buffer.alloc(30 * MB, 7); imagens.set([0, 0, 0, 1, 0x67]); imagens[20 * MB] = 99;
  const tudo = envioFalso({ video: imagens }), P = 7 * MB, partes = Array.from({ length: Math.ceil(tudo.length / P) }, (_, k) => tudo.subarray(k * P, (k + 1) * P));
  assert.ok(tudo.length > 26 * MB);
  const envio = (await post(rota, {}, mario)).d.envio, fim = (n = partes.length, bytes = tudo.length) => post(`${envio}/fim`, { partes: n, bytes });
  assert.equal((await fim()).st, 400, "nada chegou ainda");
  assert.equal((await enviar(`${envio}/parte/0`, Buffer.alloc(100))).st, 200, "a primeira caiu no meio");
  for (const [k, b] of partes.entries()) if (k !== 2) assert.equal((await enviar(`${envio}/parte/${k}`, b)).st, 200);
  assert.equal((await fim()).st, 400, "falta a parte 2");
  assert.equal((await enviar(`${envio}/parte/2`, partes[2])).st, 200);
  assert.equal((await fim(partes.length, 5)).st, 400, "o tamanho tem de bater");
  for (const k of ["99", "-1", "..%2Fx"]) assert.notEqual((await enviar(`${envio}/parte/${k}`, Buffer.alloc(10))).st, 200, k);
  assert.equal((await enviar(`/api/video-combate/filme/${"0".repeat(48)}/parte/0`, Buffer.alloc(10))).st, 404, "sem chave, nada");
  const cheia = Buffer.alloc(20 * MB);
  assert.equal((await enviar(`${envio}/parte/7`, cheia)).st, 200); assert.equal((await enviar(`${envio}/parte/8`, cheia)).st, 413, "o total tem limite");
  assert.equal((await fim()).st, 200);
  assert.equal((await fim()).st, 409, "uma vez só");
  await video.esperar();
  assert.equal(recebidos.length, 1); assert.ok(recebidos[0].video.equals(imagens), "as partes na ordem certa");
  assert.equal((await estado(codigo, mario)).videos[0].estado, "pronto");
  assert.equal(pastas(), deAntes, "nada fica no disco");
});

test("luta de antes (sem cenário guardado) também grava; se a montagem falha, dá para tentar de novo", async () => {
  video.usarFinalizador(async () => { throw new Error("não abre"); });
  const codigo = await mesaEmJogo([mario, lucia]);
  await lutar(codigo, mario, lucia);
  const { id } = (await estado(codigo, mario)).videos[0], rota = `/api/mesa/${codigo}/video-combate/${id}/gravar`;
  const l = JSON.parse(db.prepare("SELECT dados FROM videos_combate WHERE id = ?").get(id).dados);
  delete l.cena3d;
  db.prepare("UPDATE videos_combate SET dados = ? WHERE id = ?").run(JSON.stringify(l), id);
  db.prepare("UPDATE video_quadros SET cena = NULL WHERE codigo = ?").run(codigo);
  const r = await post(rota, {}, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.equal(r.d.roteiro.aproximado, true);
  assert.equal(r.d.roteiro.gente.find((g) => g.id === mario.id).figura.raca, "anao", "o corpo sai da ficha");
  assert.equal(r.d.roteiro.gente.find((g) => g.id === "ini_0").figura.raca, "goblin");
  assert.ok(r.d.roteiro.mapa.lugar);
  assert.equal((await enviar(r.d.envio, envioFalso())).st, 200);
  await video.esperar();
  assert.equal((await estado(codigo, mario)).videos[0].estado, "erro");
  assert.equal((await post(rota, {}, mario)).st, 200);
});

test("combate curto demais ou sem mapa não guarda vídeo", async () => {
  const codigo = await mesaEmJogo([mario, lucia]);
  const c = combateFixo([mario, lucia]);
  c.inimigos = [gob(0)];
  c.ordem = c.ordem.filter((o) => o.id !== "ini_1");
  delete c.posicoes.ini_1;
  db.prepare("UPDATE mesas SET combate = ? WHERE codigo = ?").run(JSON.stringify(c), codigo);
  assert.equal((await post("/api/acao-combate", { codigo, tipo: "ataque", nome: "Machado de batalha", alvo: "ini_0" }, mario)).st, 200);
  assert.equal((await post("/api/rolar", await comVideo(server, { codigo, valor: 20 }, mario), mario)).st, 200);
  for (let i = 0; i < 5; i++) await espera();
  assert.equal(db.prepare("SELECT combate FROM mesas WHERE codigo = ?").get(codigo).combate, null);
  assert.equal((await estado(codigo, mario)).videos.length, 0, "um golpe só: sem vídeo");
});
