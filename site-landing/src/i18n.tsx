import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type Lang = 'pt' | 'en'

const pt = {
  meta: {
    title: 'Mesa Viva — o RPG de mesa em que a IA é o mestre',
    description:
      'RPG de mesa para Android em que uma IA é o mestre: narra em voz alta, reage às suas escolhas e conduz os combates. Jogue sozinho ou com os amigos, cada um no próprio celular. 3 créditos grátis para começar.',
  },
  skip: 'Pular para o conteúdo',
  nav: {
    master: 'A IA mestre',
    how: 'Como funciona',
    friends: 'Com amigos',
    features: 'Recursos',
    trailer: 'Trailer',
    download: 'Baixar',
    langLabel: 'Idioma',
    menu: 'Abrir menu',
    close: 'Fechar menu',
  },
  loading: 'Acendendo as velas…',
  play: { cta: 'Baixar no Google Play', small: 'Disponível no', store: 'Google Play' },
  hero: {
    eyebrow: 'RPG de mesa · Android',
    title: 'Mesa Viva',
    subtitle: 'O RPG de mesa em que a IA é o mestre',
    lead: 'Diga o que o seu herói faz. O Mestre narra em voz alta, rola os dados com você e conduz a história. Sozinho ou com os amigos, cada um no próprio celular.',
    trailer: 'Ver o trailer',
    note: 'Grátis para baixar · 3 créditos de boas-vindas',
    scroll: 'Role para lançar o dado',
    critTitle: '20 crítico!',
    critText: 'A aventura começa.',
    diceAlt: 'Um d20 dourado com runas brilhantes',
  },
  master: {
    eyebrow: 'A IA mestre',
    title: 'Um mestre que escuta, narra e nunca se cansa',
    text: 'O Mestre conta a história em voz alta, como numa mesa de verdade. Ele reage a cada escolha, lembra do que o grupo já fez e conduz os combates rodada a rodada.',
    points: [
      'Narração por voz, em português ou inglês',
      'Responde ao que você fala ou digita',
      'Combates com as regras clássicas do d20',
    ],
    chatTitle: 'A Cripta Esquecida',
    chatLive: 'Mestre narrando',
    master: 'Mestre',
    player: 'Lyra',
    chat: [
      { who: 'm', text: 'A porta da cripta range. Lá dentro, algo respira no escuro.' },
      { who: 'p', text: 'Acendo a tocha e entro com a espada na mão.' },
      { who: 'm', text: 'Faça um teste de Percepção.' },
      { who: 'p', text: 'd20 → 17' },
      { who: 'm', text: 'Você vê dois olhos vermelhos… e eles veem você. Role a iniciativa!' },
    ] as { who: 'm' | 'p'; text: string }[],
    phoneAlt: 'Celular mostrando a conversa entre a jogadora Lyra e o Mestre',
  },
  how: {
    eyebrow: 'Como funciona',
    title: 'Do celular à aventura em quatro passos',
    steps: [
      { title: 'Crie a ficha', text: 'Diga quem é o seu herói e a IA monta a ficha com você: raça, classe, atributos e história.' },
      { title: 'Fale a ação', text: 'Aperte o microfone e diga o que o personagem faz. Se preferir, digite.' },
      { title: 'Role o dado', text: 'Role o d20 no app ou jogue os seus dados de verdade e conte o resultado ao Mestre.' },
      { title: 'Viva a história', text: 'O Mestre narra o que acontece, e cada escolha muda o caminho.' },
    ],
    step: 'Passo',
  },
  friends: {
    eyebrow: 'Jogue com amigos',
    title: 'Cada um no seu celular, todos na mesma mesa',
    text: 'Crie uma mesa e mande o código. Os amigos entram pelo próprio celular, na mesma sala ou em outra cidade. E se hoje não tem grupo, o Mestre joga só para você.',
    chips: ['Junto ou à distância', 'Sozinho ou em grupo', 'O grupo vota nas encruzilhadas'],
    tvTitle: 'O mapa de combate na TV',
    tvText: 'Projete a mesa na TV: o mapa, os dados e a narração aparecem na tela grande para todo mundo ver.',
    sceneAlt: 'Celulares em volta de uma mesa, ligados por linhas de luz, e uma TV com o mapa de combate',
  },
  features: {
    eyebrow: 'Recursos',
    title: 'Tudo o que uma boa mesa precisa',
    items: [
      { icon: 'voice', title: 'Narração por voz', text: 'O Mestre fala em voz alta e dá vida a cada personagem do mundo.' },
      { icon: 'sheet', title: 'Ficha com IA', text: 'Monte o personagem conversando, sem precisar decorar regras.' },
      { icon: 'dice', title: 'Dados reais ou no app', text: 'Role na tela ou use os seus dados e informe o resultado.' },
      { icon: 'map', title: 'Mapa de combate', text: 'Veja aliados e inimigos no mapa e projete tudo na TV.' },
      { icon: 'lang', title: 'Português e inglês', text: 'Jogue no seu idioma. O Mestre narra na mesma língua.' },
      { icon: 'solo', title: 'Jogue sozinho', text: 'Sem grupo hoje? O Mestre conduz uma aventura só para você.' },
    ],
  },
  trailer: {
    eyebrow: 'Trailer',
    title: 'Veja uma sessão de verdade',
    play: 'Assistir ao trailer',
    soon: 'Trailer em breve',
    note: 'O vídeo do YouTube só carrega quando você clica.',
    frameTitle: 'Trailer do Mesa Viva no YouTube',
  },
  final: {
    title: 'Comece com 3 créditos grátis',
    text: 'Toda conta nova ganha 3 créditos de boas-vindas, o suficiente para algumas horas de jogo. Chame os amigos e puxe uma cadeira.',
    apk: 'Prefere instalar direto? Baixar o APK',
  },
  footer: {
    tagline: 'O RPG de mesa em que a IA é o mestre.',
    social: 'Redes sociais',
    privacy: 'Política de privacidade',
    deleteAccount: 'Excluir conta',
    contact: 'Contato',
    rights: 'Todos os direitos reservados.',
    playNote: 'Google Play é marca da Google LLC.',
  },
}

export type Dict = typeof pt

const en: Dict = {
  meta: {
    title: 'Mesa Viva — the tabletop RPG where AI is the game master',
    description:
      'A tabletop RPG for Android where an AI is the game master: it narrates out loud, reacts to your choices and runs the fights. Play solo or with friends, each on their own phone. 3 free credits to start.',
  },
  skip: 'Skip to content',
  nav: {
    master: 'The AI master',
    how: 'How it works',
    friends: 'With friends',
    features: 'Features',
    trailer: 'Trailer',
    download: 'Download',
    langLabel: 'Language',
    menu: 'Open menu',
    close: 'Close menu',
  },
  loading: 'Lighting the candles…',
  play: { cta: 'Get it on Google Play', small: 'Get it on', store: 'Google Play' },
  hero: {
    eyebrow: 'Tabletop RPG · Android',
    title: 'Mesa Viva',
    subtitle: 'The tabletop RPG where AI is the game master',
    lead: 'Say what your hero does. The Game Master narrates out loud, rolls the dice with you and runs the story. Solo or with friends, each on their own phone.',
    trailer: 'Watch the trailer',
    note: 'Free to download · 3 welcome credits',
    scroll: 'Scroll to roll the die',
    critTitle: 'Critical 20!',
    critText: 'The adventure begins.',
    diceAlt: 'A golden d20 with glowing runes',
  },
  master: {
    eyebrow: 'The AI master',
    title: 'A master who listens, narrates and never gets tired',
    text: 'The Game Master tells the story out loud, just like at a real table. It reacts to every choice, remembers what the party has done and runs combat round by round.',
    points: ['Voice narration, in English or Portuguese', 'Answers what you say or type', 'Combat with classic d20 rules'],
    chatTitle: 'The Forgotten Crypt',
    chatLive: 'Master narrating',
    master: 'Master',
    player: 'Lyra',
    chat: [
      { who: 'm', text: 'The crypt door creaks. Inside, something breathes in the dark.' },
      { who: 'p', text: 'I light the torch and step in, sword in hand.' },
      { who: 'm', text: 'Make a Perception check.' },
      { who: 'p', text: 'd20 → 17' },
      { who: 'm', text: 'You see two red eyes… and they see you. Roll initiative!' },
    ],
    phoneAlt: 'A phone showing the chat between the player Lyra and the Game Master',
  },
  how: {
    eyebrow: 'How it works',
    title: 'From your phone to the adventure in four steps',
    steps: [
      { title: 'Create your sheet', text: 'Tell the AI who your hero is and it builds the sheet with you: race, class, stats and backstory.' },
      { title: 'Say your action', text: 'Tap the mic and say what your character does. Or type it, if you prefer.' },
      { title: 'Roll the die', text: 'Roll the d20 in the app or throw your real dice and tell the Master the result.' },
      { title: 'Live the story', text: 'The Master narrates what happens, and every choice changes the path.' },
    ],
    step: 'Step',
  },
  friends: {
    eyebrow: 'Play with friends',
    title: 'Everyone on their own phone, all at the same table',
    text: 'Create a table and share the code. Friends join from their own phones, in the same room or in another city. No party tonight? The Master runs a game just for you.',
    chips: ['Together or remote', 'Solo or in a group', 'The party votes at crossroads'],
    tvTitle: 'The combat map on your TV',
    tvText: 'Cast the table to your TV: the map, the dice and the narration show up on the big screen for everyone.',
    sceneAlt: 'Phones around a table, linked by beams of light, and a TV showing the combat map',
  },
  features: {
    eyebrow: 'Features',
    title: 'Everything a good table needs',
    items: [
      { icon: 'voice', title: 'Voice narration', text: 'The Master speaks out loud and brings every character to life.' },
      { icon: 'sheet', title: 'AI character sheet', text: 'Build your character by talking, no rulebook required.' },
      { icon: 'dice', title: 'Real or in-app dice', text: 'Roll on screen or use your own dice and enter the result.' },
      { icon: 'map', title: 'Combat map', text: 'See allies and enemies on the map and cast it to the TV.' },
      { icon: 'lang', title: 'English and Portuguese', text: 'Play in your language. The Master narrates in it too.' },
      { icon: 'solo', title: 'Play solo', text: 'No party tonight? The Master runs an adventure just for you.' },
    ],
  },
  trailer: {
    eyebrow: 'Trailer',
    title: 'Watch a real session',
    play: 'Play the trailer',
    soon: 'Trailer coming soon',
    note: 'The YouTube video only loads when you click.',
    frameTitle: 'Mesa Viva trailer on YouTube',
  },
  final: {
    title: 'Start with 3 free credits',
    text: 'Every new account gets 3 welcome credits, enough for a few hours of play. Call your friends and pull up a chair.',
    apk: 'Rather install it directly? Download the APK',
  },
  footer: {
    tagline: 'The tabletop RPG where AI is the game master.',
    social: 'Social media',
    privacy: 'Privacy policy',
    deleteAccount: 'Delete account',
    contact: 'Contact',
    rights: 'All rights reserved.',
    playNote: 'Google Play is a trademark of Google LLC.',
  },
}

const dicts: Record<Lang, Dict> = { pt, en }

function detectLang(): Lang {
  try {
    const q = new URLSearchParams(location.search).get('lang')
    if (q === 'en' || q === 'pt') return q
    const saved = localStorage.getItem('mv-lang')
    if (saved === 'en' || saved === 'pt') return saved
  } catch {
    /* sem acesso ao armazenamento */
  }
  return (navigator.language || 'pt').toLowerCase().startsWith('pt') ? 'pt' : 'en'
}

type Ctx = { lang: Lang; t: Dict; setLang: (l: Lang) => void }
const I18nContext = createContext<Ctx | null>(null)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(detectLang)

  useEffect(() => {
    const t = dicts[lang]
    document.documentElement.lang = lang === 'pt' ? 'pt-BR' : 'en'
    document.title = t.meta.title
    document.querySelector('meta[name="description"]')?.setAttribute('content', t.meta.description)
  }, [lang])

  const value = useMemo<Ctx>(
    () => ({
      lang,
      t: dicts[lang],
      setLang: (l) => {
        setLangState(l)
        try {
          localStorage.setItem('mv-lang', l)
        } catch {
          /* ignora */
        }
      },
    }),
    [lang],
  )
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const c = useContext(I18nContext)
  if (!c) throw new Error('useI18n fora do I18nProvider')
  return c
}
