// SEO feito no build. Sai um HTML por idioma, cada um já com o texto da página,
// o canonical, o hreflang e os dados estruturados no próprio idioma:
//   index.html     → https://…/      (português)
//   en/index.html  → https://…/en/   (inglês)
// Assim buscadores, IAs e prévias de link leem tudo sem rodar JavaScript.
// Os textos vêm de src/texts.ts e os links de src/config.ts: mudam junto com o site.
import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import { dicts, type Dict, type Lang } from './src/texts'
import { APK_URL, DELETE_ACCOUNT_URL, GOOGLE_PLAY_URL, PRIVACY_URL, RULEBOOK_URL, RULEBOOK_URL_EN, rulebookUrl, SITE_URL } from './src/config'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
export const PAGE_URL: Record<Lang, string> = { pt: SITE_URL, en: `${SITE_URL}en/` }
const IMG = `${SITE_URL}site/og-mesa-viva.png`

function jsonLd(lang: Lang, t: Dict) {
  const url = PAGE_URL[lang]
  const inLang = lang === 'pt' ? 'pt-BR' : 'en'
  const graph = [
    { '@type': 'WebSite', '@id': `${SITE_URL}#site`, name: 'Mesa Viva', url: SITE_URL, inLanguage: ['pt-BR', 'en'] },
    {
      '@type': 'WebPage',
      '@id': `${url}#pagina`,
      url,
      name: t.meta.title,
      description: t.meta.description,
      inLanguage: inLang,
      isPartOf: { '@id': `${SITE_URL}#site` },
      about: { '@id': `${SITE_URL}#app` },
      primaryImageOfPage: IMG,
    },
    {
      '@type': ['VideoGame', 'MobileApplication'],
      '@id': `${SITE_URL}#app`,
      name: 'Mesa Viva',
      alternateName: lang === 'pt' ? 'Mesa Viva: RPG com Mestre IA' : 'Mesa Viva: RPG with an AI Game Master',
      description: t.meta.description,
      url,
      image: IMG,
      screenshot: t.world.scenes.map((s) => `${SITE_URL}site/3d/${s.id}-${lang}.webp`),
      operatingSystem: 'Android 7.0+',
      gamePlatform: 'Android',
      applicationCategory: 'GameApplication',
      applicationSubCategory: 'RPG',
      genre: lang === 'pt' ? ['RPG de mesa', 'Fantasia'] : ['Tabletop RPG', 'Fantasy'],
      playMode: ['SinglePlayer', 'MultiPlayer', 'CoOp'],
      inLanguage: ['pt-BR', 'en'],
      downloadUrl: GOOGLE_PLAY_URL,
      installUrl: GOOGLE_PLAY_URL,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL', description: t.hero.note },
    },
    {
      '@type': 'FAQPage',
      '@id': `${url}#perguntas`,
      inLanguage: inLang,
      mainEntity: t.faq.items.map((it) => ({ '@type': 'Question', name: it.q, acceptedAnswer: { '@type': 'Answer', text: it.a } })),
    },
  ]
  // "<" escapado para nenhum texto fechar a tag <script> por engano
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')
}

// O mesmo conteúdo da página, em HTML simples. O React troca tudo ao montar.
function conteudo(lang: Lang, t: Dict) {
  const other: Lang = lang === 'pt' ? 'en' : 'pt'
  const li = (xs: string[]) => `<ul>${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`
  return `<div class="pre">
<header><p class="pre-eyebrow">${esc(t.hero.eyebrow)}</p><h1>${esc(t.hero.title)}</h1><p class="pre-sub">${esc(t.hero.subtitle)}</p>
<p>${esc(t.hero.lead)}</p><p><a class="pre-cta" href="${esc(GOOGLE_PLAY_URL)}">${esc(t.play.cta)}</a></p><p class="pre-note">${esc(t.hero.note)}</p></header>
<main>
<section id="mestre"><h2>${esc(t.master.title)}</h2><p>${esc(t.master.text)}</p>${li(t.master.points)}</section>
<section id="em-3d"><h2>${esc(t.world.title)}</h2><p>${esc(t.world.text)}</p>${t.world.scenes.map((s) => `<h3>${esc(s.title)}</h3><p>${esc(s.text)}</p>`).join('')}<h3>${esc(t.world.replay.title)}</h3><p>${esc(t.world.replay.text)}</p></section>
<section id="herois"><h2>${esc(t.heroes.title)}</h2><p>${esc(t.heroes.text)}</p>${t.heroes.points.map((p) => `<h3>${esc(p.title)}</h3><p>${esc(p.text)}</p>`).join('')}</section>
<section id="como-funciona"><h2>${esc(t.how.title)}</h2><ol>${t.how.steps.map((s) => `<li><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></li>`).join('')}</ol></section>
<section id="amigos"><h2>${esc(t.friends.title)}</h2><p>${esc(t.friends.text)}</p>${li(t.friends.chips)}<h3>${esc(t.friends.tvTitle)}</h3><p>${esc(t.friends.tvText)}</p></section>
<section id="recursos"><h2>${esc(t.features.title)}</h2><ul>${t.features.items.map((f) => `<li><h3>${esc(f.title)}</h3><p>${esc(f.text)}</p></li>`).join('')}</ul></section>
<section id="perguntas"><h2>${esc(t.faq.title)}</h2>${t.faq.items.map((it) => `<h3>${esc(it.q)}</h3><p>${esc(it.a)}</p>`).join('')}</section>
<section id="baixar"><h2>${esc(t.final.title)}</h2><p>${esc(t.final.text)}</p><p><a class="pre-cta" href="${esc(GOOGLE_PLAY_URL)}">${esc(t.play.cta)}</a> · <a href="${esc(APK_URL)}">${esc(t.final.apk)}</a> · <a href="${esc(rulebookUrl(lang))}">${esc(t.final.rulebook)}</a></p></section>
</main>
<footer><p><a href="${esc(PAGE_URL[other])}" hreflang="${other === 'pt' ? 'pt-BR' : 'en'}">${other === 'pt' ? 'Português' : 'English'}</a> · <a href="${esc(PRIVACY_URL)}">${esc(t.footer.privacy)}</a> · <a href="${esc(DELETE_ACCOUNT_URL)}">${esc(t.footer.deleteAccount)}</a></p></footer>
</div>`
}

// Resumo em texto para assistentes e buscadores de IA (https://llmstxt.org)
function llmsTxt() {
  const bloco = (lang: Lang) => {
    const t = dicts[lang]
    return [
      `## ${lang === 'pt' ? 'Português' : 'English'}: ${t.meta.title}`,
      '',
      t.meta.description,
      '',
      ...t.features.items.map((f) => `- ${f.title}: ${f.text}`),
      '',
      `### ${t.faq.eyebrow}`,
      '',
      ...t.faq.items.flatMap((it) => [`**${it.q}** ${it.a}`, '']),
    ].join('\n')
  }
  return [
    '# Mesa Viva',
    '',
    `> ${dicts.pt.hero.subtitle}. / ${dicts.en.hero.subtitle}.`,
    '',
    `- [Site em português](${PAGE_URL.pt})`,
    `- [Site in English](${PAGE_URL.en})`,
    `- [Google Play](${GOOGLE_PLAY_URL})`,
    `- [Livro de regras](${new URL(RULEBOOK_URL, SITE_URL).href}): raças, classes, evolução do nível 1 ao 20, magias e técnicas com dano e nível, armas e combate`,
    `- [Rulebook (English)](${new URL(RULEBOOK_URL_EN, SITE_URL).href}): races, classes, leveling from 1 to 20, spells and techniques with damage and level, weapons and combat`,
    `- [Política de privacidade / Privacy policy](${new URL(PRIVACY_URL, SITE_URL).href})`,
    '',
    bloco('pt'),
    bloco('en'),
  ].join('\n')
}

function render(html: string, lang: Lang) {
  const t = dicts[lang]
  return html
    .replace('<!--SEO-JSONLD-->', `<script type="application/ld+json">${jsonLd(lang, t)}</script>`)
    .replace('<!--SEO-CONTEUDO-->', conteudo(lang, t))
    .replaceAll('%HTML_LANG%', lang === 'pt' ? 'pt-BR' : 'en')
    .replaceAll('%CANONICAL%', PAGE_URL[lang])
    .replaceAll('%PT_URL%', PAGE_URL.pt)
    .replaceAll('%EN_URL%', PAGE_URL.en)
    .replaceAll('%TITLE%', esc(t.meta.title))
    .replaceAll('%DESC%', esc(t.meta.description))
    .replaceAll('%SHARE%', esc(t.meta.share))
    .replaceAll('%IMG_ALT%', esc(t.meta.imageAlt))
    .replaceAll('%OG_LOCALE%', lang === 'pt' ? 'pt_BR' : 'en_US')
    .replaceAll('%OG_LOCALE_ALT%', lang === 'pt' ? 'en_US' : 'pt_BR')
}

export function seo(): Plugin {
  let modelo = ''
  return {
    name: 'seo-no-build',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        modelo = html
        return render(html, 'pt')
      },
    },
    // o HTML do Vite só fica pronto no fim, então o inglês é gravado depois de tudo
    writeBundle(opts) {
      if (!modelo || !opts.dir) return
      fs.mkdirSync(path.join(opts.dir, 'en'), { recursive: true })
      fs.writeFileSync(path.join(opts.dir, 'en', 'index.html'), render(modelo, 'en'))
      fs.writeFileSync(path.join(opts.dir, 'llms.txt'), llmsTxt())
    },
  }
}
