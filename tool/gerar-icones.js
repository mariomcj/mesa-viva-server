#!/usr/bin/env node
/**
 * Gera os ícones de uma vez pela IA (custa créditos do OpenRouter: ~US$ 0,039 por imagem). Rodar NA PASTA DE PRODUÇÃO.
 *
 *   node tool/gerar-icones.js --simular              conta as imagens e o custo, sem gerar nada
 *   node tool/gerar-icones.js --inimigos             biblioteca: 5 inimigos comuns × 20 temas (100 imagens)
 *   node tool/gerar-icones.js --itens                itens em 2 versões para escolher (public/icones/rascunho/itens/)
 *                                                    e a página public/icones/rascunho/index.html para comparar
 *   node tool/gerar-icones.js --escolher adaga=2,maca=2   copia a versão escolhida de cada item para public/icones/itens/
 *                                                    (o que não for citado fica com a versão 1)
 *   node tool/gerar-icones.js --refazer adaga        gera de novo as 2 versões de um item (ou de vários, separados por vírgula)
 *   node tool/gerar-icones.js --faltando             só os itens que ainda não têm ícone em public/icones/itens/ (2 versões
 *                                                    de cada, e a página de comparar só com eles)
 *
 * --escolher não troca um ícone que já está em public/icones/itens/, a não ser que o item seja citado.
 *
 * Não refaz o que já existe (pode rodar de novo depois de uma falha). Grava no banco só os ícones de inimigos.
 */
const fs = require("fs");
const path = require("path");

const raiz = path.join(__dirname, "..");
// .env do mesmo jeito que o server.js lê
try { const e = fs.readFileSync(path.join(raiz, ".env"), "utf8"); for (const l of e.split("\n")) { const m = l.match(/^([^=#]+)=(.*)$/); if (m && !process.env[m[1].trim()]) process.env[m[1].trim()] = m[2].trim(); } } catch (_) {}
const IC = require(path.join(raiz, "icones"));
const { INIMIGOS_COMUNS } = require(path.join(raiz, "icones-biblioteca"));
const PRECO_IMAGEM_USD = 0.039;

/** Lista dos itens com ícone: armas do catálogo, peças, consumíveis, relíquias, bolsa de ouro e genéricos por tipo. */
function listaDeItens() {
  const C = require(path.join(raiz, "catalogo"));
  const EQ = require(path.join(raiz, "equipamentos"));
  const N = require(path.join(raiz, "novidades"));
  const itens = [];
  const add = (nome, descricao) => { const s = IC.slug(nome); if (s && !itens.some((i) => i.slug === s)) itens.push({ slug: s, nome, descricao }); };
  for (const a of C.ARMAS) add(a.nome, `arma ${a.alcance === "distancia" ? "de longo alcance" : "de combate corpo a corpo"}`);
  for (const p of EQ.PECAS) add(p.base, p.desenho || `peça de equipamento usada ${{ cabeca: "na cabeça", peito: "no peito", maos: "nas mãos", pernas: "nas pernas", pes: "nos pés", amuleto: "no pescoço", companheiro: "como companheiro do herói" }[p.espaco] || ""}`);
  for (const p of Object.values(N.POCOES)) add(p.nome, `${p.descricao} Frasco de poção vermelha`);
  for (const t of Object.values(N.TONICOS)) add(t.nome, `${t.descricao} Bebida que devolve energia mágica, tons azulados`);
  for (const r of Object.values(N.RELIQUIAS)) add(r.nome, r.descricao);
  add("Ataduras limpas", "rolo de ataduras de linho");
  add("Bolsa de ouro", "bolsa de couro cheia de moedas de ouro");
  // genéricos: itens que o Mestre inventa caem no ícone do tipo
  add("generico pocao", "um frasco de poção genérico");
  add("generico rapido", "um pequeno frasco de bebida mágica");
  add("generico equipamento", "uma mochila de aventureiro com equipamento");
  add("generico municao", "uma aljava com flechas");
  add("generico outro", "um embrulho de pano amarrado com corda");
  add("generico chave", "uma chave antiga de ferro");
  add("generico pergaminho", "um pergaminho enrolado com selo de cera");
  add("generico joia", "uma joia brilhante");
  // itens comuns achados por palavra do nome (joias da forja, tocha, corda…); os genéricos acima já estão na lista
  for (const it of IC.ITENS_COMUNS) if (it.descricao) add(it.slug.replace(/-/g, " "), it.descricao);
  return itens;
}

const pastaFinal = path.join(raiz, "public", "icones", "itens");
const temIcone = (slug) => fs.existsSync(path.join(pastaFinal, `${slug}.png`));

function mostrarSimulacao() {
  const itens = listaDeItens();
  const faltam = itens.filter((i) => !temIcone(i.slug));
  const inimigos = Object.values(INIMIGOS_COMUNS).reduce((s, l) => s + l.length, 0);
  const custo = (n) => `US$ ${(n * PRECO_IMAGEM_USD).toFixed(2)} (+5,5% de taxa do OpenRouter na compra de créditos)`;
  console.log(`Itens: ${itens.length} ícones × 2 versões = ${itens.length * 2} imagens · ${custo(itens.length * 2)}`);
  console.log(`Inimigos (biblioteca): ${inimigos} imagens · ${custo(inimigos)}`);
  console.log(`Total: ${itens.length * 2 + inimigos} imagens · ${custo(itens.length * 2 + inimigos)}`);
  console.log(`--faltando: ${faltam.length} itens sem ícone × 2 versões = ${faltam.length * 2} imagens · ${custo(faltam.length * 2)}`
    + (faltam.length ? `\n  ${faltam.map((i) => i.slug).join(", ")}` : ""));
  console.log("Cada imagem pode ser tentada até 3 vezes se a IA falhar; o custo real aparece no painel do OpenRouter.");
}

async function main() {
  const args = process.argv.slice(2);
  if (!args.length || args.includes("--simular")) return mostrarSimulacao();
  const chave = process.env.OPENROUTER_API_KEY || process.env.ANTHROPIC_API_KEY;
  if (!chave) { console.error("Sem a chave do OpenRouter no .env: nada foi gerado."); process.exit(1); }
  const Database = require("better-sqlite3");
  const db = new Database(process.env.DB_PATH || path.join(raiz, "mesa-viva.db"));
  const M = require(path.join(raiz, "mestre"));
  const T = require(path.join(raiz, "temas"));
  // a imagem da IA fica em public/images (o endereço só serve para o script achar o arquivo); o banco guarda /icones/…
  const ICONES = IC.criarIcones({ db, gerarImagem: (p) => M.gerarImagem(chave, p, "", 1, "icone", { aspect_ratio: "1:1" }) });
  const pastaRascunho = path.join(raiz, "public", "icones", "rascunho", "itens");
  let feitos = 0, falhas = 0;

  if (args.includes("--inimigos")) {
    for (const [temaId, tipos] of Object.entries(INIMIGOS_COMUNS)) {
      const tema = T.temaPorId(temaId);
      for (const tipo of tipos) {
        const k = IC.chaveDoInimigo(temaId, { tipo });
        if (ICONES.iconeDe(k)) { console.log(`já existe  ${k}`); continue; }
        const url = await ICONES.gerarInimigo(k, tema, { nome: tipo.charAt(0).toUpperCase() + tipo.slice(1), tipo }, { forcar: true });
        if (url) { feitos++; console.log(`ok         ${k}`); } else { falhas++; console.log(`FALHOU     ${k}`); }
      }
    }
  }

  const itemPorSlug = new Map(listaDeItens().map((i) => [i.slug, i]));
  async function versoes(item, refazer) {
    for (const v of [1, 2]) {
      const existe = ["png", "jpg"].some((e) => fs.existsSync(path.join(pastaRascunho, `${item.slug}-${v}.${e}`)));
      if (existe && !refazer) continue;
      const url = await ICONES.gerarArquivo(IC.promptDoItem(item.nome, item.descricao), path.join("rascunho", "itens"), `${item.slug}-${v}`);
      if (url) { feitos++; console.log(`ok         ${item.slug}-${v}`); } else { falhas++; console.log(`FALHOU     ${item.slug}-${v}`); }
    }
  }
  if (args.includes("--itens")) for (const item of itemPorSlug.values()) await versoes(item, false);
  const faltando = [...itemPorSlug.values()].filter((i) => !temIcone(i.slug));
  if (args.includes("--faltando")) for (const item of faltando) await versoes(item, false);
  const iRefazer = args.indexOf("--refazer");
  if (iRefazer >= 0) {
    for (const s of String(args[iRefazer + 1] || "").split(",").map((x) => x.trim()).filter(Boolean)) {
      const item = itemPorSlug.get(s);
      if (!item) { console.log(`desconhecido: ${s}`); continue; }
      await versoes(item, true);
    }
  }
  if (args.includes("--itens") || iRefazer >= 0) escreverPagina([...itemPorSlug.values()]);
  else if (args.includes("--faltando")) escreverPagina(faltando);

  const iEscolher = args.indexOf("--escolher");
  if (iEscolher >= 0) {
    const escolha = Object.fromEntries(String(args[iEscolher + 1] || "").split(",").map((x) => x.trim().split("=")).filter((p) => p.length === 2));
    const destino = pastaFinal;
    fs.mkdirSync(destino, { recursive: true });
    for (const item of itemPorSlug.values()) {
      if (temIcone(item.slug) && !(item.slug in escolha)) continue;     // o que já foi escolhido fica
      const v = escolha[item.slug] === "2" ? 2 : 1;
      const ext = ["png", "jpg"].find((e) => fs.existsSync(path.join(pastaRascunho, `${item.slug}-${v}.${e}`)));
      if (!ext) { console.log(`sem rascunho: ${item.slug}-${v}`); continue; }
      fs.copyFileSync(path.join(pastaRascunho, `${item.slug}-${v}.${ext}`), path.join(destino, `${item.slug}.png`));
      feitos++;
    }
    // o app lê esta lista uma vez ao abrir e só pede os ícones que existem
    const lista = fs.readdirSync(destino).filter((n) => n.endsWith(".png")).map((n) => n.slice(0, -4)).sort();
    fs.writeFileSync(path.join(destino, "lista.json"), JSON.stringify(lista));
    console.log(`${feitos} ícones de itens copiados para public/icones/itens/ (lista.json com ${lista.length})`);
    return;
  }
  console.log(`Pronto: ${feitos} gerados, ${falhas} falharam.`);
}

/** Página para comparar as 2 versões de cada item (public/icones/rascunho/index.html). */
function escreverPagina(itens) {
  const linhas = itens.map((i) => `<tr><td>${i.slug}</td><td>${i.nome}</td>`
    + [1, 2].map((v) => `<td><b>${v}</b><br><img src="itens/${i.slug}-${v}.png" onerror="this.src='itens/${i.slug}-${v}.jpg'" width="96" height="96"></td>`).join("") + "</tr>").join("\n");
  const html = `<!doctype html><meta charset="utf-8"><title>Ícones dos itens: escolha</title>
<style>body{background:#1c1815;color:#eee;font-family:sans-serif}td{padding:6px;border-bottom:1px solid #333}img{border-radius:10px;background:#000}</style>
<h1>Ícones dos itens</h1><p>Anote os itens em que a versão <b>2</b> é melhor. O resto fica com a 1.</p>
<table>${linhas}</table>`;
  fs.mkdirSync(path.join(raiz, "public", "icones", "rascunho"), { recursive: true });
  fs.writeFileSync(path.join(raiz, "public", "icones", "rascunho", "index.html"), html);
}

main().catch((e) => { console.error(e); process.exit(1); });
