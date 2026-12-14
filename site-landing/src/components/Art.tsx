import type { Dict } from '../i18n'

/** d20 desenhado em SVG: imagem estática (movimento reduzido) e base do carregamento. */
export function D20Art({ className = '', label, glow = true }: { className?: string; label?: string; glow?: boolean }) {
  const R = 100
  const hex = [0, 1, 2, 3, 4, 5].map((i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 3
    return [Math.cos(a) * R, Math.sin(a) * R]
  })
  const tri = [
    [0, -52],
    [-56, 42],
    [56, 42],
  ]
  const pts = (p: number[][]) => p.map((v) => v.join(',')).join(' ')
  const links: [number[], number[]][] = [
    [hex[0], tri[0]],
    [hex[1], tri[0]],
    [hex[5], tri[0]],
    [hex[1], tri[2]],
    [hex[2], tri[2]],
    [hex[3], tri[2]],
    [hex[3], tri[1]],
    [hex[4], tri[1]],
    [hex[5], tri[1]],
  ]
  return (
    <svg viewBox="-130 -130 260 260" className={`block h-auto w-full ${className}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <defs>
        <linearGradient id="d20f" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7a4a26" />
          <stop offset="0.55" stopColor="#3a2214" />
          <stop offset="1" stopColor="#1a0f08" />
        </linearGradient>
        <linearGradient id="d20c" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9a6234" />
          <stop offset="1" stopColor="#4a2c18" />
        </linearGradient>
        <radialGradient id="d20g">
          <stop offset="0" stopColor="#FF6A1A" stopOpacity="0.55" />
          <stop offset="1" stopColor="#FF6A1A" stopOpacity="0" />
        </radialGradient>
        <filter id="d20b" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {glow && <circle r="128" fill="url(#d20g)" />}
      <polygon points={pts(hex)} fill="url(#d20f)" stroke="#FFB060" strokeWidth="2" strokeLinejoin="round" />
      <polygon points={pts(tri)} fill="url(#d20c)" stroke="#FFB060" strokeWidth="2" strokeLinejoin="round" />
      <g stroke="#FFB060" strokeOpacity="0.7" strokeWidth="1.6">
        {links.map(([a, b], i) => (
          <line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
        ))}
      </g>
      <text x="0" y="22" textAnchor="middle" fontFamily="Cinzel, Georgia, serif" fontWeight="700" fontSize="44" fill="#FFE7B0" filter="url(#d20b)">
        20
      </text>
    </svg>
  )
}

/** Carregamento elegante: o d20 girando devagar e a frase das velas. */
export function D20Loader({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-4 text-cinza" role="status" aria-live="polite">
      <div className="size-16 [animation:girar_6s_linear_infinite]">
        <D20Art glow={false} />
      </div>
      <span className="font-titulo text-xs tracking-[0.3em] uppercase">{text}</span>
    </div>
  )
}

/** Celular em CSS com a conversa: imagem estática da seção da IA mestre. */
export function PhoneMock({ t }: { t: Dict }) {
  return (
    <div role="img" aria-label={t.master.phoneAlt} className="relative mx-auto w-[min(17rem,70vw)] rounded-[2.2rem] border border-white/10 bg-[#1a1410] p-2.5 shadow-[0_30px_80px_-20px_rgba(91,140,255,0.45)]">
      <div className="overflow-hidden rounded-[1.7rem] bg-gradient-to-b from-[#1a0f0a] to-noite">
        <div className="bg-arcano/60 px-5 py-4">
          <p className="font-titulo text-sm font-bold text-ouro">{t.master.chatTitle}</p>
          <p className="mt-1 flex items-center gap-2 text-[0.7rem] text-[#b9c8ff]">
            <span className="size-2 rounded-full bg-azul" /> {t.master.chatLive}
          </p>
        </div>
        <ul className="space-y-3 px-4 py-4 text-[0.78rem] leading-snug">
          {t.master.chat.map((m, i) => (
            <li key={i} className={m.who === 'm' ? 'mr-8' : 'ml-8 text-right'}>
              <span className={`text-[0.65rem] font-semibold ${m.who === 'm' ? 'text-[#8fb0ff]' : 'text-[#ffb27a]'}`}>{m.who === 'm' ? t.master.master : t.master.player}</span>
              <p className={`mt-1 inline-block rounded-2xl border px-3 py-2 text-left ${m.who === 'm' ? 'border-azul/50 bg-arcano' : 'border-brasa/50 bg-[#6e2d0c]'}`}>{m.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

/** Mesa com celulares e TV em SVG: imagem estática da seção de amigos. */
export function TableArt({ label }: { label: string }) {
  const phones = [0, 1, 2, 3].map((i) => {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4
    return [Math.cos(a) * 150, Math.sin(a) * 62 + 40]
  })
  const colors = ['#FF6A1A', '#E8B04A', '#5B8CFF', '#b07cff']
  return (
    <svg viewBox="-220 -170 440 300" className="h-auto w-full" role="img" aria-label={label}>
      <rect x="-110" y="-160" width="220" height="124" rx="8" fill="#120d0a" stroke="#5B8CFF" strokeOpacity="0.5" />
      <g opacity="0.8">
        {Array.from({ length: 11 }, (_, i) => (
          <line key={'v' + i} x1={-100 + i * 20} y1="-150" x2={-100 + i * 20} y2="-46" stroke="#E8B04A" strokeOpacity="0.2" />
        ))}
        {Array.from({ length: 6 }, (_, i) => (
          <line key={'h' + i} x1="-100" y1={-150 + i * 20} x2="100" y2={-150 + i * 20} stroke="#E8B04A" strokeOpacity="0.2" />
        ))}
        <circle cx="-50" cy="-80" r="7" fill="#FF6A1A" />
        <circle cx="-30" cy="-80" r="7" fill="#5B8CFF" />
        <circle cx="40" cy="-120" r="7" fill="#c0392b" />
        <circle cx="60" cy="-100" r="7" fill="#c0392b" />
      </g>
      <ellipse cx="0" cy="40" rx="120" ry="48" fill="#3b2416" stroke="#E8B04A" strokeOpacity="0.4" />
      <line x1="0" y1="20" x2="0" y2="-36" stroke="#5B8CFF" strokeDasharray="4 4" />
      {phones.map(([x, y], i) => (
        <g key={i}>
          <line x1={x} y1={y} x2="0" y2="40" stroke={colors[i]} strokeDasharray="6 5" strokeWidth="2" />
          <rect x={x - 13} y={y - 24} width="26" height="48" rx="5" fill="#1a1410" stroke={colors[i]} />
          <circle cx={x} cy={y - 6} r="7" fill={colors[i]} />
        </g>
      ))}
    </svg>
  )
}
