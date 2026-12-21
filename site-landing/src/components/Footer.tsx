import { CONTACT_EMAIL, DELETE_ACCOUNT_URL, PRIVACY_URL, rulebookUrl, SOCIAL_LINKS } from '../config'
import { useI18n } from '../i18n'
import { LangToggle } from './Nav'

const socialIcons: Record<string, { label: string; path: string }> = {
  instagram: { label: 'Instagram', path: 'M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4Zm5 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm5.5-1.5h.01' },
  tiktok: { label: 'TikTok', path: 'M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.5 2.6 2.4 4.5 5 5' },
  youtube: { label: 'YouTube', path: 'M3 8.5C3 6.6 4.6 5 6.5 5h11C19.4 5 21 6.6 21 8.5v7c0 1.9-1.6 3.5-3.5 3.5h-11A3.5 3.5 0 0 1 3 15.5zM10 9v6l5-3z' },
  discord: { label: 'Discord', path: 'M8 6.5c2.6-.8 5.4-.8 8 0 1.8 2.6 2.7 5.4 2.5 8.6-1.4 1.1-2.9 1.9-4.5 2.4l-1-1.6M8 6.5c-1.8 2.6-2.7 5.4-2.5 8.6 1.4 1.1 2.9 1.9 4.5 2.4l1-1.6M9.5 12.5h.01M14.5 12.5h.01' },
  x: { label: 'X', path: 'M4 4l16 16M20 4 4 20' },
}

export function Footer() {
  const { t, lang } = useI18n()
  const socials = Object.entries(SOCIAL_LINKS).filter(([, url]) => url)
  return (
    <footer className="relative border-t border-ouro/10 bg-[#080605]">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-14 sm:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
        <div>
          <p className="flex items-center gap-2.5 font-titulo text-xl font-bold">
            <img src="/site/icone.svg" alt="" width="32" height="32" className="size-8" loading="lazy" /> Mesa Viva
          </p>
          <p className="mt-3 max-w-xs text-cinza">{t.footer.tagline}</p>
          <div className="mt-5">
            <LangToggle />
          </div>
        </div>
        <nav aria-label={t.footer.contact}>
          <ul className="space-y-3 text-sm">
            <li>
              <a className="text-cinza hover:text-ouro" href={rulebookUrl(lang)}>
                {t.footer.rulebook}
              </a>
            </li>
            <li>
              <a className="text-cinza hover:text-ouro" href={PRIVACY_URL}>
                {t.footer.privacy}
              </a>
            </li>
            <li>
              <a className="text-cinza hover:text-ouro" href={DELETE_ACCOUNT_URL}>
                {t.footer.deleteAccount}
              </a>
            </li>
            {CONTACT_EMAIL && (
              <li>
                <a className="text-cinza hover:text-ouro" href={`mailto:${CONTACT_EMAIL}`}>
                  {t.footer.contact}: {CONTACT_EMAIL}
                </a>
              </li>
            )}
          </ul>
        </nav>
        {socials.length > 0 && (
          <div>
            <p className="eyebrow">{t.footer.social}</p>
            <ul className="mt-4 flex flex-wrap gap-3">
              {socials.map(([k, url]) => (
                <li key={k}>
                  <a href={url} target="_blank" rel="noopener" aria-label={socialIcons[k].label} className="grid size-11 place-items-center rounded-xl border border-ouro/20 text-cinza transition hover:border-ouro hover:text-ouro">
                    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d={socialIcons[k].path} />
                    </svg>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <div className="border-t border-white/5 px-5 py-6 text-center text-xs text-cinza/80">
        © {new Date().getFullYear()} Mesa Viva. {t.footer.rights} {t.footer.playNote}
      </div>
    </footer>
  )
}
