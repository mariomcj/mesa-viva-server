/**
 * Mestre veterano: técnicas de mestres de mesa veteranos, aplicadas pelo servidor ao Mestre IA.
 * O código decide o que acontece (dados, tabelas, relógios); a IA só conta.
 *
 *  - Sucesso com custo (Dungeon World 7-9, Fate, Ironsworn "Pay the Price"): num teste de perícia ou salvaguarda,
 *    tirar de 1 a 3 abaixo da CD é sucesso com um custo sorteado; na falha de perícia, uma complicação sorteada.
 *  - Relógios de ameaça (Blades in the Dark, Fronts de Dungeon World): o arco traz 1 ou 2 ameaças com 4, 6 ou 8 partes,
 *    que avançam quando o dia vira, quando a mesa empaca e quando a história manda. A TV mostra.
 *  - Reação dos NPCs (B/X, 2d6) com a reputação do grupo; moral e rendição dos inimigos (OSR).
 *  - Verbetes do livro de regras (magias, técnicas, raças e condições) quando o nome aparece na mesa.
 *  - Segredos soltos (Lazy DM), boatos das facções a cada dia (Without Number) e o resumo de cada ato que termina.
 *
 * Estado privado em mesas.veterano (JSON). Nunca vai para o app; a TV só vê nome e partes dos relógios.
 * Desligar: MESTRE_SUCESSO_COM_CUSTO=0, MESTRE_RELOGIOS=0, MESTRE_MORAL=0, MESTRE_VERBETES=0.
 */
"use strict";

const R = require("./regras");
const C = require("./catalogo");

const FAIXA_DE_CUSTO = 3;
const MAX_RELOGIOS = 3;
const MAX_SEGREDOS = 10;
const NARRACOES_DO_BOATO = 4;
const NARRACOES_DO_PRISIONEIRO = 8;
const MAX_VERBETES = 4;

const ligado = (nome) => process.env[nome] !== "0";
const sortear = (lista, rng = Math.random) => lista[Math.floor(rng() * lista.length) % lista.length];
const curto = (v, max) => (typeof v === "string" || typeof v === "number" ? String(v) : "").replace(/\s+/g, " ").trim().slice(0, max);
const objeto = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
function lerJson(v) {
  if (v && typeof v === "object") return v;
  try { return JSON.parse(v); } catch { return null; }
}

// ── Sucesso com custo e complicações ──
/** O preço de um sucesso por pouco. `dano`: o personagem se machuca de leve; `relogio`: a ameaça avança uma parte. */
const CUSTOS = [
  { id: "tempo", texto: "demora mais do que devia, e alguém ou algo ganha tempo com isso" },
  { id: "atencao", texto: "chama uma atenção que não queria: alguém viu, ouviu ou vai lembrar" },
  { id: "ferimento", texto: "se machuca de leve no esforço", dano: "1d4" },
  { id: "perigo", texto: "o perigo chega mais perto", relogio: 1 },
  { id: "relacao", texto: "irrita, assusta ou decepciona alguém que importa" },
  { id: "equipamento", texto: "algo do equipamento sofre: fica sujo, preso, solto ou longe da mão por um tempo (o item não se perde)" },
  { id: "parcial", texto: "consegue só em parte: menos do que queria, ou só por agora" },
  { id: "rastro", texto: "deixa um rastro ou revela algo de si: um nome, uma intenção, um ponto fraco" },
];
/** O que piora numa falha de perícia (a história não para: a falha muda a cena). */
const COMPLICACOES = [
  { id: "obstaculo", texto: "a situação piora: surge um obstáculo novo no caminho" },
  { id: "notado", texto: "alguém percebe a tentativa e reage" },
  { id: "oportunidade", texto: "uma oportunidade se fecha: a porta tranca, o alvo some, o momento passa" },
  { id: "perigo", texto: "o perigo avança enquanto o grupo tenta", relogio: 1 },
  { id: "pior", texto: "descobre algo pior do que esperava" },
  { id: "apuros", texto: "um aliado ou alguém inocente fica em apuros por causa disso" },
  { id: "caminho", texto: "a falha mostra outro caminho, mais difícil ou mais caro" },
  { id: "preco", texto: "custa caro: tempo, recursos ou a confiança de alguém" },
];

/** Quantos pontos abaixo da CD ainda são sucesso com custo (0 = desligado). */
const faixaDeCusto = () => (ligado("MESTRE_SUCESSO_COM_CUSTO") ? FAIXA_DE_CUSTO : 0);
const ehSalvaguarda = (rol) => /^salvaguarda/i.test(String(rol?.rotulo || ""));

// ── Reação e moral ──
/** Reação de quem aparece pela primeira vez (2d6, como no B/X). */
function reacaoDe(total) {
  if (total <= 2) return "hostil: ataca ou ameaça logo";
  if (total <= 5) return "desconfiado: fecha a cara, quer algo em troca ou procura um motivo para brigar";
  if (total <= 8) return "neutro: espera para ver o que o grupo quer";
  if (total <= 11) return "amistoso: conversa de boa vontade";
  return "prestativo: oferece ajuda, informação ou abrigo";
}
/** Ajuste da reputação na reação: +2 a partir de +5, +1 a partir de +2, −1 até −2, −2 até −5. */
function ajusteDaReputacao(n) {
  n = Number(n) || 0;
  return n >= 5 ? 2 : n >= 2 ? 1 : n <= -5 ? -2 : n <= -2 ? -1 : 0;
}

const DESTEMIDOS = ["morto-vivo", "morto vivo", "esqueleto", "zumbi", "carniçal", "carnical", "múmia", "mumia", "espectro", "fantasma", "aparição", "aparicao", "espírito", "espirito",
  "golem", "construto", "autômato", "automato", "robô", "robo", "androide", "drone", "elemental", "gosma", "lodo", "limo", "enxame", "cultista", "fanático", "fanatico", "demônio", "demonio"];
const ANIMAIS = ["lobo", "loba", "rato", "ratazana", "morcego", "aranha", "javali", "urso", "cão", "cao", "cachorro", "serpente", "cobra", "corvo", "fera", "besta", "coiote", "tubarão", "tubarao",
  "hiena", "puma", "onça", "onca", "pantera", "tigre", "leão", "leao", "abutre", "falcão", "falcao", "crocodilo", "jacaré", "jacare", "escorpião", "escorpiao", "vespa", "cavalo", "touro", "gato"];
const LIDERES = ["chefe", "líder", "lider", "capitão", "capitao", "comandante", "xerife", "capataz", "sargento", "general", "rei", "rainha", "senhor", "senhora", "mestre", "patrão", "patrao", "boss", "chief", "captain", "leader"];
const temPalavra = (nome, lista) => { const n = ` ${R.chave(nome).replace(/[^a-z0-9-]+/g, " ")} `; return lista.some((p) => n.includes(` ${R.chave(p)} `) || n.includes(` ${R.chave(p)}s `)); };
const ehDestemido = (i) => temPalavra(i?.nome, DESTEMIDOS);
const ehAnimal = (i) => !ehDestemido(i) && temPalavra(i?.nome, ANIMAIS);
const ehChefe = (i) => (Number(i?.pvMax) || 0) >= 40;
/** Quem comanda o grupo inimigo: um nome de líder, ou o de mais vida quando ele tem bem mais que os outros. */
function liderDe(inimigos) {
  const lista = (inimigos || []).filter((i) => i);
  if (lista.length < 2) return null;
  const nomeado = lista.find((i) => temPalavra(i.nome, LIDERES));
  if (nomeado) return nomeado;
  const ordem = [...lista].sort((a, b) => (Number(b.pvMax) || 0) - (Number(a.pvMax) || 0));
  return (Number(ordem[0].pvMax) || 0) >= 1.5 * (Number(ordem[1].pvMax) || 0) ? ordem[0] : null;
}
/** Moral (2d6 acima dela = perde a coragem): animais 6, os outros 8. */
const moralDe = (i) => (ehAnimal(i) ? 6 : 8);
const dois6 = (rng) => R.d(6, rng) + R.d(6, rng);

/**
 * Decide se um inimigo desiste da luta no começo do turno dele: "" (luta), "foge" ou "rende".
 * `fugaAntiga(inimigo, c, alvos)`: a regra de sempre (muito ferido e em desvantagem). Destemidos e chefes lutam até o fim.
 * Testes de moral (uma vez por inimigo e por motivo): o líder caiu; metade do grupo inimigo caiu.
 * Animais desistem com metade da vida. Quem desiste e não é animal se rende metade das vezes.
 */
function decidirMoral(inimigo, c, alvos, fugaAntiga, rng = Math.random) {
  if (!inimigo || inimigo.pv <= 0 || ehDestemido(inimigo) || ehChefe(inimigo)) return "";
  const todos = c?.inimigos || [];
  const caidos = todos.filter((i) => i.pv <= 0).length;
  const testes = (c.moral && typeof c.moral === "object") ? c.moral : (c.moral = {});
  const feitos = Array.isArray(testes[inimigo.id]) ? testes[inimigo.id] : (testes[inimigo.id] = []);
  let desiste = false;
  const lider = liderDe(todos);
  const motivos = [];
  if (lider && lider !== inimigo && lider.pv <= 0) motivos.push("lider");
  if (todos.length >= 2 && caidos >= Math.ceil(todos.length / 2)) motivos.push("metade");
  for (const m of motivos) {
    if (feitos.includes(m)) continue;
    feitos.push(m);
    if (dois6(rng) > moralDe(inimigo)) { desiste = true; break; }
  }
  if (!desiste && ehAnimal(inimigo) && inimigo.pv <= inimigo.pvMax / 2 && rng() < 0.5) desiste = true;
  if (!desiste && fugaAntiga && fugaAntiga(inimigo, c, alvos)) desiste = true;
  if (!desiste) return "";
  return !ehAnimal(inimigo) && rng() < 0.5 ? "rende" : "foge";
}

// ── Verbetes do livro de regras ──
/** Condições: o que cada uma faz (as regras ficam em melhorias.js e efeitos.js). */
const CONDICOES = {
  envenenado: "perde 2 PV no começo de cada turno (veneno; quem resiste perde metade).",
  "em chamas": "perde 3 PV no começo de cada turno (fogo).",
  atordoado: "perde a vez (nunca duas vezes seguidas).",
  protegido: "+2 na CA.",
  regenerando: "recupera 2 PV no começo de cada turno.",
  abençoado: "soma 1d4 nas jogadas de ataque.",
  orientado: "soma 1d4 no próximo teste ou ataque (uma vez).",
  "escudo arcano": "+5 na CA.",
  adormecido: "perde a vez e é mais fácil de acertar (+2); acorda ao sofrer dano.",
  veloz: "anda 2 casas a mais no turno.",
  lento: "anda metade das casas e tem −2 na CA.",
  preso: "não anda e tem −2 na CA.",
  oculto: "quem ataca tem −4 para acertar.",
  "arma infundida": "o golpe causa dano extra de um elemento.",
  marcado: "quem ataca tem +2 para acertar.",
  focado: "+2 para acertar e ignora cobertura.",
  iludido: "−2 para acertar.",
  blindado: "+3 na CA e resiste a um elemento.",
};
let VERBETES = null;
/** Lista de verbetes: { nome, texto }. Feita uma vez, do catálogo e dos traços de raça. */
function verbetes() {
  if (VERBETES) return VERBETES;
  const lista = [];
  const custo = (m) => (m.circulo > 0 ? `${m.circulo}º círculo, custo ${C.custoDe(m.circulo)} de mana` : "truque, sem custo");
  for (const m of C.MAGIAS) {
    lista.push({ nome: m.nome, texto: `magia de ${m.classes.join("/")} (${custo(m)}), ${m.tipo}${m.efeito ? ` ${m.efeito}` : ""}, ${m.alcance === "pessoal" ? "em si" : m.alcance === "corpo" ? "por toque" : "à distância"}${m.area ? ", em área" : ""}. ${m.resumo ? `${m.resumo}. ` : ""}${m.descricao || ""}` });
  }
  for (const t of C.TECNICAS) lista.push({ nome: t.nome, texto: `técnica de ${t.classe} (a partir do nível ${t.nivelMinimo}), dano ${t.dano} + ${t.atributo.toUpperCase()}. ${t.descricao || ""}` });
  let tracos = {};
  try { tracos = require("./efeitos").TRACOS || {}; } catch {}
  for (const [raca, t] of Object.entries(tracos)) if (t?.pt) lista.push({ nome: raca, texto: `raça: ${t.pt}` });
  // condições são palavras comuns ("preso", "lento"): só valem quando aparecem nas linhas do jogo, não na narração
  for (const [nome, texto] of Object.entries(CONDICOES)) lista.push({ nome, texto: `condição: ${texto}`, soDoJogo: true });
  VERBETES = lista.map((v) => ({ ...v, chave: palavras(v.nome), texto: curto(v.texto, 320) })).filter((v) => v.chave.trim().length >= 3);
  return VERBETES;
}
/** Texto normalizado com espaços nas pontas, para achar nomes inteiros. */
const palavras = (s) => ` ${R.chave(s).replace(/[^a-z0-9]+/g, " ").trim()} `;
/**
 * Verbetes cujo nome (o mecânico ou o do tema) aparece no texto. `nomeNoTema(nome)` traduz para o tema da mesa.
 * Os primeiros a aparecer no texto vêm antes; no máximo MAX_VERBETES. `doJogo`: as linhas do jogo (rolagens, avisos), onde
 * também valem as condições.
 */
function verbetesNoTexto(texto, nomeNoTema = null, doJogo = "") {
  const geral = palavras(`${texto} ${doJogo}`), sistema = palavras(doJogo);
  const achados = [];
  for (const v of verbetes()) {
    const alvo = v.soDoJogo ? sistema : geral;
    const nomes = [v.chave];
    if (nomeNoTema) { try { const t = nomeNoTema(v.nome); if (t && t !== v.nome) nomes.push(palavras(t)); } catch {} }
    let pos = -1;
    for (const n of nomes) { const p = alvo.indexOf(n); if (p >= 0 && (pos < 0 || p < pos)) pos = p; }
    if (pos >= 0) achados.push({ v, pos, exibido: nomes.length > 1 ? nomeNoTema(v.nome) : "" });
  }
  // nomes contidos em outros ("Raio" dentro de "Raio de Gelo"): fica o maior
  const unicos = achados.filter((a) => !achados.some((b) => b !== a && b.v.chave.length > a.v.chave.length && b.v.chave.includes(a.v.chave)));
  return unicos.sort((a, b) => a.pos - b.pos).slice(0, MAX_VERBETES)
    .map((a) => `${a.v.nome}${a.exibido ? ` (no tema: ${a.exibido})` : ""}: ${a.v.texto}`);
}

// ── Facções ──
const ACOES_DE_FACCAO = [
  "ganhou terreno: tomou um lugar, um cargo ou um aliado",
  "atacou um rival, e há feridos ou ruínas para ver",
  "recrutou gente nova, e há rostos conhecidos entre eles",
  "armou uma cilada no caminho que o grupo deve seguir",
  "mandou alguém procurar o grupo, por bem ou por mal",
  "fez uma oferta tentadora a alguém próximo do grupo",
  "sofreu um revés, e agora está mais perigosa ou mais disposta a negociar",
  "espalhou uma mentira sobre o grupo",
  "foi atrás de um objeto, lugar ou pessoa importante para a história",
];

// ── Estado ──
function normalizarEstado(bruto) {
  const b = objeto(lerJson(bruto)) || {};
  const relogios = (Array.isArray(b.relogios) ? b.relogios : []).map((r) => {
    const partes = [4, 6, 8].includes(Number(r?.partes)) ? Number(r.partes) : 6;
    return { nome: curto(r?.nome, 50), partes, marcadas: Math.max(0, Math.min(partes, Math.round(Number(r?.marcadas)) || 0)),
      consequencia: curto(r?.consequencia, 240), avisado: !!r?.avisado };
  }).filter((r) => r.nome).slice(0, MAX_RELOGIOS);
  const revelados = [...new Set((Array.isArray(b.revelados) ? b.revelados : []).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < MAX_SEGREDOS))];
  const resumosAtos = {};
  for (const k of ["1", "2", "3"]) { const t = curto(objeto(b.resumosAtos)?.[k], 900); if (t) resumosAtos[k] = t; }
  const bo = objeto(b.boato);
  const boato = bo && curto(bo.texto, 300) ? { texto: curto(bo.texto, 300), narr: Math.max(0, Math.round(Number(bo.narr)) || 0) } : null;
  const prisioneiros = (Array.isArray(b.prisioneiros) ? b.prisioneiros : []).map((p) => ({ nome: curto(p?.nome, 40), narr: Math.max(0, Math.round(Number(p?.narr)) || 0) }))
    .filter((p) => p.nome).slice(-3);
  return { iniciado: !!b.iniciado, relogios, revelados, resumosAtos, boato, prisioneiros };
}
/** Primeiro contato com um arco: os relógios saem das ameaças dele (arcos antigos não têm: ficam sem). */
function iniciar(estado, arco) {
  if (estado.iniciado || !arco) return false;
  estado.iniciado = true;
  if (ligado("MESTRE_RELOGIOS")) {
    estado.relogios = (Array.isArray(arco.ameacas) ? arco.ameacas : []).slice(0, MAX_RELOGIOS)
      .map((a) => ({ nome: curto(a?.nome, 50), partes: [4, 6, 8].includes(Number(a?.partes)) ? Number(a.partes) : 6, marcadas: 0, consequencia: curto(a?.consequencia, 240), avisado: false }))
      .filter((r) => r.nome);
  }
  return true;
}
/** Acha um relógio pelo nome que a IA mandou (inteiro ou parte dele). */
function relogioPorNome(estado, nome) {
  const k = R.chave(nome);
  if (!k) return null;
  return estado.relogios.find((r) => R.chave(r.nome) === k) || estado.relogios.find((r) => R.chave(r.nome).includes(k) || k.includes(R.chave(r.nome))) || null;
}
/** Marca (ou desmarca) partes de um relógio. Devolve a linha do diário, ou "" se nada mudou. */
function marcar(relogio, delta) {
  if (!relogio) return "";
  const antes = relogio.marcadas;
  if (antes >= relogio.partes && delta > 0) return "";          // já completo: a consequência já veio
  relogio.marcadas = Math.max(0, Math.min(relogio.partes, antes + delta));
  if (relogio.marcadas === antes) return "";
  if (relogio.marcadas >= relogio.partes) { relogio.avisado = false; return `Ameaça completa — ${relogio.nome}!`; }
  return `${delta > 0 ? "Ameaça avança" : "Ameaça recua"} — ${relogio.nome}: ${relogio.marcadas}/${relogio.partes}`;
}
/** O primeiro relógio que ainda não se completou. */
const relogioAberto = (estado) => estado.relogios.find((r) => r.marcadas < r.partes) || null;

// ── Bloco do contexto ──
/**
 * O que o Mestre lê a cada chamada: relógios, relógio que acabou de encher, segredos ainda guardados, o que aconteceu
 * nos atos anteriores, o boato do dia, prisioneiros, a reação de quem aparecer e os verbetes do livro de regras.
 * `extras`: { arco, reputacao, recentes, nomeNoTema, rng }.
 */
function blocoDoContexto(mesa, estado, extras = {}) {
  const rng = extras.rng || Math.random;
  const c = lerJson(mesa?.combate);
  const partes = [];
  const campos = [];
  if (estado.relogios.length) {
    const linhas = estado.relogios.map((r) => `- "${r.nome}": ${r.marcadas}/${r.partes}${r.marcadas >= r.partes ? " (COMPLETO)" : ""}${r.consequencia ? ` — quando completar: ${r.consequencia}` : ""}`);
    partes.push(`RELÓGIOS DE AMEAÇA (os jogadores veem o nome e as partes na TV; a consequência só você sabe):\n${linhas.join("\n")}\nMostre o avanço na história (sinais, boatos, prazos que apertam), sem dizer números. O relógio anda sozinho quando o dia vira e quando o grupo empaca.`);
    campos.push(`- "relogios": {"nome do relógio": 1} — quando algo na história fizer a ameaça andar (de 1 a 2 partes) ou quando o grupo a atrasar de verdade (-1). Não mande por enfeite.`);
    for (const r of estado.relogios.filter((x) => x.marcadas >= x.partes && !x.avisado)) {
      partes.push(`O RELÓGIO "${r.nome}" ACABOU DE COMPLETAR: nesta narração, a consequência acontece ou começa a acontecer de forma que todos vejam${r.consequencia ? `: ${r.consequencia}` : ""}. Depois disso a história segue, com o mundo mudado.`);
    }
  }
  const arco = extras.arco;
  if (Array.isArray(arco?.segredos) && arco.segredos.length && !Number(mesa?.arcoConcluido)) {
    const guardados = arco.segredos.map((s, i) => ({ s, i })).filter((x) => !estado.revelados.includes(x.i));
    if (guardados.length) {
      partes.push(`SEGREDOS E PISTAS SOLTOS (só você sabe; não estão presos a lugar nenhum): ${guardados.map((x) => `[${x.i + 1}] ${x.s}`).join(" ")}\nQuando o grupo investigar, conversar bem, vencer uma luta, interrogar alguém ou explorar com cuidado, entregue um destes pela cena que estiver acontecendo (um bilhete, uma fala, um detalhe).`);
      campos.push(`- "revelou": [número] — os segredos que esta narração entregou aos jogadores.`);
    }
  }
  const ato = Math.max(1, Math.min(3, Number(mesa?.ato) || 1));
  const anteriores = Object.entries(estado.resumosAtos).filter(([k]) => Number(k) < ato || Number(mesa?.arcoConcluido)).map(([k, t]) => `Ato ${k}: ${t}`);
  if (anteriores.length) partes.push(`O QUE JÁ ACONTECEU NOS ATOS ANTERIORES (continua valendo; traga de volta pessoas, lugares e promessas daqui quando fizer sentido):\n${anteriores.join("\n")}`);
  if (!c) {
    if (estado.boato) {
      partes.push(`BOATO DO DIA (aconteceu longe do grupo; faça chegar como algo que se ouve, se vê ou se recebe, na próxima cena tranquila): ${estado.boato.texto}.`);
      campos.push(`- "boato_usado": true — quando a narração já trouxe o boato.`);
    }
    if (estado.prisioneiros.length) partes.push(`PRISIONEIROS (renderam-se na última luta): ${estado.prisioneiros.map((p) => p.nome).join(", ")}. Podem ser interrogados, soltos ou levados; quem se rende sabe algo útil e quer salvar a pele.`);
    const total = dois6(rng);
    const reputacao = objeto(extras.reputacao) || {};
    const ajustes = Object.entries(reputacao).map(([g, n]) => [g, ajusteDaReputacao(n)]).filter(([, a]) => a);
    partes.push(`REAÇÃO DE QUEM APARECER (dados já rolados, 2d6 = ${total}): se um NPC aparecer pela primeira vez nesta narração, a atitude inicial dele é ${reacaoDe(total)}.${ajustes.length ? ` Se ele for de um destes grupos, ajuste o resultado antes de ler: ${ajustes.map(([g, a]) => `${g} ${R.sinal(a)}`).join("; ")} (2 = hostil; 3 a 5 = desconfiado; 6 a 8 = neutro; 9 a 11 = amistoso; 12 = prestativo).` : ""} Quem já está na memória age pelo que sente pelo grupo.`);
  }
  if (ligado("MESTRE_VERBETES") && Array.isArray(extras.recentes)) {
    const ultimas = extras.recentes.slice(-4);
    const texto = ultimas.filter((e) => e?.tipo === "narr" || e?.tipo === "acao").map((e) => e.texto || "").join(" ");
    const doJogo = ultimas.filter((e) => e?.tipo !== "narr" && e?.tipo !== "acao").map((e) => e?.texto || "").join(" ");
    const achados = verbetesNoTexto(texto, extras.nomeNoTema, doJogo);
    if (achados.length) partes.push(`DO LIVRO DE REGRAS (o que isto faz no jogo; o código aplica, você só narra e não inventa outro efeito):\n${achados.map((v) => `- ${v}`).join("\n")}`);
  }
  if (campos.length) partes.push(`CAMPOS EXTRAS DO JSON DO MESTRE VETERANO (opcionais; mande só quando acontecer):\n${campos.join("\n")}`);
  return partes.length ? `\n\n${partes.join("\n\n")}` : "";
}

/** Relógios que a TV mostra: só nome e partes. */
const relogiosPublicos = (estado) => estado.relogios.map((r) => ({ nome: r.nome, partes: r.partes, marcadas: r.marcadas }));

// ── Instalação ──
/**
 * `d`: { db, salvarMesa, salvarFicha, registrar, json, M, T }.
 * Devolve os ganchos que o server.js chama em cada momento da jogada.
 */
function instalar(d) {
  const { db, salvarMesa, salvarFicha, registrar, M, T } = d;
  try { db.exec("ALTER TABLE mesas ADD COLUMN veterano TEXT DEFAULT NULL"); } catch (e) {}

  const seguro = (nome, f, padrao) => (...a) => {
    try { return f(...a); } catch (e) { console.error(`[veterano] ${nome}: ${e.message}`); return padrao; }
  };
  const lerMesa = (codigo) => db.prepare("SELECT codigo, fase, tema, arco, ato, arcoConcluido, resumo, mundo, veterano, combate FROM mesas WHERE codigo = ?").get(codigo);
  const arcoDe = (m) => { const a = lerJson(m?.arco); return a && Array.isArray(a.atos) ? a : (m?.fase && m.fase !== "lobby" ? M.arcoEfetivo(m) : null); };
  /** Estado da mesa, já iniciado com o arco (grava se acabou de iniciar). */
  function estadoDe(m) {
    const estado = normalizarEstado(m?.veterano);
    if (m?.fase === "jogo" && iniciar(estado, arcoDe(m))) gravar(m.codigo, estado);
    return estado;
  }
  const gravar = (codigo, estado) => salvarMesa(codigo, { veterano: estado });

  M.acrescentarAoContexto(seguro("contexto", (mesa) => {
    if (!mesa?.codigo || mesa.fase !== "jogo") return "";
    const m = { ...lerMesa(mesa.codigo), ato: mesa.ato, arcoConcluido: mesa.arcoConcluido, combate: mesa.combate };
    const estado = estadoDe(m);
    const recentes = db.prepare("SELECT tipo, texto FROM log WHERE codigo = ? ORDER BY id DESC LIMIT 4").all(mesa.codigo).reverse();
    return blocoDoContexto(m, estado, { arco: arcoDe(m), reputacao: lerJson(m.mundo)?.reputacao, recentes,
      nomeNoTema: (nome) => T.nomeNoTema(T.temaPorId(m.tema), nome) });
  }, ""));

  /** Antes da rolagem: a faixa do sucesso com custo vai na própria rolagem (só testes, nunca ataques). */
  function antesDaRolagem(rol) {
    if (rol && rol.tipo !== "ataque") rol.faixaCusto = faixaDeCusto();
    return rol;
  }

  /**
   * Depois de resolver um teste: sorteia o custo (sucesso por pouco) ou a complicação (falha de perícia) e aplica a parte
   * mecânica (ferimento leve, a ameaça que avança). Devolve { texto (para o Mestre), linhas (diário) }.
   */
  function depoisDaRolagem(ctx, f, rol, r2, rng = Math.random) {
    const saida = { texto: "", linhas: [] };
    if (!rol || rol.tipo === "ataque" || !r2) return saida;
    let item = null;
    if (r2.custo) item = sortear(CUSTOS, rng);
    else if (!r2.sucesso && !ehSalvaguarda(rol) && ligado("MESTRE_SUCESSO_COM_CUSTO")) item = sortear(COMPLICACOES, rng);
    if (!item) return saida;
    const m = lerMesa(ctx.codigo);
    const estado = estadoDe(m);
    let texto = item.texto;
    if (item.dano && f && f.pv > 1) {
      const v = Math.min(R.rolar(item.dano, false, rng).total, f.pv - 1);          // o custo nunca derruba ninguém
      if (v > 0) { f.pv -= v; salvarFicha(ctx.codigo, f); saida.linhas.push(`${f.nome} se machuca no esforço: ${v} de dano.`); texto += ` (${v} de dano, já aplicado pelo jogo)`; }
    }
    if (item.relogio) {
      const linha = marcar(relogioAberto(estado), item.relogio);
      if (linha) { saida.linhas.push(linha); gravar(ctx.codigo, estado); }
    }
    saida.texto = r2.custo
      ? `SUCESSO COM CUSTO: ${f?.nome || "o personagem"} consegue o que tentou, mas paga um preço — ${texto}. Narre o sucesso e o preço juntos, sem dizer "custo".`
      : `FALHA COM COMPLICAÇÃO: ${texto}. A história não para: mostre o que mudou e deixe outro caminho à vista.`;
    return saida;
  }

  /**
   * Depois de cada narração (chamado em aplicar, logo depois do arco e antes da memória):
   * relógios marcados pela IA, segredos revelados, boato usado, prisioneiros e o resumo do ato que terminou.
   */
  function aoNarrar(ctx, r, { combate = null } = {}) {
    if (!r || typeof r !== "object" || Array.isArray(r)) return;
    const m = lerMesa(ctx.codigo);
    if (!m || m.fase !== "jogo") return;
    const estado = estadoDe(m);
    const antes = JSON.stringify(estado);
    const linhas = [];
    // o relógio que completou na resposta anterior apareceu no contexto desta: a consequência foi narrada
    if (r.narracao) for (const x of estado.relogios) if (x.marcadas >= x.partes) x.avisado = true;
    const pedidos = objeto(r.relogios);
    if (pedidos && ligado("MESTRE_RELOGIOS")) {
      for (const [nome, v] of Object.entries(pedidos).slice(0, MAX_RELOGIOS)) {
        const delta = Math.max(-1, Math.min(2, Math.round(Number(v)) || 0));
        const linha = delta ? marcar(relogioPorNome(estado, nome), delta) : "";
        if (linha) linhas.push(linha);
      }
    }
    const arco = arcoDe(m);
    const total = Array.isArray(arco?.segredos) ? arco.segredos.length : 0;
    for (const n of Array.isArray(r.revelou) ? r.revelou.slice(0, 4) : []) {
      const i = Math.round(Number(n)) - 1;
      if (i >= 0 && i < total && !estado.revelados.includes(i)) estado.revelados.push(i);
    }
    if (estado.boato && r.narracao && !combate) {
      estado.boato.narr += 1;
      if (r.boato_usado === true || r.boato_usado === "true" || estado.boato.narr >= NARRACOES_DO_BOATO) estado.boato = null;
    }
    if (r.narracao && !combate && estado.prisioneiros.length) {
      for (const p of estado.prisioneiros) p.narr += 1;
      estado.prisioneiros = estado.prisioneiros.filter((p) => p.narr < NARRACOES_DO_PRISIONEIRO);
    }
    // o ato virou (ou a história acabou) nesta resposta: o resumo do ato que terminou fica guardado
    const atoAntes = M.numAto(ctx.mesa.ato), atoAgora = M.numAto(m.ato);
    const resumo = curto(typeof r.resumo === "string" && r.resumo.trim() ? r.resumo : ctx.mesa.resumo, 900);
    if (resumo && atoAgora > atoAntes) estado.resumosAtos[String(atoAntes)] = resumo;
    if (resumo && Number(m.arcoConcluido) && !Number(ctx.mesa.arcoConcluido)) estado.resumosAtos[String(atoAgora)] = resumo;
    if (linhas.length) registrar(ctx.codigo, ...linhas.map((t) => ({ tipo: "sys", texto: t })));
    if (JSON.stringify(estado) !== antes) gravar(ctx.codigo, estado);
  }

  /** O dia do jogo virou: cada ameaça anda uma parte e uma facção age longe do grupo (vira boato). */
  function aoVirarDia(codigo, rng = Math.random) {
    const m = lerMesa(codigo);
    if (!m || m.fase !== "jogo" || Number(m.arcoConcluido)) return;
    const estado = estadoDe(m);
    const linhas = [];
    if (ligado("MESTRE_RELOGIOS")) for (const x of estado.relogios) { const l = marcar(x, 1); if (l) linhas.push(l); }
    const arco = arcoDe(m);
    const faccoes = [...Object.keys(objeto(lerJson(m.mundo)?.reputacao) || {}), arco?.vilao?.nome ? `${arco.vilao.nome} e os seus` : ""].filter(Boolean);
    if (faccoes.length) estado.boato = { texto: `${sortear(faccoes, rng)} ${sortear(ACOES_DE_FACCAO, rng)}`, narr: 0 };
    if (linhas.length) registrar(codigo, ...linhas.map((t) => ({ tipo: "sys", texto: t })));
    gravar(codigo, estado);
  }

  /** O ritmo empurrou a mesa parada: a primeira ameaça aberta anda uma parte. */
  function aoEmpurrar(ctx) {
    if (!ligado("MESTRE_RELOGIOS")) return;
    const m = lerMesa(ctx.codigo);
    if (!m || m.fase !== "jogo") return;
    const estado = estadoDe(m);
    const linha = marcar(relogioAberto(estado), 1);
    if (!linha) return;
    registrar(ctx.codigo, { tipo: "sys", texto: linha });
    gravar(ctx.codigo, estado);
  }

  /** Fim do combate: quem se rendeu vira prisioneiro (o Mestre é avisado nas próximas narrações). */
  function aoFimDoCombate(ctx, combate) {
    const rendidos = (combate?.inimigos || []).filter((i) => i.rendeu).map((i) => i.nome);
    if (!rendidos.length) return;
    const m = lerMesa(ctx.codigo);
    if (!m) return;
    const estado = estadoDe(m);
    estado.prisioneiros = [...estado.prisioneiros, ...rendidos.map((nome) => ({ nome: curto(nome, 40), narr: 0 }))].slice(-3);
    gravar(ctx.codigo, estado);
  }

  /** Troca a fuga de sempre pela moral: destemidos, animais, líder caído, metade caída e rendição. */
  function comMoral(opcoes) {
    if (!ligado("MESTRE_MORAL") || !opcoes) return opcoes;
    const antiga = opcoes.foge;
    return { ...opcoes, foge: seguro("moral", (inimigo, c, alvos) => decidirMoral(inimigo, c, alvos, antiga), "") };
  }

  /** Mesa que vai para o app: o estado é segredo do Mestre. */
  function mesaPublica(mesa) { if (mesa) delete mesa.veterano; }
  /** Relógios para a TV (nome e partes). */
  const relogiosDaMesa = seguro("tv", (mesa) => (mesa?.fase === "jogo" ? relogiosPublicos(estadoDe({ ...lerMesa(mesa.codigo) })) : []), []);
  const aoReiniciar = (codigo) => salvarMesa(codigo, { veterano: null });

  return {
    antesDaRolagem,
    depoisDaRolagem: seguro("rolagem", depoisDaRolagem, { texto: "", linhas: [] }),
    aoNarrar: seguro("narrar", aoNarrar, undefined),
    aoVirarDia: seguro("dia", aoVirarDia, undefined),
    aoEmpurrar: seguro("empurrar", aoEmpurrar, undefined),
    aoFimDoCombate: seguro("fim do combate", aoFimDoCombate, undefined),
    comMoral, mesaPublica, relogiosDaMesa, aoReiniciar,
  };
}

module.exports = {
  instalar, CUSTOS, COMPLICACOES, ACOES_DE_FACCAO, FAIXA_DE_CUSTO, faixaDeCusto, reacaoDe, ajusteDaReputacao, decidirMoral, ehDestemido, ehAnimal, liderDe,
  verbetes, verbetesNoTexto, normalizarEstado, iniciar, marcar, relogioPorNome, blocoDoContexto, relogiosPublicos,
};
