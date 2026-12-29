/**
 * Mapa 3D da TV: o corpo de cada um, o lugar e a hora (figura3d.js), o que vai no estado e a página.
 */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const F = require("../figura3d");
const C = require("../catalogo");
const R = require("../regras");
const P = require("../projecao");

const raiz = path.join(__dirname, "..");
const heroi = (x, armas) => F.figuraDoHeroi({ classe: "Guerreiro", raca: "Humano", ...x }, armas);
const arma = (nome) => ({ arma: { nome } });

test("todas as armas do catálogo têm desenho", () => {
  const nomes = (Array.isArray(C.ARMAS) ? C.ARMAS : Object.values(C.ARMAS)).map((a) => a.nome);
  assert.ok(nomes.length > 20);
  assert.deepEqual(nomes.filter((n) => !F.ARMA[n]), []);
});

test("herói: raça, classe, sexo e as armas dos dois conjuntos", () => {
  assert.deepEqual(heroi({ raca: "Anão", classe: "Clérigo", sexo: "Feminino" }, { corpo: [arma("Maça")], distancia: [arma("Besta leve")] }),
    { raca: "anao", sexo: "F", classe: "clerigo", corpo: "maca", distancia: "besta", nomes: { corpo: "Maça", distancia: "Besta leve" } });
  assert.equal(heroi({}, { corpo: [arma("Adaga"), arma("Adaga")] }).corpo, "adagas");
  assert.equal(heroi({}, { corpo: [arma("Espada curta"), arma("Adaga")] }).corpo, "espadas");
  assert.equal(heroi({}, { distancia: [arma("Arco longo")] }).prefere, "distancia");
  assert.equal(heroi({ classe: "Mago" }, {}).corpo, "cajado");
  assert.equal(heroi({ equipados: { maos: "Escudo", cabeca: "Elmo de ferro" } }).escudo, true);
  assert.equal(heroi({ raca: "Raça nova" }).raca, "humano", "raça desconhecida não quebra");
});

test("aparência: só palavras reconhecidas do conceito, nunca o texto", () => {
  assert.deepEqual(F.aparencia("Uma ruiva de cabelo longo, filha do ferreiro"), { corCabelo: "#b8401f", cabelo: "longo" });
  assert.deepEqual(F.aparencia("Careca e barbudo, de pele negra"), { cabelo: "careca", barba: "longa", pele: 3 });
  assert.deepEqual(F.aparencia("Guarda um segredo terrível"), {});
  assert.deepEqual(F.aparencia(null), {});
  assert.ok(!JSON.stringify(heroi({ conceito: "Segredo: matou o rei. Loira." })).includes("Segredo"));
});

test("inimigos: corpo pelo nome; criatura sem modelo vira retrato", () => {
  const raca = (nome) => F.figuraDoInimigo({ nome }).raca;
  assert.equal(raca("Goblin 2"), "goblin");
  assert.equal(raca("Ogro"), "troll");
  assert.equal(raca("Drow assassina"), "elfo");
  assert.equal(raca("Guarda da cidade"), "humano");
  for (const n of ["Urso pardo", "Harpia", "Coisa sem nome", ""]) { assert.equal(raca(n), null, n); assert.equal(F.figuraDoInimigo({ nome: n }).criatura, undefined, n); }
  assert.equal(F.figuraDoInimigo({ nome: "Zumbi" }).zumbi, true);
  assert.ok(F.figuraDoInimigo({ nome: "Dragão vermelho" }).escala > 1);
  assert.equal(F.figuraDoInimigo({ nome: "Arqueiro", alcance: "distancia" }).prefere, "distancia");
});

test("criaturas: cada bicho com o seu modelo, e gente continua gente", () => {
  const de = (nome, x) => F.figuraDoInimigo({ nome, ...x }), quem = (n) => de(n).criatura || de(n).raca;
  const casos = { "Lobo atroz": "lobo", "Dire Wolf": "lobo", Lobisomem: "lobo", "Cão infectado": "cao", Coiote: "raposa", "Aranha gigante": "aranha", "Dragão vermelho": "dragao", "Drone de vigilância": "drone", "Robô de combate": "combate", "Autômato": "mech", "Árvore viva": "arvore", Cascavel: "cobra", "Enxame de morcegos": "morcego", "Gigante de pedra": "golem", "Giant rat": "rato", "Tubarão": "tubarao", "Barata gigante": "inseto", Slime: "gosma",
    "Cavaleiro esqueleto": "esqueleto", Lich: "esqueleto", Minotauro: "minotauro", Oni: "oni", Fantasma: "humano", "Assassino das sombras": "humano", "Caçador de dragões": "humano", "Rei dos ratos": "humano", "Cultista da serpente": "humano" };
  for (const n in casos) assert.equal(quem(n), casos[n], n);
  assert.equal(de("Fantasma").efeito, "fantasma"); assert.equal(de("Espectro").efeito, "sombra"); assert.equal(de("Armadura encantada").oco, true);
  assert.equal(de("Caçador de dragões").efeito, undefined);
  assert.equal(de("Lobo").raca, null, "uma página antiga em cache cai no retrato");
  assert.equal(de("Esqueleto", { alcance: "distancia" }).prefere, "distancia");
  // dos inimigos comuns de todos os temas, só a harpia ainda usa o retrato
  const sem = [...new Set(Object.values(require("../icones-biblioteca").INIMIGOS_COMUNS).flat())].filter((n) => !quem(n));
  assert.deepEqual(sem, ["harpia"]);
});

test("criaturas: todo modelo citado existe, é leve e tem medida", () => {
  const pasta = path.join(raiz, "public/mapa3d/criaturas"), ler = (f) => fs.readFileSync(path.join(raiz, f), "utf8");
  const arquivos = fs.readdirSync(pasta).filter((f) => f.endsWith(".glb")).map((f) => f.slice(0, -4)).sort();
  const citados = new Set([...ler("figura3d.js").matchAll(/criatura: "(\w+)"/g)].map((m) => m[1])), tela = ler("mapa3d/fontes/criaturas.js"), medidas = ler("mapa3d/fontes/medidas.js");
  for (const n of citados) assert.ok(arquivos.includes(n), n);
  for (const n of arquivos) {
    const b = fs.readFileSync(path.join(pasta, n + ".glb")); assert.equal(b.toString("latin1", 0, 4), "glTF", n); assert.ok(b.length < 700e3, n + " pesado");
    assert.match(tela, new RegExp(`\\b${n}: \\{[^}]*alt:`), n); assert.match(medidas, new RegExp(`\\b${n}:\\[`), n);
  }
  assert.ok(JSON.parse(ler("public/mapa3d/modelos/pecas.json")).pecas.M_ossos, "malha do esqueleto");
});

test("lugar e hora do mapa", () => {
  const c = (descricao, periodo, clima) => { const r = F.cenario3d({ descricao }, "", periodo, clima); return `${r.lugar}/${r.clima}`; };
  assert.equal(c("Clareira na floresta", "tarde", ""), "floresta/dia");
  assert.equal(c("Clareira na floresta", "madrugada", ""), "floresta/noite");
  assert.equal(c("Clareira na floresta", "noite", "Chuva forte"), "floresta/chuvanoite");
  assert.equal(c("Cripta antiga", "manha", ""), "masmorra/escuro");
  assert.equal(c("Salão da taverna", "noite", ""), "taverna/penumbra");
  assert.equal(c("Rua estreita da vila", "tarde", ""), "cidade/dia");
  assert.ok(F.cenario3d(null, "", "", "").lugar);
});

test("estado da projeção: a figura vai junto e nada privado escapa", () => {
  const f = P.fichaPublica(R.normalizarFicha({ nome: "Ana", raca: "Elfo", classe: "Mago", conceito: "Ruiva que esconde uma dívida" }, "u1"), true);
  assert.equal(f.figura.raca, "elfo");
  assert.ok(!JSON.stringify(f).includes("dívida"));
  const c = P.combatePublico({ id: "c", ordem: [], inimigos: [{ id: "i1", nome: "Lobo", pv: 5, pvMax: 5 }], mapa: { colunas: 8, linhas: 8 } });
  assert.deepEqual(c.inimigos[0].figura, { raca: null, criatura: "lobo" });
});

test("a página tem os dois botões, a vista de cima é o padrão e o 3D só carrega quando ligam", () => {
  const html = fs.readFileSync(path.join(raiz, "public", "projecao.html"), "utf8");
  for (const s of ['id="arena3d"', 'id="tabuleiro"', 'id="vista3dBt"', 'id="efeitos3dBt"', "var vista3d = false, ambiente3d = true"]) assert.ok(html.includes(s), s);
  assert.ok(!/<script[^>]+mapa3d/.test(html), "sem <script> fixo: quem não usa não baixa");
});

test("arquivos do mapa 3D: gerado, com licença, e sem as raças no repositório", () => {
  const dir = path.join(raiz, "public", "mapa3d"), js = fs.readFileSync(path.join(dir, "mapa3d.js"), "utf8");
  assert.ok(js.includes("Mapa3D"));
  assert.ok(!/\?\.[A-Za-z_$[(]|\?\?/.test(js), "sintaxe antiga, para o navegador das TVs");
  assert.ok(fs.existsSync(path.join(dir, "LICENSE-three.txt")));
  assert.ok(fs.readFileSync(path.join(raiz, ".gitignore"), "utf8").includes("public/mapa3d/racas/"));
});

test("app: a mesa ganha os corpos e o cenário, sem mexer no resto; sem mapa, nada muda", () => {
  const mesa = { periodo: "noite", clima: "", combate: { inimigos: [{ id: "i1", nome: "Goblin 1", pv: 7 }], mapa: { colunas: 10, linhas: 14, descricao: "Clareira na floresta", terreno: [] } } };
  P.mapa3dDoApp(mesa);
  assert.equal(mesa.combate.inimigos[0].figura.raca, "goblin");
  assert.equal(mesa.combate.inimigos[0].pv, 7);
  assert.deepEqual([mesa.combate.mapa.cenario.lugar, mesa.combate.mapa.cenario.clima], ["floresta", "noite"]);
  const semMapa = { combate: { inimigos: [{ id: "i1", nome: "Goblin" }] } };
  P.mapa3dDoApp(semMapa); P.mapa3dDoApp({}); P.mapa3dDoApp(null);
  assert.deepEqual(semMapa, { combate: { inimigos: [{ id: "i1", nome: "Goblin" }] } });
  assert.deepEqual(P.figuraDaFicha(null), { raca: null }, "ficha estranha não derruba a resposta");
});

test("página que grava o vídeo do combate: do servidor, sem código vindo do roteiro, com os avisos que o app espera", () => {
  const html = fs.readFileSync(path.join(raiz, "public", "mapa3d", "filme.html"), "utf8"), app = html.replace(/<!--[\s\S]*?-->/g, "");
  assert.ok(!/https?:\/\//.test(app), "nenhum endereço de fora");
  assert.ok(!/innerHTML|eval\(|document\.write/.test(app), "nome de personagem nunca vira código");
  for (const t of ["pagina", "andou", "gravando", "enviando", "enviado", "falhou"]) assert.ok(html.includes(`t: '${t}'`), t);
  for (const m of ["semCodec", "semWebgl", "carga", "lento", "rede", "envio"]) assert.ok(html.includes(`'${m}'`), m);
  const js = fs.readFileSync(path.join(raiz, "public", "mapa3d", "mapa3d.js"), "utf8");
  for (const s of ["gravar", "diretor"]) assert.ok(js.includes(s), `mapa3d.js desatualizado: ${s} (rode node mapa3d/empacotar.mjs)`);
  // cada som que a página pode pedir existe na pasta (o servidor pula, calado, o que falta)
  const V3 = require("../video-3d"), sons = path.join(raiz, "public", "sons");
  for (const s of ["combate_entrada", "queda", "vitoria", "derrota"]) assert.ok(fs.existsSync(path.join(sons, s + ".wav")), s);
  const nomes = fs.readdirSync(path.join(sons, "golpes")).filter((f) => f.endsWith(".mp3")).map((f) => f.slice(0, -4));
  const texto = Buffer.from(JSON.stringify({ v: 1, formato: "h264", quadros: 300, sons: nomes.map((n) => [1, n, 1]) })), n = Buffer.alloc(4);
  n.writeUInt32LE(texto.length);
  const lido = V3.lerFilme(Buffer.concat([Buffer.from("MV3D"), n, texto, Buffer.from([0, 0, 0, 1]), Buffer.alloc(3000)]));
  assert.equal(lido.sons.length, nomes.length, "todos os nomes de som passam na conferência");
});

test("página do app: usa o mapa 3D daqui, com o toque e o modo leve, e não chama nada de fora", () => {
  const html = fs.readFileSync(path.join(raiz, "public", "mapa3d", "app.html"), "utf8");
  for (const s of ["leve: true", "aoTocar:", "window.MesaViva.postMessage", "window.MV = {", "s.src = 'mapa3d.js?v=", "touch-action: none"]) assert.ok(html.includes(s), s);
  assert.ok(!/https?:\/\//.test(html), "nenhum endereço de fora");
  assert.ok(!/innerHTML|eval\(|document\.write/.test(html), "o que o app manda nunca vira código");
  // as mensagens que o app manda (mapa_3d.dart) têm quem as atenda
  for (const m of ["comecar", "estado", "marcas", "camera", "margens", "efeitos", "visivel", "numero", "golpe", "efeito"]) assert.match(html, new RegExp(`\\n    ${m}: function`), m);
  const js = fs.readFileSync(path.join(raiz, "public", "mapa3d", "mapa3d.js"), "utf8");
  assert.ok(html.includes("t: 'saida'"), "avisa quando o golpe começa, para o som do ataque (0.2.33)");
  for (const s of ["pointerdown", "destaques", "aoTocar", "aoSair"]) assert.ok(js.includes(s), `mapa3d.js desatualizado: ${s} (rode node mapa3d/empacotar.mjs)`);
  // versão no endereço: sem isto, quem já abriu o 3D ficaria com o arquivo antigo por horas depois de uma publicação
  const versao = require("node:crypto").createHash("sha256").update(js.replace(/\r\n/g, "\n")).digest("hex").slice(0, 8);
  for (const p of ["mapa3d/app.html", "mapa3d/previa.html", "mapa3d/filme.html", "mapa3d/masmorra.html", "projecao.html"]) assert.ok(fs.readFileSync(path.join(raiz, "public", p), "utf8").includes(`mapa3d.js?v=${versao}'`), p);
});

test("modelos: o endereço dos .bin leva a versão do conteúdo (o Cloudflare guarda por horas)", () => {
  const fs = require("fs"), path = require("path"), base = path.join(__dirname, "../public/mapa3d"), js = fs.readFileSync(path.join(base, "mapa3d.js"), "utf8");
  for (const f of ["modelos/pecas.bin", "modelos/anim.bin", "cenario/pecas.bin"]) {
    const v = require("crypto").createHash("sha256").update(fs.readFileSync(path.join(base, f))).digest("hex").slice(0, 8);
    assert.ok(js.includes(v), `${f} mudou: rode node mapa3d/empacotar.mjs`);
  }
});

test("aparência escolhida na ficha: só o que é válido, por cima do conceito", () => {
  const { aparenciaValida } = require("../aparencia");
  const tudo = { cabelo: "longo", corCabelo: "#B8401F", barba: "curta", pele: 2, roupa: "#35508f", adorno: false };
  assert.deepEqual(aparenciaValida(tudo), { ...tudo, corCabelo: "#b8401f" });
  for (const ruim of [null, "x", [], 7, undefined]) assert.deepEqual(aparenciaValida(ruim), {});
  assert.deepEqual(aparenciaValida({ cabelo: "moicano", corCabelo: "red", barba: 1, pele: 9, roupa: "#fff", adorno: "sim", outra: 1 }), {});
  assert.deepEqual(aparenciaValida({ pele: 0, adorno: true }), { pele: 0 });
  const f = heroi({ conceito: "Uma ruiva careca", aparencia: { cabelo: "longo" } });
  assert.equal(f.cabelo, "careca", "o automático continua o mesmo"); assert.deepEqual(f.escolhas, { cabelo: "longo" });
  assert.equal(heroi({}).escolhas, undefined, "sem escolha a figura sai como antes");
  assert.deepEqual(R.normalizarFicha({ nome: "Ana" }, "u1").aparencia, {});
  assert.deepEqual(R.normalizarFicha(R.normalizarFicha({ aparencia: tudo }, "u1"), "u1").aparencia, { ...tudo, corCabelo: "#b8401f" });
});

test("prévia do personagem: a página carrega a versão atual do mapa 3D", () => {
  const v = (p) => (fs.readFileSync(path.join(raiz, "public", p), "utf8").match(/mapa3d\.js\?v=(\w+)/) || [])[1];
  assert.ok(v("mapa3d/previa.html")); assert.equal(v("mapa3d/previa.html"), v("mapa3d/app.html")); assert.equal(v("projecao.html"), v("mapa3d/app.html"));
});

test("armas e escudo: o nome e o tipo vão junto, para cada um ter o seu desenho", () => {
  assert.deepEqual(heroi({}, { corpo: [arma("Cimitarra")] }).nomes, { corpo: "Cimitarra" });
  assert.deepEqual(heroi({}, { corpo: [arma("Espada curta"), arma("Adaga")] }).nomes, { corpo: "Espada curta", outra: "Adaga" });
  assert.equal(heroi({ classe: "Mago" }, {}).nomes, undefined, "sem arma não há nome");
  const escudo = (maos) => { const f = heroi({ equipados: { maos } }); return [f.escudo, f.tipoEscudo]; };
  assert.deepEqual(escudo("Escudo"), [true, undefined]);
  assert.deepEqual(escudo("Broquel de aço"), [true, "broquel"]);
  assert.deepEqual(escudo("Pavês"), [true, "paves"]);
  assert.deepEqual(escudo("Luvas"), [undefined, undefined]);
});

test("visual detalhado: toda arma e toda classe têm a sua peça, nos dois tamanhos, e o leve é leve", () => {
  const base = path.join(raiz, "public/mapa3d/arte"), fonte = fs.readFileSync(path.join(raiz, "mapa3d/fontes/modelos.js"), "utf8");
  const tabela = fonte.slice(fonte.indexOf("export const MODELOS = {"), fonte.indexOf("const PADRAO"));
  const modelos = Object.fromEntries([...tabela.matchAll(/'([^']+)': \['(\w+)', '(\w+)'/g)].map((m) => [m[1], [m[2], m[3]]]));
  const nomes = (Array.isArray(C.ARMAS) ? C.ARMAS : Object.values(C.ARMAS)).map((a) => a.nome);
  assert.deepEqual(nomes.filter((n) => !modelos[n]), [], "arma nova no catálogo precisa de uma linha em MODELOS");
  const soma = {}, lista = (t) => fs.readdirSync(path.join(base, t)).sort();
  assert.deepEqual(lista("leve"), lista("completa"), "os dois tamanhos têm os mesmos arquivos");
  for (const t of ["completa", "leve"]) {
    const pecas = {}; soma[t] = 0;
    for (const f of lista(t)) {
      const b = fs.readFileSync(path.join(base, t, f));
      if (f.endsWith(".webp")) { assert.equal(b.toString("latin1", 8, 12), "WEBP", f); assert.ok(b.length < 1.2e6, f + " pesado"); continue; }
      const n = b.readUInt32LE(0), c = JSON.parse(b.toString("utf8", 4, 4 + n)); pecas[f.slice(0, -4)] = c.pecas.map((p) => p.n);
      for (const p of c.pecas) { soma[t] += p.t; assert.ok(4 + n + p.i < b.length, `${t}/${f} cortado em ${p.n}`); }
    }
    for (const n in modelos) assert.ok((pecas[modelos[n][0]] || []).some((p) => p === modelos[n][1] || p.startsWith(modelos[n][1] + "_")), `${t}: ${n}`);
    for (const c of ["guerreiro", "ladino", "mago", "clerigo", "artifice", "monge", "bruto"]) for (const s of ["", "_F"]) assert.ok((pecas[c + s] || []).length, `${t}: ${c}${s}`);
  }
  assert.ok(soma.leve < soma.completa * 0.4, `leve com ${soma.leve} de ${soma.completa} triângulos`);
});

test("visual detalhado: a versão da arte está no pacote (o Cloudflare guarda por horas)", () => {
  const base = path.join(raiz, "public/mapa3d/arte"), h = require("node:crypto").createHash("sha256");
  for (const t of ["completa", "leve"]) for (const f of fs.readdirSync(path.join(base, t)).sort()) h.update(t + "/" + f).update(fs.readFileSync(path.join(base, t, f)));
  const v = h.digest("hex").slice(0, 8);
  assert.ok(fs.readFileSync(path.join(raiz, "public/mapa3d/mapa3d.js"), "utf8").includes(v), "a arte mudou: rode node mapa3d/empacotar.mjs");
});

test("raridade: cada peça em uso leva a sua, e o que é comum não brilha", () => {
  const E = require("../equipamentos"), N = require("../novidades"), arma = (n) => (Array.isArray(C.ARMAS) ? C.ARMAS : Object.values(C.ARMAS)).find((a) => a.nome === n);
  const pecas = [["Cota de malha", "raro"], ["Corvo treinado", "epico"]].map(([b, r]) => E.itemDaPeca(E.pecaBase(b), r)), espada = N.itemDaArma({}, arma("Espada longa"), "lendario", "fogo");
  const f = R.normalizarFicha({ nome: "A", raca: "Humano", classe: "Guerreiro", inventario: [...pecas, espada] }, "u1"); const [peito, bicho] = f.inventario.map((i) => i.nome);
  f.ataques = [{ nome: espada.nome, bonus: 4, dano: "1d8" }]; f.equipados = { peito, companheiro: bicho };
  let r = P.figuraDaFicha(f); assert.deepEqual(r.raridades, { corpo: "lendario", peito: "raro" }); assert.deepEqual(r.companheiro, { bicho: "corvo", raridade: "epico" });
  assert.ok(!JSON.stringify(r).includes(bicho), "o nome do item não vai na figura");
  f.equipados = {}; f.ataques = [{ nome: "Espada longa", bonus: 4, dano: "1d8" }]; r = P.figuraDaFicha(f); assert.ok(!("raridades" in r) && !("companheiro" in r), "sem nada raro, a figura é a de sempre");
  f.inventario.find((i) => i.nome === peito).raridade = "comum"; f.equipados = { peito }; assert.ok(!("raridades" in P.figuraDaFicha(f)), "comum não brilha");
  const cores = fs.readFileSync(path.join(raiz, "mapa3d/fontes/aura.js"), "utf8"); for (const q of E.RARIDADES.slice(1)) assert.match(cores, new RegExp(q + ": \\['#"), "sem cor para " + q);
});

test("companheiro: todo bicho do catálogo e dos itens antigos tem um corpo no mapa", () => {
  const E = require("../equipamentos"), ler = (n) => fs.readFileSync(path.join(raiz, "mapa3d/fontes", n), "utf8"), comp = ler("companheiro.js"), bichos = ler("bichos.js");
  const deModelo = [...comp.match(/const DE_MODELO = \{(.*)\};/)[1].matchAll(/(\w+): \{ tam/g)].map((m) => m[1]), feitos = [...bichos.matchAll(/^  (\w+): +\{ (?:dorso|cor):/gm)].map((m) => m[1]), tem = new Set([...deModelo, ...feitos, "fatuo", "fada"]);
  for (const n of deModelo) assert.ok(fs.existsSync(path.join(raiz, "public/mapa3d/criaturas", n + ".glb")), n + " sem arquivo");
  const de = (item) => { const f = R.normalizarFicha({ nome: "A", raca: "Humano", classe: "Mago", inventario: [item] }, "u1"); f.equipados = { companheiro: f.inventario[0].nome }; return P.figuraDaFicha(f).companheiro; };
  for (const p of E.PECAS.filter((x) => x.espaco === "companheiro")) { const c = de(E.itemDaPeca(p, "comum")); assert.ok(c && tem.has(c.bicho), p.base); assert.ok(!("raridade" in c), "comum não brilha"); }
  const nomes = { "Lobo cinzento": "lobo", "Cachorro vira-lata": "cao", "Gata branca": "gato", "Meu papagaio": "papagaio", "Tartaruga velha": "tartaruga", "Raposa": "raposa", "Rato branco": "rato", "Macaco": "macaco", "Sapo": "sapo", "Lagarto": "lagarto", "Cobra": "cobra", "Esquilo": "esquilo", "Égua": "cavalo", "Morcego": "morcego", "Pombo": "pombo", "Tatu": "tatu", "Furão": "furao", "Gavião": "falcao", "Drone de vigia": "drone", "Fada": "fada" };
  for (const n in nomes) { const c = de({ nome: n, qtd: 1, tipo: "outro" }); assert.equal(c && c.bicho, nomes[n], n); assert.ok(tem.has(c.bicho), n + " sem corpo"); }
  assert.equal(de({ nome: "Gata branca", qtd: 1, tipo: "outro" }).cor, "#e9e4da", "a cor do nome vai junto");
});
