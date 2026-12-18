/**
 * Simulador de balanceamento (leva 25): milhares de lutas por nível, do 1 ao 20, com um grupo de 4 personagens
 * montado pelas regras do jogo (normalizarFicha, catálogo de magias e técnicas, potência da forja e joias) e os
 * inimigos que o Mestre manda, escalados por regras.escalarEncontro.
 *
 *   node tool/simular-balanceamento.js [lutas por nível = 2000] [--antes]
 *
 * --antes: usa a escala antiga (fatorNivel parava no 8, sem o ajuste ao grupo) para comparar.
 * Dois Mestres: "copia" (manda números de nível 1, como o exemplo do prompt) e "segue" (soma os PV pedidos no
 * prompt: 8 × personagens × nível, com CA e ataque subindo um pouco).
 * O combate é uma versão simples do motor: cada um ataca na sua vez (d20 + bônus contra a CA; 20 é crítico, 1 erra),
 * conjuradores gastam a mana na melhor magia de dano (área pega 2 alvos), o Clérigo cura quem está com 1/3 da vida.
 * Não usa banco nem servidor.
 */
"use strict";

const R = require("../regras");
const C = require("../catalogo");
const B = require("../balanco");

const LUTAS = Number(process.argv.find((a) => /^\d+$/.test(a))) || 2000;
const ANTES = process.argv.includes("--antes");

const d = (n) => 1 + Math.floor(Math.random() * n);
const rolar = (expr, critico = false) => R.rolar(expr, critico).total;

/** Atributo principal: 16 no 1, +2 em cada nível de pontos (4, 8, 12...), até 20. */
const principal = (nivel) => Math.min(20, 16 + 2 * [4, 8, 12, 16, 19].filter((n) => n <= nivel).length);
const potencia = (nivel) => (nivel >= 16 ? 3 : nivel >= 10 ? 2 : nivel >= 4 ? 1 : 0);
const joia = (nivel) => (nivel >= 13 ? "rubi:perfeita" : nivel >= 9 ? "rubi:impecavel" : nivel >= 5 ? "rubi:lapidada" : nivel >= 3 ? "rubi:imperfeita" : "");
/** CA de armadura do personagem pela classe (o Mestre dá na criação) e +1 de equipamento a cada 5 níveis. */
const CA_BASE = { Guerreiro: 17, Clérigo: 16, Ladino: 14, Mago: 12, Artífice: 14, Monge: 15 };

function heroi(classe, nivel, i) {
  const p = principal(nivel);
  const atr = { Guerreiro: "for", Clérigo: "sab", Ladino: "des", Mago: "int", Artífice: "int", Monge: "des" }[classe];
  const at = { for: 10, des: 14, con: 14, int: 10, sab: 12, car: 8 };
  at[atr] = p;
  if (classe === "Monge") at.sab = 14;
  const prof = 2 + Math.floor((nivel - 1) / 4);
  const pot = potencia(nivel);
  const arma = { Guerreiro: ["Espada longa", "1d8", "for"], Clérigo: ["Maça", "1d6", "for"], Ladino: ["Rapieira", "1d8", "des"], Mago: ["Bordão", "1d6", "for"],
    Artífice: ["Pistola", "1d10", "des"], Monge: ["Manoplas", "1d4", "des"] }[classe];
  const m = R.mod(at[arma[2]]);
  const ataques = [{ nome: arma[0], bonus: prof + m + pot, dano: `${arma[1]}+${m + pot}`, alcance: classe === "Artífice" ? "distancia" : "corpo" }];
  if (classe === "Monge") ataques.unshift({ nome: "Golpe desarmado", bonus: 0, dano: "1d6" });
  for (const t of C.TECNICAS.filter((t) => t.classe === classe && t.nivelMinimo <= nivel && !t.util)) ataques.push({ nome: t.nome });
  const magias = R.CONJURADORES[classe] ? C.magiasDaClasse(classe, R.circuloMaximo(nivel)).map((x) => C.magiaParaFicha(x, nivel)) : [];
  const inventario = [{ nome: arma[0], qtd: 1, tipo: "equipamento", arma: { base: arma[0], bonus: pot, ...(joia(nivel) ? { joias: [joia(nivel)] } : {}) } }];
  const f = R.normalizarFicha({ nome: `${classe} ${i}`, raca: "Humano", classe, nivel, atributos: at, ca: CA_BASE[classe] + Math.floor(nivel / 5), ataques, magias, inventario }, `u${i}`);
  return f;
}

/** O que o Mestre manda para 4 personagens. */
function inimigosDoMestre(nivel, modo) {
  const base = [
    { nome: "Capanga", pv: 7, ca: 13, ataque: 4, dano: "1d6+2" },
    { nome: "Capanga", pv: 7, ca: 13, ataque: 4, dano: "1d6+2" },
    { nome: "Bruto", pv: 12, ca: 14, ataque: 5, dano: "1d8+3" },
    { nome: "Atirador", pv: 6, ca: 12, ataque: 4, dano: "1d6+1", alcance: "distancia" },
  ];
  if (modo === "copia") return base;
  const soma = base.reduce((s, i) => s + i.pv, 0), alvo = 8 * 4 * nivel;
  return base.map((i) => ({ ...i, pv: Math.round(i.pv * alvo / soma), ca: i.ca + Math.floor(nivel / 3), ataque: i.ataque + Math.floor(nivel / 3) }));
}

/** Escala antiga (até a leva 24), para comparar. */
function escalaAntiga(lista, nivel) {
  const n = Math.min(8, nivel);
  const f = n >= 8 ? { pv: 2.0, ca: 5, atk: 3, dano: 4 } : n >= 6 ? { pv: 1.8, ca: 4, atk: 2, dano: 3 } : n >= 4 ? { pv: 1.5, ca: 3, atk: 2, dano: 2 } : n >= 2 ? { pv: 1.25, ca: 2, atk: 1, dano: 1 } : { pv: 1, ca: 0, atk: 0, dano: 0 };
  const lista5 = R.escalarEncontro(lista, 4, 1);
  return lista5.map((i) => {
    const m = String(i.dano).match(/^(\d*)d(\d+)\s*([+-]\s*\d+)?$/i);
    const dn = m ? `${Math.max(1, parseInt(m[1] || "1", 10)) + (f.pv >= 1.5 ? 1 : 0)}d${m[2]}+${(m[3] ? parseInt(m[3].replace(/\s+/g, ""), 10) : 0) + f.dano}` : i.dano;
    return { ...i, pv: Math.round(i.pv * f.pv), ca: i.ca + f.ca, ataque: i.ataque + f.atk, dano: dn };
  });
}

function lutar(grupo, inimigos) {
  const pjs = grupo.map((f) => ({ f, pv: f.pvMax, mana: f.manaMax || 0, ca: B.poderDaFicha(f).ca }));
  const ini = inimigos.map((i) => ({ ...i, pvAtual: i.pv }));
  const est = { rodadas: 0, atkH: 0, acH: 0, atkI: 0, acI: 0 };
  const vivosI = () => ini.filter((i) => i.pvAtual > 0);
  const vivosP = () => pjs.filter((p) => p.pv > 0);
  const extras = (f) => B.media((f.inventario[0]?.arma?.joias || []).map((c) => require("../forja").joiaDoCodigo(c)?.dado).join("+"));
  while (vivosI().length && vivosP().length && est.rodadas < 20) {
    est.rodadas++;
    const ordem = [...pjs.map((p) => ({ p })), ...ini.map((i) => ({ i }))].sort(() => Math.random() - 0.5);
    for (const v of ordem) {
      if (!vivosI().length || !vivosP().length) break;
      if (v.p) {
        const p = v.p, f = p.f;
        if (p.pv <= 0) continue;
        // Clérigo cura quem está muito ferido
        const ferido = vivosP().find((x) => x.pv <= x.f.pvMax / 3);
        const cura = f.classe === "Clérigo" && ferido ? (f.magias || []).filter((m) => m.tipo === "cura" && m.custo <= p.mana).sort((a, b) => b.custo - a.custo)[0] : null;
        if (cura) { p.mana -= cura.custo; ferido.pv = Math.min(ferido.f.pvMax, ferido.pv + rolar(cura.efeito)); continue; }
        // melhor golpe: magia de dano que a mana paga (área pega 2) ou o melhor ataque
        let golpe = null;
        for (const a of f.ataques) if (a.dano && !a.utilidade) { const m = B.media(a.dano) + (a.nome === f.inventario[0]?.nome ? extras(f) : 0); if (!golpe || m > golpe.m) golpe = { m, bonus: a.bonus, dano: a.dano, extra: a.nome === f.inventario[0]?.nome }; }
        const atr = R.CONJURADORES[f.classe];
        if (atr) {
          const bonus = f.proficiencia + R.mod(f.atributos[atr]);
          for (const m of f.magias || []) {
            if (m.tipo !== "dano" || m.custo > p.mana) continue;
            const area = !!C.magiaDoCatalogo(m.nome)?.area;
            const mm = B.media(m.efeito) * (area ? Math.min(2, vivosI().length) : 1);
            if (mm > golpe.m * (m.custo ? 1.3 : 1)) golpe = { m: mm, bonus, dano: m.efeito, custo: m.custo, area };
          }
        }
        if (golpe.custo) p.mana -= golpe.custo;
        const alvo = vivosI().sort((a, b) => a.pvAtual - b.pvAtual)[0];
        const nat = d(20);
        est.atkH++;
        if (nat === 20 || (nat !== 1 && nat + golpe.bonus >= alvo.ca)) {
          est.acH++;
          let dano = rolar(golpe.dano, nat === 20) + (golpe.extra ? extras(f) : 0);
          alvo.pvAtual -= dano;
          if (golpe.area) { const outro = vivosI().find((x) => x !== alvo); if (outro) outro.pvAtual -= Math.random() < 0.4 ? Math.floor(dano / 2) : dano; }
        }
      } else {
        const i = v.i;
        if (i.pvAtual <= 0) continue;
        const alvo = vivosP()[Math.floor(Math.random() * vivosP().length)];
        const nat = d(20);
        est.atkI++;
        if (nat === 20 || (nat !== 1 && nat + i.ataque >= alvo.ca)) { est.acI++; alvo.pv -= rolar(i.dano, nat === 20); }
      }
    }
  }
  const pvAntes = pjs.reduce((s, p) => s + p.f.pvMax, 0);
  const pvDepois = pjs.reduce((s, p) => s + Math.max(0, p.pv), 0);
  return { ...est, vitoria: !vivosI().length && vivosP().length > 0, perdeu: 1 - pvDepois / pvAntes, caidos: pjs.filter((p) => p.pv <= 0).length };
}

const CLASSES = ["Guerreiro", "Mago", "Clérigo", "Ladino", "Artífice", "Monge"];
const pct = (x) => `${Math.round(x * 100)}%`.padStart(4);
console.log(`Simulação: ${LUTAS} lutas por nível, grupo de 4, ${ANTES ? "escala ANTIGA" : "escala da leva 25"}.`);
for (const modo of ["copia", "segue"]) {
  console.log(`\nMestre "${modo}" (${modo === "copia" ? "números de nível 1" : "PV somados = 8 × 4 × nível"})`);
  console.log("nível | rodadas | heróis acertam | inimigos acertam | vitórias | vida perdida | caídos");
  for (const nivel of [1, 2, 3, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20]) {
    const s = { rodadas: 0, atkH: 0, acH: 0, atkI: 0, acI: 0, v: 0, perdeu: 0, caidos: 0 };
    for (let k = 0; k < LUTAS; k++) {
      const grupo = [0, 1, 2, 3].map((j) => heroi(CLASSES[(k + j) % CLASSES.length], nivel, j));
      const base = inimigosDoMestre(nivel, modo);
      const lista = ANTES ? escalaAntiga(base, nivel) : R.escalarEncontro(base, 4, nivel, grupo);
      const r = lutar(grupo, lista);
      s.rodadas += r.rodadas; s.atkH += r.atkH; s.acH += r.acH; s.atkI += r.atkI; s.acI += r.acI; s.v += r.vitoria ? 1 : 0; s.perdeu += r.perdeu; s.caidos += r.caidos;
    }
    console.log(`${String(nivel).padStart(5)} | ${(s.rodadas / LUTAS).toFixed(1).padStart(7)} | ${pct(s.acH / s.atkH).padStart(14)} | ${pct(s.acI / s.atkI).padStart(16)} | ${pct(s.v / LUTAS).padStart(8)} | ${pct(s.perdeu / LUTAS).padStart(12)} | ${(s.caidos / LUTAS).toFixed(2).padStart(6)}`);
  }
}
