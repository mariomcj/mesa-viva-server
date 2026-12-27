/**
 * Catálogo de magias (Mago e Clérigo) e técnicas de combate (Guerreiro e Ladino).
 * Nomes mecânicos fixos, em português; o Mestre narra cada um no sabor do tema da mesa.
 *
 * Magia: { nome, classes, circulo (0 = truque, 1..5), tipo: "dano"|"cura"|"utilidade", efeito, alcance: "corpo"|"distancia"|"pessoal", area? (area.js), descricao }
 *   - custo de mana = 0 no truque, círculo + 1 nos demais;
 *   - truque de dano (escala: true) ganha dados nos níveis 5, 11 e 17 (como no D&D);
 *   - dano de magia não soma atributo; a cura já traz o bônus fixo na expressão.
 * Técnica: { nome, classe, nivelMinimo, atributo: "for"|"des", dano (sem o atributo), bonusExtra, alcance, descricao }
 *   - vira um ataque da ficha: bônus = proficiência + mod(atributo) + bonusExtra; dano = dano + mod(atributo).
 * Magia de teleporte (campo teleporte: { casas, visao, bonus }): depois de conjurar, o personagem escolhe a casa no mapa
 *   (até `casas` de distância, livre; com `visao`, só onde enxerga). `bonus`: é ação bônus (não gasta a ação do turno).
 * Arma (SRD 5.1): { nome, categoria: "simples"|"marcial", dano, alcance, props } — props: acuidade, leve, duasMaos,
 *   versatil (dado com as duas mãos), arremesso, pesada. Proficiência por classe em PROFICIENCIA_ARMAS.
 *
 * Equilíbrio (nível 1–20): dano médio por círculo perto do D&D 5e para um alvo (1º ~10, 2º ~14, 3º ~28,
 * 4º ~31, 5º ~36); a área de 3º círculo fica em 6d6 (~21, abaixo da Tempestade de Gelo do 4º), porque pega vários
 * inimigos e a força rolada costuma vencer a salvaguarda; técnicas crescem com o nível mínimo, sem passar o dano de uma magia do círculo equivalente.
 */
"use strict";

const AR = require("./area");

const MAGIAS = [
  // ── Mago (Inteligência) ──
  { nome: "Raio de Gelo", classes: ["Mago"], circulo: 0, tipo: "dano", efeito: "1d8", alcance: "distancia", escala: true, descricao: "Um raio gelado que fere e deixa o alvo mais lento." },
  { nome: "Toque Chocante", classes: ["Mago"], circulo: 0, tipo: "dano", efeito: "1d8", alcance: "corpo", escala: true, descricao: "Uma descarga elétrica na ponta dos dedos." },
  { nome: "Mãos Mágicas", classes: ["Mago"], circulo: 0, tipo: "utilidade", efeito: "", alcance: "distancia", util: { especial: "empurrar", casas: 2, alvo: "inimigo" }, resumo: "empurra um inimigo 2 casas (sem mapa: marcado, +2 para acertá-lo)", descricao: "Uma mão espectral que pega, empurra ou abre coisas leves à distância." },
  { nome: "Mísseis Mágicos", classes: ["Mago"], circulo: 1, tipo: "dano", efeito: "3d4+3", alcance: "distancia", descricao: "Três dardos de energia que buscam o alvo." },
  { nome: "Mãos Flamejantes", classes: ["Mago"], circulo: 1, tipo: "dano", efeito: "3d6", alcance: "corpo", area: { forma: "cone", tamanho: 3 }, descricao: "Um leque de chamas sai das mãos abertas e queima quem está à frente, até 3 casas." },
  { nome: "Escudo Arcano", classes: ["Mago"], circulo: 1, tipo: "utilidade", efeito: "", alcance: "pessoal", util: { alvo: "si", status: "escudo", turnos: 1 }, resumo: "+5 na CA até o seu próximo turno", descricao: "Uma barreira invisível que desvia golpes por um instante." },
  { nome: "Sono", classes: ["Mago"], circulo: 1, tipo: "utilidade", efeito: "", alcance: "distancia", util: { especial: "sono", alvo: "inimigo", dados: "5d8", raio: 2 }, resumo: "adormece inimigos até 2 casas do alvo que somem até 5d8 de vida (até 3 turnos ou até levarem dano)", descricao: "Uma névoa sonolenta que derruba criaturas fracas." },
  { nome: "Passos Longos", classes: ["Mago"], circulo: 1, tipo: "utilidade", efeito: "", alcance: "pessoal", util: { alvo: "si", status: "veloz", turnos: 5 }, resumo: "+2 casas de movimento pelo resto do combate", descricao: "Os passos ficam leves e rápidos por uma hora." },
  { nome: "Raio Ardente", classes: ["Mago"], circulo: 2, tipo: "dano", efeito: "4d6", alcance: "distancia", descricao: "Três feixes de fogo disparados de uma vez." },
  { nome: "Passo Nebuloso", classes: ["Mago"], circulo: 2, tipo: "utilidade", efeito: "", alcance: "pessoal", resumo: "teleporta até 6 casas (ação bônus)", teleporte: { casas: 6, visao: true, bonus: true }, descricao: "Some numa névoa prateada e reaparece até 6 casas adiante, num lugar que enxerga. Ação bônus." },
  { nome: "Visão das Sombras", classes: ["Mago"], circulo: 2, tipo: "utilidade", efeito: "", alcance: "pessoal", util: { alvo: "si", status: "focado", turnos: 3 }, resumo: "+2 para acertar e ignora cobertura por 3 turnos", descricao: "Enxerga no escuro como se fosse dia." },
  { nome: "Bola de Fogo", classes: ["Mago"], circulo: 3, tipo: "dano", efeito: "6d6", alcance: "distancia", area: { forma: "explosao", tamanho: 2 }, descricao: "Uma esfera de fogo que explode no alvo e queima quem está até 2 casas dele." },
  { nome: "Relâmpago", classes: ["Mago"], circulo: 3, tipo: "dano", efeito: "6d6", alcance: "distancia", area: { forma: "linha", tamanho: 12 }, descricao: "Um raio que atravessa o ar com um estrondo e fere todos na linha, até 12 casas." },
  { nome: "Contramágica", classes: ["Mago"], circulo: 3, tipo: "utilidade", efeito: "", alcance: "distancia", util: { especial: "contramagica", alvo: "inimigo", salva: "sab" }, resumo: "o alvo faz salvaguarda de Sabedoria: se falhar, perde a vez e as condições boas", descricao: "Desfaz uma magia que está sendo lançada." },
  { nome: "Tempestade de Gelo", classes: ["Mago"], circulo: 4, tipo: "dano", efeito: "2d8+4d6", alcance: "distancia", area: { forma: "explosao", tamanho: 2 }, descricao: "Granizo pesado despenca sobre o alvo e sobre quem está até 2 casas dele." },
  { nome: "Porta Dimensional", classes: ["Mago"], circulo: 4, tipo: "utilidade", efeito: "", alcance: "pessoal", resumo: "teleporta para qualquer casa livre do mapa", teleporte: { casas: 99, visao: false, bonus: false }, descricao: "Abre uma passagem para um lugar que se vê ou conhece: qualquer casa livre do mapa." },
  { nome: "Cone de Frio", classes: ["Mago"], circulo: 5, tipo: "dano", efeito: "8d8", alcance: "distancia", area: { forma: "cone", tamanho: 8, salva: "con" }, descricao: "Um sopro de frio cortante que congela tudo à frente, até 8 casas." },
  { nome: "Muralha de Pedra", classes: ["Mago"], circulo: 5, tipo: "utilidade", efeito: "", alcance: "distancia", util: { especial: "muralha", alvo: "inimigo", casas: 5, turnos: 3 }, resumo: "ergue no mapa uma parede de até 5 casas entre você e o alvo, por 3 rodadas (sem mapa: o grupo fica protegido)", descricao: "Ergue uma parede de pedra sólida." },

  // ── Clérigo (Sabedoria) ──
  { nome: "Chama Sagrada", classes: ["Clérigo"], circulo: 0, tipo: "dano", efeito: "1d8", alcance: "distancia", escala: true, descricao: "Uma luz que desce do alto e queima o alvo." },
  { nome: "Orientação", classes: ["Clérigo"], circulo: 0, tipo: "utilidade", efeito: "", alcance: "corpo", util: { alvo: "aliado", status: "orientado", turnos: 3 }, resumo: "+1d4 na próxima rolagem de um aliado", descricao: "Uma bênção rápida que ajuda um aliado na próxima tarefa." },
  { nome: "Curar Ferimentos Leves", classes: ["Clérigo"], circulo: 1, tipo: "cura", efeito: "1d8+3", alcance: "corpo", descricao: "Um toque que fecha cortes e alivia a dor." },
  { nome: "Palavra Curativa", classes: ["Clérigo"], circulo: 1, tipo: "cura", efeito: "1d4+3", alcance: "distancia", descricao: "Uma palavra de fé que cura um aliado à distância." },
  { nome: "Infligir Ferimentos", classes: ["Clérigo"], circulo: 1, tipo: "dano", efeito: "3d10", alcance: "corpo", descricao: "Um toque que abre feridas no inimigo." },
  { nome: "Bênção", classes: ["Clérigo"], circulo: 1, tipo: "utilidade", efeito: "", alcance: "distancia", util: { alvo: "aliados", status: "abencoado", turnos: 3, max: 3 }, resumo: "até 3 aliados ganham +1d4 nos ataques e salvaguardas por 3 turnos", descricao: "Os aliados se sentem mais firmes e certeiros." },
  { nome: "Arma Espiritual", classes: ["Clérigo"], circulo: 2, tipo: "dano", efeito: "2d8", alcance: "distancia", descricao: "Uma arma de luz que flutua e golpeia o inimigo." },
  { nome: "Oração Curativa", classes: ["Clérigo"], circulo: 2, tipo: "cura", efeito: "2d8+3", alcance: "distancia", descricao: "Uma prece curta que restaura as forças de um aliado." },
  { nome: "Restauração Menor", classes: ["Clérigo"], circulo: 2, tipo: "utilidade", efeito: "", alcance: "corpo", util: { especial: "restauracao", alvo: "aliado", cura: "1d4" }, resumo: "tira veneno, chamas, atordoamento, lentidão e prisão de um aliado e cura 1d4", descricao: "Tira um veneno, uma doença ou uma paralisia." },
  { nome: "Espíritos Guardiões", classes: ["Clérigo"], circulo: 3, tipo: "dano", efeito: "3d8+2d6", alcance: "corpo", area: { forma: "aura", tamanho: 2, salva: "sab" }, descricao: "Espíritos protetores ferem os inimigos até 2 casas de você." },
  { nome: "Revivificar", classes: ["Clérigo"], circulo: 3, tipo: "cura", efeito: "4d8+4", alcance: "corpo", descricao: "Traz de volta quem acabou de cair." },
  { nome: "Guardião da Fé", classes: ["Clérigo"], circulo: 4, tipo: "dano", efeito: "6d10", alcance: "distancia", descricao: "Um guardião espectral golpeia o inimigo." },
  { nome: "Curar Ferimentos Graves", classes: ["Clérigo"], circulo: 4, tipo: "cura", efeito: "4d8+6", alcance: "corpo", descricao: "Uma luz intensa que fecha feridas profundas." },
  { nome: "Coluna de Chamas", classes: ["Clérigo"], circulo: 5, tipo: "dano", efeito: "8d8", alcance: "distancia", area: { forma: "explosao", tamanho: 1 }, descricao: "Uma coluna de fogo sagrado desce do céu sobre o alvo e quem está ao lado dele." },
  { nome: "Cura Divina", classes: ["Clérigo"], circulo: 5, tipo: "cura", efeito: "6d8+8", alcance: "distancia", descricao: "Uma onda de luz que restaura quase toda a vida de um aliado." },

  // ── Artífice (Inteligência; leva 25) ──
  { nome: "Raio Faiscante", classes: ["Artífice"], circulo: 0, tipo: "dano", efeito: "1d8", alcance: "distancia", escala: true, elemento: "raio", descricao: "Uma faísca de energia disparada por um dispositivo." },
  { nome: "Engrenagem Protetora", classes: ["Artífice"], circulo: 0, tipo: "utilidade", efeito: "", alcance: "corpo", util: { alvo: "aliado", status: "protegido", turnos: 2 }, resumo: "um aliado ao lado fica protegido (+2 na CA) por 2 turnos", descricao: "Engrenagens giram em volta de um aliado e desviam os golpes." },
  { nome: "Infundir Arma", classes: ["Artífice"], circulo: 1, tipo: "utilidade", efeito: "", alcance: "corpo", util: { alvo: "aliado", status: "infundido", turnos: 3, elemento: "raio" }, resumo: "a arma de um aliado ao lado causa +1d6 de raio (de fogo no Alquimista) por 3 turnos", descricao: "Runas acendem na arma de um aliado e a carregam de energia." },
  { nome: "Granada Alquímica", classes: ["Artífice"], circulo: 1, tipo: "dano", efeito: "2d6", alcance: "distancia", elemento: "fogo", area: { forma: "explosao", tamanho: 1 }, aoAcertar: { status: "em_chamas", turnos: 2 }, descricao: "Um frasco que explode em fogo e deixa em chamas quem não se esquiva, até 1 casa do alvo." },
  { nome: "Reparo Arcano", classes: ["Artífice"], circulo: 1, tipo: "cura", efeito: "1d8", alcance: "corpo", curaAtributo: true, descricao: "Remendos e faíscas fecham ferimentos (cura 1d8 + Inteligência)." },
  { nome: "Rede de Aço", classes: ["Artífice"], circulo: 2, tipo: "utilidade", efeito: "", alcance: "distancia", util: { alvo: "inimigo", status: "preso", turnos: 2, salva: "for" }, resumo: "o alvo faz salvaguarda de Força: se falhar, fica preso (sem andar, −2 na CA) por 2 turnos", descricao: "Uma rede de fios de aço que se fecha sobre o inimigo." },
  { nome: "Bomba de Fumaça", classes: ["Artífice"], circulo: 2, tipo: "utilidade", efeito: "", alcance: "pessoal", util: { alvo: "aliados-perto", status: "oculto", turnos: 2, raio: 2 }, resumo: "você e os aliados até 2 casas ficam ocultos (−4 para acertá-los) por 2 turnos", descricao: "Uma nuvem espessa que esconde você e quem está perto." },
  { nome: "Canhão Arcano", classes: ["Artífice"], circulo: 3, tipo: "dano", efeito: "6d6", alcance: "distancia", elemento: "raio", area: { forma: "linha", tamanho: 8 }, descricao: "Um disparo de energia que atravessa a linha inteira, até 8 casas." },
  { nome: "Armadura Infundida", classes: ["Artífice"], circulo: 3, tipo: "utilidade", efeito: "", alcance: "corpo", util: { alvo: "aliado", status: "blindado", turnos: 5, elemento: "todos" }, resumo: "um aliado ao lado ganha +3 na CA e resistência a todos os elementos por 5 turnos", descricao: "Placas e runas cobrem um aliado como uma armadura viva." },
  { nome: "Míssil Teleguiado", classes: ["Artífice"], circulo: 4, tipo: "dano", efeito: "6d8", alcance: "distancia", descricao: "Um projétil que persegue o alvo e explode nele." },
  { nome: "Tempestade de Engrenagens", classes: ["Artífice"], circulo: 5, tipo: "dano", efeito: "8d6", alcance: "corpo", area: { forma: "aura", tamanho: 2 }, aoAcertar: { status: "lento", turnos: 2 }, descricao: "Engrenagens e lâminas giram à sua volta e ferem e atrasam os inimigos até 2 casas." },
];

const TECNICAS = [
  // ── Guerreiro (Força) ──
  { nome: "Golpe poderoso", classe: "Guerreiro", nivelMinimo: 2, atributo: "for", dano: "1d10", bonusExtra: 0, alcance: "corpo", descricao: "Um golpe com todo o peso do corpo." },
  { nome: "Arremesso de lança", classe: "Guerreiro", nivelMinimo: 2, atributo: "for", dano: "1d8", bonusExtra: 0, alcance: "distancia", descricao: "Arremessa uma arma com força e precisão." },
  { nome: "Investida", classe: "Guerreiro", nivelMinimo: 3, atributo: "for", dano: "1d8+2", bonusExtra: 1, alcance: "corpo", descricao: "Avança e golpeia com o impulso da corrida." },
  { nome: "Golpe giratório", classe: "Guerreiro", nivelMinimo: 5, atributo: "for", dano: "2d8", bonusExtra: 0, alcance: "corpo", area: { forma: "aura", tamanho: 1 }, descricao: "Um giro amplo que acerta o alvo e todos os inimigos colados em você." },
  { nome: "Golpe esmagador", classe: "Guerreiro", nivelMinimo: 7, atributo: "for", dano: "2d10+2", bonusExtra: 0, alcance: "corpo", descricao: "Um golpe que quebra escudos e ossos." },
  { nome: "Fúria do campeão", classe: "Guerreiro", nivelMinimo: 11, atributo: "for", dano: "3d10+2", bonusExtra: 1, alcance: "corpo", descricao: "Uma sequência de golpes de quem já venceu mil lutas." },
  { nome: "Golpe devastador", classe: "Guerreiro", nivelMinimo: 15, atributo: "for", dano: "4d10+4", bonusExtra: 2, alcance: "corpo", descricao: "Um único golpe que decide a batalha." },
  // ── Ladino (Destreza) ──
  { nome: "Ataque furtivo", classe: "Ladino", nivelMinimo: 2, atributo: "des", dano: "1d6+2d6", bonusExtra: 0, alcance: "corpo", descricao: "Arma leve no ponto fraco, quando o alvo se distrai." },
  { nome: "Tiro furtivo", classe: "Ladino", nivelMinimo: 3, atributo: "des", dano: "1d6+2d6", bonusExtra: 0, alcance: "distancia", descricao: "Um disparo certeiro das sombras." },
  { nome: "Golpe nas costas", classe: "Ladino", nivelMinimo: 5, atributo: "des", dano: "1d6+4d6", bonusExtra: 0, alcance: "corpo", descricao: "Aparece atrás do alvo e golpeia onde dói mais." },
  { nome: "Disparo preciso", classe: "Ladino", nivelMinimo: 7, atributo: "des", dano: "1d8+4d6", bonusExtra: 2, alcance: "distancia", descricao: "Mira com calma e acerta a fresta da armadura." },
  { nome: "Golpe mortal", classe: "Ladino", nivelMinimo: 11, atributo: "des", dano: "1d6+6d6", bonusExtra: 1, alcance: "corpo", descricao: "Um golpe silencioso que derruba quase qualquer um." },
  { nome: "Lâmina na sombra", classe: "Ladino", nivelMinimo: 15, atributo: "des", dano: "1d6+8d6", bonusExtra: 2, alcance: "corpo", descricao: "Some na sombra e reaparece com a lâmina no alvo." },
  // ── Monge (Destreza; leva 25). As de efeito (util) não têm dado: o servidor resolve sem rolagem ──
  { nome: "Rajada de Golpes", classe: "Monge", nivelMinimo: 2, atributo: "des", dano: "2d6", bonusExtra: 0, alcance: "corpo", desarmado: true, descricao: "Uma sequência rápida de socos e chutes." },
  { nome: "Passo do Vento", classe: "Monge", nivelMinimo: 2, atributo: "des", dano: "", bonusExtra: 0, alcance: "corpo", util: { especial: "deslocamento", casas: 3, bonus: true }, resumo: "+3 casas de movimento neste turno (ação bônus)", descricao: "Corre leve como o vento." },
  { nome: "Golpe Atordoante", classe: "Monge", nivelMinimo: 3, atributo: "des", dano: "1d8", bonusExtra: 0, alcance: "corpo", desarmado: true, aoAcertar: { status: "atordoado", turnos: 1, salva: "con" }, descricao: "Um golpe num ponto vital: o alvo faz salvaguarda de Constituição ou perde a vez." },
  { nome: "Defesa Paciente", classe: "Monge", nivelMinimo: 3, atributo: "des", dano: "", bonusExtra: 0, alcance: "corpo", util: { alvo: "si", status: "blindado", turnos: 1, bonus: true }, resumo: "+3 na CA até o seu próximo turno (ação bônus)", descricao: "Fica em guarda e desvia de tudo." },
  { nome: "Chute Giratório", classe: "Monge", nivelMinimo: 5, atributo: "des", dano: "2d6", bonusExtra: 0, alcance: "corpo", desarmado: true, area: { forma: "aura", tamanho: 1 }, descricao: "Um chute em giro que acerta o alvo e todos os inimigos colados em você." },
  { nome: "Mão Aberta", classe: "Monge", nivelMinimo: 7, atributo: "des", dano: "2d8", bonusExtra: 0, alcance: "corpo", desarmado: true, aoAcertar: { empurrar: 3 }, descricao: "Um golpe de palma que joga o alvo 3 casas para trás." },
  { nome: "Integridade Corporal", classe: "Monge", nivelMinimo: 9, atributo: "des", dano: "", bonusExtra: 0, alcance: "pessoal", util: { especial: "curar-se", dados: "2d8", atributo: "sab", umaVez: true }, resumo: "cura 2d8 + Sabedoria em você, uma vez por combate", descricao: "Respira fundo e fecha as próprias feridas." },
  { nome: "Palma do Dragão", classe: "Monge", nivelMinimo: 11, atributo: "des", dano: "3d10", bonusExtra: 1, alcance: "corpo", desarmado: true, descricao: "Um golpe de palma com a força de um dragão." },
  { nome: "Palma Vibrante", classe: "Monge", nivelMinimo: 15, atributo: "des", dano: "6d10", bonusExtra: 2, alcance: "corpo", desarmado: true, aoAcertar: { status: "atordoado", turnos: 1, salva: "con" }, descricao: "Uma vibração mortal: o alvo faz salvaguarda de Constituição ou perde a vez." },
];

/**
 * Armas do SRD 5.1 (dano sem o atributo). Arremesso não muda o alcance aqui: azagaia, lança e machadinha
 * ficam como corpo a corpo; dardo, funda, arcos e bestas são à distância.
 */
const ARMAS = [
  // ── Simples, corpo a corpo ──
  { nome: "Adaga", categoria: "simples", dano: "1d4", alcance: "corpo", props: ["acuidade", "leve", "arremesso"] },
  { nome: "Azagaia", categoria: "simples", dano: "1d6", alcance: "corpo", props: ["arremesso"] },
  { nome: "Bordão", categoria: "simples", dano: "1d6", alcance: "corpo", props: ["versatil"], versatil: "1d8" },
  { nome: "Clava", categoria: "simples", dano: "1d4", alcance: "corpo", props: ["leve"] },
  { nome: "Clava grande", categoria: "simples", dano: "1d8", alcance: "corpo", props: ["duasMaos"] },
  { nome: "Foice curta", categoria: "simples", dano: "1d4", alcance: "corpo", props: ["leve"] },
  { nome: "Lança", categoria: "simples", dano: "1d6", alcance: "corpo", props: ["arremesso", "versatil"], versatil: "1d8" },
  { nome: "Maça", categoria: "simples", dano: "1d6", alcance: "corpo", props: [] },
  { nome: "Machadinha", categoria: "simples", dano: "1d6", alcance: "corpo", props: ["leve", "arremesso"] },
  { nome: "Martelo leve", categoria: "simples", dano: "1d4", alcance: "corpo", props: ["leve", "arremesso"] },
  { nome: "Manoplas", categoria: "simples", dano: "1d4", alcance: "corpo", props: ["leve", "acuidade"] },          // leva 25 (no Monge, o dado marcial)
  // ── Simples, à distância ──
  { nome: "Arco curto", categoria: "simples", dano: "1d6", alcance: "distancia", props: ["duasMaos"] },
  { nome: "Besta leve", categoria: "simples", dano: "1d8", alcance: "distancia", props: ["duasMaos"] },
  { nome: "Dardo", categoria: "simples", dano: "1d4", alcance: "distancia", props: ["acuidade", "arremesso"] },
  { nome: "Funda", categoria: "simples", dano: "1d4", alcance: "distancia", props: [] },
  { nome: "Shuriken", categoria: "simples", dano: "1d4", alcance: "distancia", props: ["acuidade", "arremesso"] },   // leva 25
  // ── Marciais, corpo a corpo ──
  { nome: "Alabarda", categoria: "marcial", dano: "1d10", alcance: "corpo", props: ["pesada", "duasMaos"] },
  { nome: "Chicote", categoria: "marcial", dano: "1d4", alcance: "corpo", props: ["acuidade"] },
  { nome: "Cimitarra", categoria: "marcial", dano: "1d6", alcance: "corpo", props: ["acuidade", "leve"] },
  { nome: "Espada curta", categoria: "marcial", dano: "1d6", alcance: "corpo", props: ["acuidade", "leve"] },
  { nome: "Espada grande", categoria: "marcial", dano: "2d6", alcance: "corpo", props: ["pesada", "duasMaos"] },
  { nome: "Espada longa", categoria: "marcial", dano: "1d8", alcance: "corpo", props: ["versatil"], versatil: "1d10" },
  { nome: "Glaive", categoria: "marcial", dano: "1d10", alcance: "corpo", props: ["pesada", "duasMaos"] },
  { nome: "Maça estrela", categoria: "marcial", dano: "1d8", alcance: "corpo", props: [] },
  { nome: "Machado de batalha", categoria: "marcial", dano: "1d8", alcance: "corpo", props: ["versatil"], versatil: "1d10" },
  { nome: "Machado grande", categoria: "marcial", dano: "1d12", alcance: "corpo", props: ["pesada", "duasMaos"] },
  { nome: "Malho", categoria: "marcial", dano: "2d6", alcance: "corpo", props: ["pesada", "duasMaos"] },
  { nome: "Mangual", categoria: "marcial", dano: "1d8", alcance: "corpo", props: [] },
  { nome: "Martelo de guerra", categoria: "marcial", dano: "1d8", alcance: "corpo", props: ["versatil"], versatil: "1d10" },
  { nome: "Picareta de guerra", categoria: "marcial", dano: "1d8", alcance: "corpo", props: [] },
  { nome: "Pique", categoria: "marcial", dano: "1d10", alcance: "corpo", props: ["pesada", "duasMaos"] },
  { nome: "Rapieira", categoria: "marcial", dano: "1d8", alcance: "corpo", props: ["acuidade"] },
  { nome: "Tridente", categoria: "marcial", dano: "1d6", alcance: "corpo", props: ["arremesso", "versatil"], versatil: "1d8" },
  // ── Marciais, à distância ──
  { nome: "Arco longo", categoria: "marcial", dano: "1d8", alcance: "distancia", props: ["pesada", "duasMaos"] },
  { nome: "Besta de mão", categoria: "marcial", dano: "1d6", alcance: "distancia", props: ["leve"] },
  { nome: "Besta pesada", categoria: "marcial", dano: "1d10", alcance: "distancia", props: ["pesada", "duasMaos"] },
  // ── Armas de fogo (leva 25: Artífice e Guerreiro) ──
  { nome: "Pistola", categoria: "marcial", dano: "1d10", alcance: "distancia", props: ["recarga"] },
  { nome: "Mosquete", categoria: "marcial", dano: "1d12", alcance: "distancia", props: ["recarga", "duasMaos"] },
];

/** Proficiência em armas por classe (SRD 5.1): categorias inteiras e armas avulsas. */
const PROFICIENCIA_ARMAS = {
  Guerreiro: { categorias: ["simples", "marcial"], armas: [] },
  Clérigo: { categorias: ["simples"], armas: [] },
  Ladino: { categorias: ["simples"], armas: ["Besta de mão", "Espada longa", "Rapieira", "Espada curta"] },
  Mago: { categorias: [], armas: ["Adaga", "Dardo", "Funda", "Bordão", "Besta leve"] },
  Artífice: { categorias: ["simples"], armas: ["Pistola", "Mosquete", "Besta de mão"] },
  Monge: { categorias: ["simples"], armas: ["Espada curta"] },
};

/** Nomes comuns que as fichas já usam para as armas do catálogo (o Mestre e o ataque padrão da classe). */
const APELIDOS_ARMAS = {
  cajado: "Bordão", "bastao": "Bordão", martelo: "Martelo leve", arco: "Arco curto", besta: "Besta leve", espada: "Espada longa",
  machado: "Machado de batalha", faca: "Adaga", punhal: "Adaga", "lanca curta": "Lança", "machado de mao": "Machadinha",
  "espada bastarda": "Espada longa", "montante": "Espada grande", "estilingue": "Funda", "arco composto": "Arco longo",
  manopla: "Manoplas", "soqueira": "Manoplas", "estrela ninja": "Shuriken", "garrucha": "Pistola", "bacamarte": "Mosquete", "arcabuz": "Mosquete",
};

/** Compara nomes sem diferenciar maiúsculas, acentos e espaços extras (igual a regras.chave). */
const chave = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

const custoDe = (circulo) => (circulo > 0 ? circulo + 1 : 0);

/** Expressão do truque de dano no nível (mais um dado nos níveis 5, 11 e 17). */
function efeitoNoNivel(m, nivel) {
  if (!m.escala) return m.efeito;
  const vezes = 1 + (nivel >= 5) + (nivel >= 11) + (nivel >= 17);
  return m.efeito.replace(/^(\d+)d/, (_, n) => `${Number(n) * vezes}d`);
}

function magiaDoCatalogo(nome) {
  const k = chave(nome);
  return k ? MAGIAS.find((m) => chave(m.nome) === k) || null : null;
}
function tecnicaDoCatalogo(nome) {
  const k = chave(nome);
  return k ? TECNICAS.find((t) => chave(t.nome) === k) || null : null;
}

/** A magia como fica na ficha (formato do contrato), no nível do personagem. `resumo`: o efeito em poucas palavras (leva 25). */
function magiaParaFicha(m, nivel = 1, descricao = "") {
  return { nome: m.nome, circulo: m.circulo, tipo: m.tipo, efeito: efeitoNoNivel(m, nivel), alcance: m.alcance, custo: custoDe(m.circulo), descricao: descricao || m.descricao,
    ...(m.teleporte ? { teleporte: { ...m.teleporte } } : {}), ...(m.resumo ? { resumo: m.resumo } : {}), ...(m.elemento ? { elemento: m.elemento } : {}) };
}

function armaDoCatalogo(nome) {
  const k = chave(nome);
  return k ? ARMAS.find((a) => chave(a.nome) === k) || null : null;
}
/** A arma do catálogo que um ataque da ficha representa (nome exato ou apelido comum), ou null (técnica, magia, golpe de escudo...). */
function armaDoAtaque(nome) {
  const exata = armaDoCatalogo(nome);
  if (exata) return exata;
  const apelido = APELIDOS_ARMAS[chave(nome)];
  return apelido ? armaDoCatalogo(apelido) : null;
}
function proficienteEmArma(classe, arma) {
  const p = PROFICIENCIA_ARMAS[classe];
  if (!p || !arma) return false;
  return p.categorias.includes(arma.categoria) || p.armas.some((n) => chave(n) === chave(arma.nome));
}
const armasDaClasse = (classe) => ARMAS.filter((a) => proficienteEmArma(classe, a));

const magiasDaClasse = (classe, circuloMax) => MAGIAS.filter((m) => m.classes.includes(classe) && m.circulo <= circuloMax);
const tecnicasDaClasse = (classe, nivel) => TECNICAS.filter((t) => t.classe === classe && t.nivelMinimo <= nivel);

/**
 * Combate tático: a área de cada magia e técnica, pelo nome mecânico ({ forma, tamanho, alcance, magia }).
 * O app desenha a prévia; nas magias, a área mira uma casa e todos salvam; nas técnicas, o alvo leva o ataque.
 * `salva`: o atributo da salvaguarda; `corte`: a abertura do cone (o app sem o campo faz a conta antiga, mais larga).
 */
const doApp = (area) => ({ forma: area.forma, tamanho: area.tamanho, ...(area.forma === "cone" ? { corte: AR.CORTE_CONE } : {}) });
const AREAS = Object.freeze(Object.fromEntries([
  ...MAGIAS.filter((m) => m.area).map((m) => [m.nome, { ...doApp(m.area), alcance: m.alcance === "distancia" ? "distancia" : "corpo", magia: true, salva: AR.atributoDaSalva(m.area) }]),
  ...TECNICAS.filter((t) => t.area).map((t) => [t.nome, { forma: t.area.forma, tamanho: t.area.tamanho, alcance: t.alcance === "distancia" ? "distancia" : "corpo", magia: false }]),
]));
/**
 * Áreas das magias de utilidade que miram uma casa (0.2.30: Sono). Vão num campo à parte (`mesa.areasUteis`): o app
 * antigo continua escolhendo um inimigo como alvo. `grupo: false`: não pega aliados.
 */
const AREAS_UTEIS = Object.freeze(Object.fromEntries(MAGIAS.filter((m) => m.util?.especial === "sono")
  .map((m) => [m.nome, { forma: "explosao", tamanho: m.util.raio || 2, alcance: "distancia", magia: true, salva: "", grupo: false, efeito: "sono", dados: m.util.dados }])));

module.exports = {
  AREAS_UTEIS, AREAS, MAGIAS, TECNICAS, ARMAS, PROFICIENCIA_ARMAS, custoDe, efeitoNoNivel, magiaDoCatalogo, tecnicaDoCatalogo, magiaParaFicha, magiasDaClasse, tecnicasDaClasse,
  armaDoCatalogo, armaDoAtaque, proficienteEmArma, armasDaClasse,
};
