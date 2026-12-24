/**
 * Presente de Natal (2026-12-24): quem estiver de pé quando o grupo vencer um combate em 24 ou 25/12
 * (horário de Brasília) ganha ouro e uma joia de forja rara (lapidada, tipo sorteado). Um presente por
 * conta por dia, em qualquer mesa: no máximo dois. Depois do dia 25 não faz nada, sem publicar de novo.
 *
 * PRESENTE_NATAL_DIAS troca os dias ("2026-12-24,2026-12-25"); "0" desliga.
 * Inventário cheio: a joia vira o valor dela em ouro, e o presente não se perde.
 */
"use strict";

const FJ = require("./forja");

const DIAS_PADRAO = ["2026-12-24", "2026-12-25"];
const OURO = 100;
const QUALIDADE = "lapidada";            // raridade "raro"
const FUSO_MS = -3 * 3600 * 1000;        // Brasília (sem horário de verão desde 2019)

/** "2026-12-24" do instante `ms` no horário de Brasília. */
const diaEmBrasilia = (ms) => new Date(ms + FUSO_MS).toISOString().slice(0, 10);

/** Os dias do presente pelo valor de PRESENTE_NATAL_DIAS (vazio = 24 e 25/12; "0" = nenhum). */
function diasDoPresente(env) {
  if (env === undefined || env === "") return DIAS_PADRAO;
  if (String(env).trim() === "0") return [];
  return String(env).split(",").map((s) => s.trim()).filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s));
}

/** Sorteia a joia do presente: "rubi:lapidada", "safira:lapidada"... */
function joiaSorteada(rng = Math.random) {
  const tipos = Object.keys(FJ.JOIAS);
  return `${tipos[Math.min(tipos.length - 1, Math.floor(rng() * tipos.length))]}:${QUALIDADE}`;
}

/** Guarda a joia no inventário (junta com uma igual). false = inventário cheio. */
function guardar(f, codigo) {
  const R = require("./regras");
  if (!Array.isArray(f.inventario)) f.inventario = [];
  const igual = f.inventario.find((x) => FJ.joiaDoItem(x) === codigo && x.nome === FJ.nomeDaJoia(...codigo.split(":")) && (x.qtd || 0) < R.MAX_QTD);
  if (igual) igual.qtd = (igual.qtd || 0) + 1;
  else if (f.inventario.length >= R.MAX_ITENS) return false;
  else f.inventario.push(FJ.itemDaJoia(codigo, 1));
  f.equipamento = R.equipamentoDerivado(f.inventario);
  return true;
}

/** Dá o presente a uma ficha (muda a ficha). Devolve a linha do diário. */
function presentear(f, rng = Math.random) {
  const codigo = joiaSorteada(rng);
  const j = FJ.joiaDoCodigo(codigo);
  if (guardar(f, codigo)) {
    f.ouro = Math.min(99999, (f.ouro || 0) + OURO);
    return { texto: `Presente de Natal para ${f.nome}: ${OURO} de ouro e ${j.nome}!`, joia: codigo, ouro: OURO };
  }
  const ouro = OURO + j.valor;
  f.ouro = Math.min(99999, (f.ouro || 0) + ouro);
  return { texto: `Presente de Natal para ${f.nome}: ${ouro} de ouro!`, joia: "", ouro };
}

function instalar({ db, registrar, salvarFicha, agora = Date.now, rng = Math.random, dias = () => diasDoPresente(process.env.PRESENTE_NATAL_DIAS) }) {
  db.exec("CREATE TABLE IF NOT EXISTS natal_presentes (uid TEXT NOT NULL, dia TEXT NOT NULL, codigo TEXT NOT NULL, criadoEm INTEGER NOT NULL, PRIMARY KEY (uid, dia))");
  const marcar = db.prepare("INSERT OR IGNORE INTO natal_presentes (uid, dia, codigo, criadoEm) VALUES (?, ?, ?, ?)");

  /** O grupo venceu: cada um de pé que ainda não ganhou hoje recebe o presente. */
  function aoVencer(codigo, vivos) {
    const t = agora();
    const dia = diaEmBrasilia(t);
    if (!dias().includes(dia)) return [];
    const dados = [];
    for (const f of vivos || []) {
      if (!f?.uid) continue;
      try {
        if (marcar.run(String(f.uid), dia, codigo, t).changes === 0) continue;   // já ganhou hoje (em qualquer mesa)
        const p = presentear(f, rng);
        salvarFicha(codigo, f);
        registrar(codigo, { tipo: "sys", ok: true, texto: p.texto });
        dados.push({ uid: f.uid, ...p });
      } catch (e) { console.error(`[natal] ${e.message}`); }
    }
    return dados;
  }
  return { aoVencer };
}

module.exports = { instalar, presentear, joiaSorteada, diaEmBrasilia, diasDoPresente, DIAS_PADRAO, OURO, QUALIDADE };
