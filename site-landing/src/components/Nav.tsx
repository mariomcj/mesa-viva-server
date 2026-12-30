import { AnimatePresence, m } from 'framer-motion'
import { useEffect, useId, useState } from 'react'
import { useI18n, type Lang } from '../i18n'
import { scrollToId } from '../lib/motion'
import { Icon, PlayIcon } from './ui'
import { GOOGLE_PLAY_URL, rulebookUrl } from '../config'

export function LangToggle() {
  const { lang, setLang, t } = useI18n()
  const pill = useId()
  return (
    <div role="group" aria-label={t.nav.langLabel} className="relative flex rounded-full border border-ouro/30 bg-noite/60 p-1 text-xs font-bold">
      {(['pt', 'en'] as Lang[]).map((l) => (
        <button
          key={l}
          type="button"
          lang={l === 'pt' ? 'pt-BR' : 'en'}
          aria-pressed={lang === l}
          aria-label={l === 'pt' ? 'Português' : 'English'}
          onClick={() => setLang(l)}
          className={`relative z-10 min-h-8 min-w-10 rounded-full px-3 uppercase transition-colors ${lang === l ? 'text-noite' : 'text-cinza hover:text-pergaminho'}`}
        >
          {lang === l && <m.span layoutId={pill} className="absolute inset-0 -z-10 rounded-full bg-ouro" transition={{ type: 'spring', stiffness: 500, damping: 35 }} />}
          {l}
        </button>
      ))}
    </div>
  )
}

export function Nav() {
  const { t, lang } = useI18n()
  const [solid, setSolid] = useState(false)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const on = () => setSolid(scrollY > 40)
    on()
    addEventListener('scroll', on, { passive: true })
    return () => removeEventListener('scroll', on)
  }, [])

  const links: [string, string][] = [
    ['mestre', t.nav.master],
    ['em-3d', t.nav.world],
    ['como-funciona', t.nav.how],
    ['amigos', t.nav.friends],
    ['recursos', t.nav.features],
    ['trailer', t.nav.trailer],
  ]
  const go = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault()
    setOpen(false)
    scrollToId(id)
  }

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${solid || open ? 'border-b border-ouro/10 bg-noite/80 backdrop-blur-md' : ''}`}>
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 lg:px-8" aria-label="Principal">
        <a href="#topo" onClick={go('topo')} className="flex items-center gap-2.5 font-titulo text-lg font-bold tracking-wide whitespace-nowrap text-pergaminho">
          <img src="/site/icone.svg" alt="" width="30" height="30" className="size-7.5" />
          Mesa Viva
        </a>
        <ul className="hidden items-center gap-4 text-sm whitespace-nowrap text-cinza lg:flex xl:gap-7">
          {links.map(([id, label]) => (
            <li key={id} className={id === 'trailer' ? 'hidden xl:block' : undefined}>
              <a href={`#${id}`} onClick={go(id)} className="transition-colors hover:text-ouro">
                {label}
              </a>
            </li>
          ))}
          <li>
            <a href={rulebookUrl(lang)} className="inline-flex items-center gap-1.5 rounded-lg border border-ouro/30 px-3 py-1.5 text-pergaminho transition-colors hover:border-ouro hover:text-ouro">
              <Icon name="book" className="size-4" /> {t.nav.rulebook}
            </a>
          </li>
        </ul>
        <div className="flex items-center gap-3">
          <LangToggle />
          <a href={GOOGLE_PLAY_URL} target="_blank" rel="noopener" className="hidden items-center gap-2 rounded-xl bg-brasa px-4 py-2 text-sm font-bold text-noite transition hover:brightness-110 sm:inline-flex">
            <PlayIcon className="size-4" /> {t.nav.download}
          </a>
          <button type="button" className="grid size-10 place-items-center rounded-xl border border-ouro/25 lg:hidden" aria-expanded={open} aria-controls="menu-movel" aria-label={open ? t.nav.close : t.nav.menu} onClick={() => setOpen((o) => !o)}>
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </nav>
      <AnimatePresence>
        {open && (
          <m.ul id="menu-movel" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden px-5 lg:hidden">
            {links.map(([id, label]) => (
              <li key={id} className="border-t border-white/5">
                <a href={`#${id}`} onClick={go(id)} className="block py-4 font-titulo text-lg text-pergaminho">
                  {label}
                </a>
              </li>
            ))}
            <li className="border-t border-white/5">
              <a href={rulebookUrl(lang)} className="flex items-center gap-2.5 py-4 font-titulo text-lg text-pergaminho">
                <Icon name="book" className="size-5 text-ouro" /> {t.nav.rulebook}
              </a>
            </li>
            <li className="border-t border-white/5 py-4">
              <a href={GOOGLE_PLAY_URL} target="_blank" rel="noopener" className="inline-flex items-center gap-2 rounded-xl bg-brasa px-4 py-3 font-bold text-noite">
                <PlayIcon className="size-5" /> {t.play.cta}
              </a>
            </li>
          </m.ul>
        )}
      </AnimatePresence>
    </header>
  )
}
