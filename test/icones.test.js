// Ícones de inimigos e itens gerados pela IA: reduzidos, guardados por tipo e tema, reaproveitados e com limite por dia.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const Database = require("better-sqlite3");
const IC = require("../icones");
const { lerPng, reduzirPng, gravarPng } = require("../imagem-pequena");
const { INIMIGOS_COMUNS, dicaDeTipos } = require("../icones-biblioteca");
const T = require("../temas");

/** PNG RGBA de lado × lado com filtros variados (como a IA manda), metade vermelha e metade azul. */
function pngDeTeste(lado = 300) {
  const linhas = [];
  for (let y = 0; y < lado; y++) {
    const filtro = y % 5;
    const px = Buffer.alloc(lado * 4);
    for (let x = 0; x < lado; x++) { const azul = x >= lado / 2; px.set([azul ? 0 : 200, 0, azul ? 200 : 0, 255], x * 4); }
    // aplica o filtro "Sub" (1) ou "Up" (2) para exercitar o leitor; os outros ficam em 0 (sem filtro)
    const linha = Buffer.alloc(lado * 4);
    for (let i = 0; i < px.length; i++) {
      const a = i >= 4 ? px[i - 4] : 0;
      const b = y > 0 ? linhas[y - 1].px[i] : 0;
      linha[i] = filtro === 1 ? (px[i] - a) & 0xff : filtro === 2 ? (px[i] - b) & 0xff : px[i];
    }
    linhas.push({ filtro: filtro === 1 || filtro === 2 ? filtro : 0, linha, px });
  }
  const cru = Buffer.concat(linhas.map((l) => Buffer.concat([Buffer.from([l.filtro]), l.filtro ? l.linha : l.px])));
  const base = gravarPng(1, Buffer.from([0, 0, 0]));
  // troca IHDR e IDAT do PNG mínimo pelos de RGBA lado × lado
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(lado, 0); ihdr.writeUInt32BE(lado, 4); ihdr[8] = 8; ihdr[9] = 6;
  const bloco = (tipo, corpo) => {
    const t = Buffer.alloc(4); t.writeUInt32BE(corpo.length);
    return Buffer.concat([t, Buffer.from(tipo), corpo, Buffer.alloc(4)]);   // CRC não é conferido pelo leitor
  };
  return Buffer.concat([base.subarray(0, 8), bloco("IHDR", ihdr), bloco("IDAT", zlib.deflateSync(cru)), bloco("IEND", Buffer.alloc(0))]);
}

test("imagem pequena: lê PNG RGBA com filtros, recorta, reduz para 192 px e grava um PNG que se lê de volta", () => {
  const grande = pngDeTeste(300);
  const pequeno = reduzirPng(grande, 192);
  assert.ok(pequeno.length < grande.length);
  const lido = lerPng(pequeno);
  assert.deepEqual([lido.largura, lido.altura, lido.canais], [192, 192, 3]);
  assert.deepEqual([...lido.px.subarray(0, 3)], [200, 0, 0]);                         // canto esquerdo: vermelho
  assert.deepEqual([...lido.px.subarray((192 - 1) * 3, 192 * 3)], [0, 0, 200]);       // canto direito: azul
  assert.equal(reduzirPng(Buffer.from("não é png")), null);
  assert.equal(reduzirPng(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])), null);
});

test("nomes: o mesmo ícone para Goblin 1 e Goblin Arqueiro quando o Mestre manda o tipo; o nome do item vira o arquivo", () => {
  assert.equal(IC.chaveDoInimigo("classico", { nome: "Goblin 2" }), "classico:goblin");
  assert.equal(IC.chaveDoInimigo("classico", { nome: "Goblin Arqueiro", tipo: "goblin" }), "classico:goblin");
  assert.equal(IC.chaveDoInimigo(undefined, { nome: "Mula Sem Cabeça" }), "classico:mula-sem-cabeca");
  assert.equal(IC.slug("Lágrima da fênix"), "lagrima-da-fenix");
  assert.equal(IC.slug("Maça estrela"), "maca-estrela");
  assert.match(IC.promptDoInimigo(T.temaPorId("piratas"), { nome: "Pirata 1", tipo: "pirata" }), /retrato em busto de Pirata.*sem texto/s);
});

test("biblioteca: 5 inimigos por tema, todos os temas existem; o Mestre recebe a lista do tema", () => {
  const ids = T.TEMAS.map((t) => t.id).sort();
  assert.deepEqual(Object.keys(INIMIGOS_COMUNS).sort(), ids);
  for (const l of Object.values(INIMIGOS_COMUNS)) assert.equal(l.length, 5);
  assert.match(dicaDeTipos("faroeste"), /pistoleiro, bandido/);
  assert.match(dicaDeTipos("inexistente"), /goblin/);
});

function montar(opcoes = {}) {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "icones-"));
  const db = new Database(":memory:");
  let pedidos = 0;
  const prontos = [];
  const ICONES = IC.criarIcones({
    db, pasta, base: () => "https://servidor", limiteDia: opcoes.limiteDia ?? 40,
    gerarImagem: async () => {
      pedidos++;
      if (opcoes.semCredito) return "data:image/svg+xml;base64,AAAA";
      fs.mkdirSync(path.join(pasta, "images"), { recursive: true });
      const nome = `icone_${pedidos}.png`;
      fs.writeFileSync(path.join(pasta, "images", nome), pngDeTeste(256));
      return `https://servidor/images/${nome}`;
    },
    aoFicarPronto: (codigo) => prontos.push(codigo),
  });
  return { ICONES, pasta, pedidos: () => pedidos, prontos };
}
const esperar = () => new Promise((r) => setTimeout(r, 30));

test("combate: pede o ícone que falta uma vez só, guarda pequeno, apaga o original e reaproveita em outra mesa", async () => {
  const { ICONES, pasta, pedidos, prontos } = montar();
  const tema = T.temaPorId("classico");
  const c1 = { inimigos: [{ nome: "Goblin 1", tipo: "goblin" }, { nome: "Goblin 2", tipo: "goblin" }] };
  assert.equal(ICONES.completar(c1, tema, "AAAAA"), false);
  await esperar();
  assert.equal(pedidos(), 1, "dois goblins, um pedido");
  assert.deepEqual(prontos, ["AAAAA"]);
  const arquivo = path.join(pasta, "icones", "inimigos", "classico--goblin.png");
  assert.equal(lerPng(fs.readFileSync(arquivo)).largura, 192);
  assert.deepEqual(fs.readdirSync(path.join(pasta, "images")), [], "o original grande foi apagado");

  // outra mesa, mesmo tema: ícone na hora, sem pedido novo
  const c2 = { inimigos: [{ nome: "Goblin Chefe", tipo: "goblin" }] };
  assert.equal(ICONES.completar(c2, tema, "BBBBB"), true);
  assert.equal(c2.inimigos[0].icone, "https://servidor/icones/inimigos/classico--goblin.png");
  assert.equal(pedidos(), 1);
  // outro tema: outro ícone
  ICONES.completar({ inimigos: [{ nome: "Goblin 1", tipo: "goblin" }] }, T.temaPorId("cyberpunk"), "CCCCC");
  await esperar();
  assert.equal(pedidos(), 2);
});

test("limite por dia e mesa sem créditos: não gera além do limite e não guarda a imagem reserva", async () => {
  const limite = montar({ limiteDia: 1 });
  limite.ICONES.completar({ inimigos: [{ nome: "Lobo" }, { nome: "Urso" }] }, T.temaPorId("classico"), "X");
  await esperar();
  assert.equal(limite.pedidos(), 1);

  const sem = montar({ semCredito: true });
  const c = { inimigos: [{ nome: "Lobo" }] };
  sem.ICONES.completar(c, T.temaPorId("classico"), "X");
  await esperar();
  assert.equal(sem.ICONES.iconeDe("classico:lobo"), "");
  sem.ICONES.completar(c, T.temaPorId("classico"), "X");      // logo depois de falhar, não tenta de novo
  await esperar();
  assert.equal(sem.pedidos(), 1);
  assert.equal(c.inimigos[0].icone, undefined);
});

test("itens comuns: joias da forja e itens de aventura achados por palavra do nome (a mesma lista do app)", () => {
  const IC = require("../icones");
  assert.equal(IC.iconeComum("Rubi lascado"), "joia-rubi");
  assert.equal(IC.iconeComum("Flawless onyx"), "joia-onix");
  assert.equal(IC.iconeComum("Corda de cânhamo (15 m)"), "corda");
  assert.equal(IC.iconeComum("Thieves' tools"), "ferramentas-de-ladrao");
  assert.equal(IC.iconeComum("Palavra mágica"), null);
  // todo slug é único; os que não começam com generico-/bolsa- têm descrição para o gerador
  const slugs = IC.ITENS_COMUNS.map((i) => i.slug);
  assert.equal(new Set(slugs).size, slugs.length);
  for (const i of IC.ITENS_COMUNS) if (!/^(generico-|bolsa-de-ouro)/.test(i.slug)) assert.ok(i.descricao, i.slug);
  // a lista do app é cópia desta
  const arq = path.join(__dirname, "../../mesa-viva/app/lib/servicos/icones.dart");   // só quando o app está ao lado (no servidor, não)
  const dart = fs.existsSync(arq) ? fs.readFileSync(arq, "utf8") : null;
  if (dart) for (const i of IC.ITENS_COMUNS) assert.ok(dart.includes(`('${i.slug}', [${i.palavras.map((p) => `'${p}'`).join(", ")}])`), i.slug);
});
