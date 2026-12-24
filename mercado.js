/**
 * Mercado dos jogadores (leva 27): na mesma mesa, um jogador anuncia um item e outro compra com ouro.
 *   - Anunciar: o item sai do inventário e fica reservado no anúncio (não dá para usar nem vender duas vezes); cancelar devolve.
 *     O preço sugerido é o que a loja pagaria pelo item, e o app mostra ao lado quanto a loja cobra por ele (quando vende).
 *   - Comprar: tudo de uma vez no servidor (o ouro vai para quem vendeu e o item para quem comprou), com linha no diário
 *     e aviso no celular de quem vendeu, mesmo fora do jogo.
 *   - Só fora de combate (como a loja), no máximo 5 anúncios por jogador; item da história e item em uso não entram.
 * Guarda em `mesas.mercado` (lista de anúncios). Reiniciar a aventura devolve os itens anunciados aos donos.
 */
"use strict";

const MAX_ANUNCIOS = 5;
const MAX_PRECO = 99999;

function instalar(d) {
  const { app, db, authMw, mesaDoMembro, carregar, salvarMesa, salvarFicha, registrar, broadcast, erro, json, texto, agora, ocupada, NV, R, IU, push, idiomaDe } = d;
  try { db.exec("ALTER TABLE mesas ADD COLUMN mercado TEXT"); } catch (e) {}

  const ler = (codigo) => { const v = json(db.prepare("SELECT mercado FROM mesas WHERE codigo = ?").get(codigo)?.mercado); return Array.isArray(v) ? v : []; };
  const gravar = (codigo, lista) => salvarMesa(codigo, { mercado: lista.length ? lista : null });
  const idNovo = () => Math.random().toString(36).slice(2, 10);

  /** O item está em uso (arma na mão ou peça vestida) e é a última unidade? */
  function emUso(f, it) {
    if (it.qtd > 1) return false;
    return R.armasEquipadas(f).some((e) => R.chave(e.ataque.nome) === R.chave(it.nome))
      || Object.values(f.equipados || {}).some((n) => R.chave(n) === R.chave(it.nome));
  }
  /** Quanto a loja da vila cobra por este item (0 se ela não vende). */
  function precoNaLoja(f, it) {
    const l = NV.lojaDaFicha(f).find((x) => (it.joia ? x.item.joia === it.joia : R.chave(x.item.nome) === R.chave(it.nome)));
    return l ? l.preco : 0;
  }
  /** Por que este item não pode ser anunciado ("" = pode). */
  function motivoNaoAnuncia(f, it) {
    if (IU.daHistoria(it)) return `${it.nome} é um item da história: não dá para vender.`;
    if (emUso(f, it)) return `${it.nome} está em uso: troque ou tire antes de anunciar.`;
    return "";
  }

  /** Mesma conferência da loja: aventura em andamento, fora de combate, sem rolagem nem narração em curso. */
  function preparar(req, res) {
    const codigo = mesaDoMembro(req, res); if (!codigo) return null;
    const ctx = carregar(codigo, req.uid);
    const f = ctx.fichas[req.uid];
    if (!f) { erro(res, 400, "Crie seu personagem."); return null; }
    if (ctx.mesa.fase !== "jogo") { erro(res, 409, "A aventura ainda não começou."); return null; }
    if (ctx.mesa.combate) { erro(res, 409, "Em combate não dá: termine a luta primeiro."); return null; }
    if (ctx.mesa.rolagem) { erro(res, 409, "Há uma rolagem pendente."); return null; }
    if (ocupada(ctx.mesa)) { erro(res, 409, "Espere o Mestre terminar de narrar."); return null; }
    return { codigo, ctx, f };
  }

  const publico = (a, uid, idioma) => ({ id: a.id, vendedor: a.uid, nomeVendedor: a.nomeVendedor, meu: a.uid === uid, preco: a.preco, qtd: a.item.qtd,
    nome: NV.nomeNoIdioma(a.item.nome, idioma), item: a.item.nome, tipo: a.item.tipo, efeito: a.item.efeito || "", raridade: a.item.raridade || "comum",
    descricao: a.item.descricao || "", criadoEm: a.criadoEm });

  // ── Ver o mercado e o que eu posso anunciar ──
  app.get("/api/mesa/:codigo/mercado", authMw, (req, res) => {
    const codigo = mesaDoMembro(req, res); if (!codigo) return;
    const ctx = carregar(codigo, req.uid);
    const f = ctx.fichas[req.uid];
    const idioma = idiomaDe(req);
    const anuncios = ler(codigo);
    res.json({
      aberto: !!f && ctx.mesa.fase === "jogo" && !ctx.mesa.combate,
      ouro: f?.ouro || 0,
      maxAnuncios: MAX_ANUNCIOS,
      meus: anuncios.filter((a) => a.uid === req.uid).length,
      anuncios: anuncios.map((a) => publico(a, req.uid, idioma)),
      // o que dá para anunciar: o preço sugerido (o que a loja paga) e o que a loja cobra, como referência
      posso: (f?.inventario || []).map((it) => {
        const motivo = motivoNaoAnuncia(f, it);
        return { item: it.nome, nome: NV.nomeNoIdioma(it.nome, idioma), qtd: it.qtd, raridade: it.raridade || "comum",
          sugerido: Math.max(1, NV.valorDeVenda(it)), naLoja: precoNaLoja(f, it),
          ...(motivo ? { motivo, bloqueio: IU.daHistoria(it) ? "historia" : "emUso" } : {}) };
      }),
    });
  });

  // ── Anunciar ──
  app.post("/api/mercado/anunciar", authMw, (req, res) => {
    const p = preparar(req, res); if (!p) return;
    const { codigo, f } = p;
    const it = R.itemDaFicha(f, texto(req.body?.item, 40));
    if (!it) return erro(res, 409, "Você não tem esse item.");
    const motivo = motivoNaoAnuncia(f, it);
    if (motivo) return erro(res, 409, motivo);
    const pedido = Number(req.body?.qtd);
    const qtd = Number.isInteger(pedido) && pedido >= 1 ? Math.min(pedido, it.qtd) : 1;
    if (qtd >= it.qtd && emUso(f, { ...it, qtd: 1 })) return erro(res, 409, `${it.nome} está em uso: troque ou tire antes de anunciar.`);
    const preco = Number(req.body?.preco);
    if (!Number.isInteger(preco) || preco < 1 || preco > MAX_PRECO) return erro(res, 400, `O preço vai de 1 a ${MAX_PRECO} de ouro.`);
    const lista = ler(codigo);
    if (lista.filter((a) => a.uid === f.uid).length >= MAX_ANUNCIOS) return erro(res, 409, `Você já tem ${MAX_ANUNCIOS} anúncios: cancele um antes.`);
    const item = { ...it, qtd };
    it.qtd -= qtd;
    if (it.qtd <= 0) f.inventario = f.inventario.filter((x) => x !== it);
    f.equipamento = R.equipamentoDerivado(f.inventario);
    const a = { id: idNovo(), uid: f.uid, nomeVendedor: f.nome, item, preco, criadoEm: agora() };
    lista.push(a);
    gravar(codigo, lista);
    salvarFicha(codigo, f);
    registrar(codigo, { tipo: "sys", texto: `${f.nome} pôs à venda ${qtd > 1 ? `${qtd}× ` : ""}${item.nome} por ${preco} de ouro.` });
    broadcast(codigo, "ficha", { uid: f.uid });
    broadcast(codigo, "atualizar", {});
    res.json({ ok: true, anuncio: publico(a, f.uid, idiomaDe(req)) });
  });

  // ── Cancelar (o item volta ao inventário) ──
  app.post("/api/mercado/cancelar", authMw, (req, res) => {
    const p = preparar(req, res); if (!p) return;
    const { codigo, f } = p;
    const lista = ler(codigo);
    const a = lista.find((x) => x.id === String(req.body?.id || ""));
    if (!a) return erro(res, 409, "Esse anúncio já saiu do mercado.");
    if (a.uid !== f.uid) return erro(res, 403, "Só quem anunciou pode cancelar.");
    if (!NV.guardarItem(f, a.item, a.item.qtd || 1)) return erro(res, 409, "Seu inventário está cheio: libere espaço antes.");
    gravar(codigo, lista.filter((x) => x !== a));
    salvarFicha(codigo, f);
    registrar(codigo, { tipo: "sys", texto: `${f.nome} tirou ${a.item.nome} do mercado.` });
    broadcast(codigo, "ficha", { uid: f.uid });
    broadcast(codigo, "atualizar", {});
    res.json({ ok: true });
  });

  // ── Comprar: tudo de uma vez ──
  app.post("/api/mercado/comprar", authMw, (req, res) => {
    const p = preparar(req, res); if (!p) return;
    const { codigo, ctx, f } = p;
    const lista = ler(codigo);
    const a = lista.find((x) => x.id === String(req.body?.id || ""));
    if (!a) return erro(res, 409, "Esse anúncio já saiu do mercado.");
    if (a.uid === f.uid) return erro(res, 409, "Esse anúncio é seu: cancele em vez de comprar.");
    const vendedor = ctx.fichas[a.uid];
    if (!vendedor) { gravar(codigo, lista.filter((x) => x !== a)); return erro(res, 409, "Quem anunciou saiu da mesa: o anúncio saiu do mercado."); }
    if ((f.ouro || 0) < a.preco) return erro(res, 409, `Falta ouro: ${a.item.nome} custa ${a.preco}.`);
    if (!NV.guardarItem(f, a.item, a.item.qtd || 1)) return erro(res, 409, "Seu inventário está cheio: libere espaço antes.");
    f.ouro -= a.preco;
    vendedor.ouro = Math.min(MAX_PRECO, (vendedor.ouro || 0) + a.preco);
    gravar(codigo, lista.filter((x) => x !== a));
    salvarFicha(codigo, f);
    salvarFicha(codigo, vendedor);
    const qtd = a.item.qtd > 1 ? `${a.item.qtd}× ` : "";
    registrar(codigo, { tipo: "sys", ok: true, texto: `${f.nome} comprou ${qtd}${a.item.nome} de ${vendedor.nome} por ${a.preco} de ouro.` });
    broadcast(codigo, "ficha", { uid: f.uid });
    broadcast(codigo, "ficha", { uid: vendedor.uid });
    broadcast(codigo, "atualizar", {});
    push?.()?.avisar?.(codigo, vendedor.uid, {
      pt: { titulo: "Venda no mercado", texto: `${f.nome} comprou ${qtd}${a.item.nome} por ${a.preco} de ouro.` },
      en: { titulo: "Market sale", texto: `${f.nome} bought ${qtd}${NV.nomeNoIdioma(a.item.nome, "en")} for ${a.preco} gold.` },
    }, { tipo: "venda" });
    res.json({ ok: true, ouro: f.ouro });
  });

  /** Reiniciar a aventura: os itens anunciados voltam aos donos (se couberem). */
  function aoReiniciar(codigo) {
    const lista = ler(codigo);
    if (!lista.length) return;
    for (const a of lista) {
      const linha = db.prepare("SELECT dados FROM fichas WHERE codigo = ? AND uid = ?").get(codigo, a.uid);
      if (!linha) continue;
      const f = R.normalizarFicha(json(linha.dados), a.uid);
      if (NV.guardarItem(f, a.item, a.item.qtd || 1)) salvarFicha(codigo, f);
    }
    gravar(codigo, []);
  }

  return { aoReiniciar, ler };
}

module.exports = { instalar, MAX_ANUNCIOS, MAX_PRECO };
