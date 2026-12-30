import { m } from 'framer-motion'
import type { ReactNode } from 'react'
import { GOOGLE_PLAY_URL } from '../config'
import { useI18n } from '../i18n'

export function PlayIcon({ className = 'size-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M4.5 2.8c-.3.3-.5.8-.5 1.4v15.6c0 .6.2 1.1.5 1.4l8.8-9.2-8.8-9.2Z" fill="currentColor" opacity=".95" />
      <path d="m16.3 15-3-3.2 3-3.1 3.6 2c1 .6 1 1.6 0 2.2l-3.6 2.1Z" fill="currentColor" opacity=".75" />
      <path d="M4.5 21.2c.4.4 1 .4 1.7 0l10.1-5.8-3-3.2-8.8 9Z" fill="currentColor" opacity=".6" />
      <path d="M4.5 2.8 13.3 12l3-3.1L6.2 3c-.7-.4-1.3-.4-1.7-.2Z" fill="currentColor" opacity=".85" />
    </svg>
  )
}

/** Botão principal da Google Play. */
export function PlayButton({ size = 'md', className = '' }: { size?: 'md' | 'lg'; className?: string }) {
  const { t } = useI18n()
  const big = size === 'lg'
  return (
    <m.a
      href={GOOGLE_PLAY_URL}
      target="_blank"
      rel="noopener"
      aria-label={t.play.cta}
      whileHover={{ y: -2, scale: 1.02 }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: 'spring', stiffness: 400, damping: 22 }}
      className={`group relative inline-flex items-center gap-3 overflow-hidden rounded-2xl bg-gradient-to-b from-[#ff8a3d] to-brasa font-semibold text-noite shadow-[0_10px_40px_-8px_rgba(255,106,26,0.7)] ${big ? 'px-8 py-5 text-lg' : 'px-6 py-3.5 text-base'} ${className}`}
    >
      <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/40 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
      <PlayIcon className={big ? 'size-8' : 'size-6'} />
      <span className="flex flex-col text-left leading-tight">
        <span className={`font-medium opacity-80 ${big ? 'text-sm' : 'text-xs'}`}>{t.play.small}</span>
        <span className={big ? 'text-2xl font-bold' : 'text-lg font-bold'}>{t.play.store}</span>
      </span>
    </m.a>
  )
}

export function GhostButton({ children, onClick, href }: { children: ReactNode; onClick?: () => void; href?: string }) {
  const cls =
    'inline-flex items-center gap-2.5 rounded-2xl border border-ouro/40 bg-white/[0.03] px-6 py-3.5 font-semibold text-pergaminho backdrop-blur-sm transition-colors hover:border-ouro hover:bg-ouro/10'
  const motionProps = { whileHover: { y: -2 }, whileTap: { scale: 0.97 } }
  return href ? (
    <m.a href={href} onClick={onClick} className={cls} {...motionProps}>
      {children}
    </m.a>
  ) : (
    <m.button type="button" onClick={onClick} className={cls} {...motionProps}>
      {children}
    </m.button>
  )
}

export function SectionHead({ eyebrow, title, children, center = false, id }: { eyebrow: string; title: string; children?: ReactNode; center?: boolean; id?: string }) {
  return (
    <div className={`revelar max-w-2xl ${center ? 'mx-auto text-center' : ''}`}>
      <p className="eyebrow">{eyebrow}</p>
      <h2 id={id} className="mt-3 font-titulo text-3xl leading-tight font-bold text-pergaminho sm:text-4xl lg:text-5xl">
        {title}
      </h2>
      {children && <div className="mt-5 text-lg leading-relaxed text-cinza">{children}</div>}
    </div>
  )
}

const paths: Record<string, ReactNode> = {
  voice: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </>
  ),
  sheet: (
    <>
      <path d="M6 3h9l3 3v15H6z" />
      <path d="M9 10h6M9 14h6M9 18h3" />
      <path d="m17.5 2 .6 1.4L19.5 4l-1.4.6-.6 1.4-.6-1.4L15.5 4l1.4-.6z" />
    </>
  ),
  dice: (
    <>
      <path d="m12 2 8.5 5v10L12 22l-8.5-5V7z" />
      <path d="m12 7-4.5 8h9z" />
      <path d="M12 2v5M3.5 7l4 8M20.5 7l-4 8M12 22l-4.5-7M12 22l4.5-7" />
    </>
  ),
  map: (
    <>
      <path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z" />
      <path d="M9 4v13.5M15 6.5V20" />
    </>
  ),
  lang: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z" />
    </>
  ),
  solo: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c1-4.5 4.2-7 8-7s7 2.5 8 7" />
    </>
  ),
  book: (
    <>
      <path d="M4 5.5C4 4.7 4.7 4 5.5 4H10a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4z" />
      <path d="M20 5.5c0-.8-.7-1.5-1.5-1.5H14a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z" />
    </>
  ),
  world: (
    <>
      <path d="M9 21 3 18V5l6 3 6-3 6 3v7" />
      <path d="M9 8v13M15 5v7" />
      <path d="M18 22c-2-2.2-3-3.8-3-5.2a3 3 0 0 1 6 0c0 1.4-1 3-3 5.2z" />
    </>
  ),
  film: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m10.5 9 4.5 3-4.5 3z" />
    </>
  ),
  gem: (
    <>
      <path d="M7 4h10l4 5.5L12 21 3 9.5z" />
      <path d="M3 9.5h18M9 9.5 12 21l3-11.5L12 4z" />
    </>
  ),
  spark: (
    <>
      <path d="m11 3 2 6 6 2-6 2-2 6-2-6-6-2 6-2z" />
      <path d="M19 16v5M16.5 18.5h5" />
    </>
  ),
  paw: (
    <>
      <path d="M12 12c-3 0-5.5 2.8-5.5 5.3 0 1.6 1.2 2.7 2.7 2.7 1 0 1.8-.5 2.8-.5s1.8.5 2.8.5c1.5 0 2.7-1.100 2.700-2.700C17.500 14.800 15 12 12 12z" />
      <circle cx="5" cy="11" r="1.700" />
      <circle cx="9" cy="6.500" r="1.800" />
      <circle cx="15" cy="6.500" r="1.800" />
      <circle cx="19" cy="11" r="1.700" />
    </>
  ),
  play: <path d="M8 5v14l11-7z" />,
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </>
  ),
  story: (
    <>
      <path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z" />
      <path d="M4 21a2 2 0 0 1 2-2h12v2H6M9 8h6M9 12h4" />
    </>
  ),
}

export function Icon({ name, className = 'size-6' }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}
