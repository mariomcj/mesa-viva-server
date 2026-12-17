import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import { dicts, type Dict, type Lang } from './texts'
import { SITE_URL } from './config'

export type { Dict, Lang }

function detectLang(): Lang {
  try {
    if (/^\/en(\/|$)/.test(location.pathname)) return 'en'
    const q = new URLSearchParams(location.search).get('lang')
    if (q === 'en' || q === 'pt') return q
    const saved = localStorage.getItem('mv-lang')
    if (saved === 'en' || saved === 'pt') return saved
  } catch {
    /* sem acesso ao armazenamento */
  }
  // sem preferência salva, o endereço decide: / é português (buscadores leem cada idioma no seu endereço)
  return 'pt'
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
    // cada idioma tem o seu endereço: / em português e /en/ em inglês (o build gera os dois HTML)
    try {
      const url = new URL(location.href)
      url.searchParams.delete('lang')
      url.pathname = lang === 'en' ? '/en/' : '/'
      if (url.href !== location.href) history.replaceState(history.state, '', url)
      const canonical = new URL(lang === 'en' ? 'en/' : '', SITE_URL).href
      document.querySelector('link[rel="canonical"]')?.setAttribute('href', canonical)
      document.querySelector('meta[property="og:url"]')?.setAttribute('content', canonical)
    } catch {
      /* navegador sem URL/history */
    }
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
