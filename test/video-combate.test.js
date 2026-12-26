/**
 * Vídeo do combate (leva 24): o roteiro do replay a partir dos quadros e do diário, o custo em créditos e, com o
 * servidor de verdade, a pergunta ao dono no fim da luta (só ele vê e decide), recusar, gerar (sem ffmpeg: montador
 * falso) e baixar o arquivo pelo endereço com chave. Banco temporário, Mestre falso.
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
process.env.VIDEO_CLIPE_ESPERA_MS = "10";      // a API de vídeo falsa responde na hora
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

test("custo: 4 ilustrações e o texto, em créditos arredondados para cima; quebra de legenda", () => {
  assert.equal(V.custoEmCreditos(0.04, 0.15), 1.1);
  assert.equal(V.custoEmCreditos(0.04, 0.5), 0.4);
  assert.equal(V.custoEmCreditos(0, 10), 0.1, "nunca zero");
  // animado: + 4 clipes de US$ 0,19 → (0,16 + 0,002 + 0,76) / 0,15 = 6,15 → 6,2
  assert.equal(V.custoEmCreditos(0.04, 0.15, true), 6.2);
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
  assert.equal(v.creditos, V.custoEmCreditos(0.04, 0.15));
  assert.equal(v.creditosAnimado, V.custoEmCreditos(0.04, 0.15, true), "o animado aparece com o seu custo");
  assert.equal(v.tipo, "simples");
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

test("gerar: segundo plano, roteiro, ilustrações no tema, replay com peças; o arquivo baixa pelo endereço com chave", async () => {
  montados = [];
  const codigo = await mesaEmJogo([mario, lucia]);
  await lutar(codigo, mario, lucia);
  const { id } = (await estado(codigo, mario)).videos[0];
  const imagensAntes = falso.registro.pedidosImagem.length;
  const r = await post(`/api/mesa/${codigo}/video-combate/${id}/gerar`, {}, mario);
  assert.equal(r.st, 200, JSON.stringify(r.d));
  assert.ok(["gerando", "pronto"].includes((await estado(codigo, mario)).videos[0].estado), "em segundo plano (com a IA falsa, às vezes já acabou)");
  assert.equal((await post(`/api/mesa/${codigo}/video-combate/${id}/gerar`, {}, mario)).st, 409, "não gera duas vezes");
  await video.esperar();

  const pedidos = falso.registro.pedidosImagem.slice(imagensAntes);
  assert.equal(pedidos.length, V.N_CENAS, "4 ilustrações");
  assert.ok(pedidos.every((p) => p.aspect_ratio === "9:16"), "em pé, para celular");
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

test("vídeo animado: cada ilustração vira um clipe com som no Grok; clipe que falha fica parado; o custo é medido", async () => {
  montados = [];
  falso.registro.imagemDentro = true;
  falso.registro.pedidosVideo = [];
  falso.registro.videoFalha = [2];
  try {
    const codigo = await mesaEmJogo([mario, lucia]);
    await lutar(codigo, mario, lucia);
    const { id } = (await estado(codigo, mario)).videos[0];
    const r = await post(`/api/mesa/${codigo}/video-combate/${id}/gerar`, { tipo: "animado" }, mario);
    assert.equal(r.st, 200, JSON.stringify(r.d));
    await video.esperar();

    const pedidos = falso.registro.pedidosVideo;
    assert.equal(pedidos.length, V.N_CENAS, "um clipe por ilustração");
    for (const p of pedidos) {
      assert.equal(p.model, "x-ai/grok-imagine-video-1.5-lite");
      assert.deepEqual([p.duration, p.resolution, p.aspect_ratio, p.generate_audio], [V.DUR_CLIPE, "720p", "9:16", true]);
      assert.equal(p.frame_images[0].frame_type, "first_frame");
      assert.match(p.frame_images[0].image_url.url, /^data:image\/(?:jpeg|png);base64,/, "a ilustração vai junto, como primeiro quadro (em JPEG, se o ffmpeg converter)");
      assert.match(p.prompt, /no music, no speech/, "som da cena, sem música (a do combate toca por baixo)");
    }
    assert.equal(montados.length, 1);
    const cenas = montados[0].cenas;
    assert.equal(cenas.length, V.N_CENAS);
    assert.equal(cenas.filter((c) => c.clip).length, V.N_CENAS - 1, "o clipe recusado volta a ser a ilustração parada");
    assert.ok(cenas.every((c) => c.img), "todas as cenas têm a ilustração");

    const v = (await estado(codigo, lucia)).videos[0];
    assert.equal(v.estado, "pronto");
    assert.equal(v.tipo, "animado");
    const usos = db.prepare("SELECT modelo, custo, estimado FROM uso_ia_mesa WHERE codigo = ? AND tipo = 'video'").all(codigo);
    assert.equal(usos.length, V.N_CENAS - 1, "cada clipe pronto entra na conta (o recusado não informou custo)");
    assert.ok(usos.every((u) => u.custo === 0.19 && u.estimado === 0 && u.modelo === "x-ai/grok-imagine-video-1.5-lite"), JSON.stringify(usos));
  } finally {
    falso.registro.imagemDentro = false;
    falso.registro.videoFalha = [];
  }
});

test("as ilustrações levam a aparência dos heróis (retrato) e de cada tipo de inimigo (ícone); modelo que recusa: sem elas", async () => {
  const codigo = await mesaEmJogo([mario, lucia]);
  await lutar(codigo, mario, lucia);
  const { id } = (await estado(codigo, mario)).videos[0];
  // o retrato do Mário e o ícone dos goblins (a Lúcia fica sem retrato)
  const linha = db.prepare("SELECT dados FROM videos_combate WHERE id = ?").get(id);
  const dados = JSON.parse(linha.dados);
  dados.pjs.find((p) => p.id === mario.id).imagem = "https://imagens.exemplo/retrato/mario.png";
  for (const i of dados.inimigos) i.icone = "https://imagens.exemplo/retrato/goblin.png";
  db.prepare("UPDATE videos_combate SET dados = ? WHERE id = ?").run(JSON.stringify(dados), id);

  const antes = falso.registro.pedidosImagem.length;
  assert.equal((await post(`/api/mesa/${codigo}/video-combate/${id}/gerar`, {}, mario)).st, 200);
  await video.esperar();
  const pedidos = falso.registro.pedidosImagem.slice(antes);
  assert.equal(pedidos.length, V.N_CENAS);
  for (const p of pedidos) {
    const refs = p.input_references || [];
    assert.ok(refs.length >= 1 && refs.length <= 3, "uma folha com todos (ou, sem ffmpeg, até 3 soltas)");
    assert.ok(refs.every((r) => r.type === "image_url" && /^data:image\/(?:jpeg|png);base64,/.test(r.image_url.url)));
    assert.match(p.prompt, /Mário, Anão Guerreiro/, "quem é quem na referência");
    assert.match(p.prompt, /Goblin(?! \d)/, "um retrato por tipo de inimigo");
    assert.doesNotMatch(p.prompt, /Lúcia/, "sem retrato, fica de fora da referência");
    assert.match(p.prompt, /not for the art style/, "a referência é só a aparência");
    assert.equal(p.aspect_ratio, "9:16");
  }
  const ilustradas = montados.at(-1).pecas;
  assert.ok(ilustradas.find((x) => x.nome === "Mário").img, "o retrato também vira a peça do mapa");

  // um modelo que não aceita referências: a ilustração sai pelo texto, como antes
  const codigo2 = await mesaEmJogo([mario, lucia]);
  await lutar(codigo2, mario, lucia);
  const oferta2 = (await estado(codigo2, mario)).videos[0];
  const d2 = JSON.parse(db.prepare("SELECT dados FROM videos_combate WHERE id = ?").get(oferta2.id).dados);
  for (const i of d2.inimigos) i.icone = "https://imagens.exemplo/retrato/goblin.png";
  db.prepare("UPDATE videos_combate SET dados = ? WHERE id = ?").run(JSON.stringify(d2), oferta2.id);
  falso.registro.recusarReferencias = true;
  try {
    const antes2 = falso.registro.pedidosImagem.length;
    assert.equal((await post(`/api/mesa/${codigo2}/video-combate/${oferta2.id}/gerar`, {}, mario)).st, 200);
    await video.esperar();
    const p2 = falso.registro.pedidosImagem.slice(antes2);
    assert.equal(p2.filter((p) => p.input_references).length, V.N_CENAS, "cada ilustração tenta com a referência");
    const sem = p2.filter((p) => !p.input_references);
    assert.equal(sem.length, V.N_CENAS, "e, recusada, tenta de novo sem ela");
    assert.ok(sem.every((p) => !/Reference/.test(p.prompt)), "sem falar da referência que não foi");
    assert.equal((await estado(codigo2, mario)).videos[0].estado, "pronto");
  } finally { falso.registro.recusarReferencias = false; }
});

test("vídeo animado desligado (VIDEO_ANIMADO=0): só o simples", async () => {
  process.env.VIDEO_ANIMADO = "0";
  try {
    const codigo = await mesaEmJogo([mario, lucia]);
    await lutar(codigo, mario, lucia);
    const { id, creditosAnimado } = (await estado(codigo, mario)).videos[0];
    assert.equal(creditosAnimado, 0, "o app não mostra a opção");
    assert.equal((await post(`/api/mesa/${codigo}/video-combate/${id}/gerar`, { tipo: "animado" }, mario)).st, 503);
    assert.equal((await estado(codigo, mario)).videos[0].estado, "recusado", "nada mudou");
  } finally { delete process.env.VIDEO_ANIMADO; }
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
