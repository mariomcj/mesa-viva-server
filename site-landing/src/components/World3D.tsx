import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { useI18n } from '../i18n'
import type { Tier } from '../lib/perf'
import { Icon, SectionHead } from './ui'

// Imagens e vídeo em public/site/3d/. As cenas e os heróis saíram do próprio motor 3D do jogo.
const DIR = '/site/3d'

/* -------------------------------------------------------- MAPA EM 3D */

function Scenes() {
  const { t, lang } = useI18n()
  const [active, setActive] = useState(0)
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const scenes = t.world.scenes
  const s = scenes[active]

  const onKey = (e: KeyboardEvent) => {
    const to = { ArrowRight: active + 1, ArrowLeft: active - 1, Home: 0, End: scenes.length - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    const i = (to + scenes.length) % scenes.length
    setActive(i)
    tabs.current[i]?.focus()
  }

  return (
    <div className="revelar mt-12">
      <div role="tablist" aria-label={t.world.tabsLabel} onKeyDown={onKey} className="mx-auto flex w-fit max-w-full gap-1 rounded-2xl border border-ouro/20 bg-carvao/80 p-1.5">
        {scenes.map((c, i) => (
          <button
            key={c.id}
            ref={(el) => {
              tabs.current[i] = el
            }}
            type="button"
            role="tab"
            id={`aba-${c.id}`}
            aria-selected={i === active}
            aria-controls="cena-3d"
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
            className={`min-h-11 rounded-xl px-4 text-sm font-semibold transition-colors sm:px-6 sm:text-base ${i === active ? 'bg-ouro text-noite' : 'text-cinza hover:text-pergaminho'}`}
          >
            {c.tab}
          </button>
        ))}
      </div>
      <div id="cena-3d" role="tabpanel" aria-labelledby={`aba-${s.id}`} className="mt-6">
        <div className="relative mx-auto max-w-5xl rounded-[1.4rem] border border-ouro/25 bg-[#0a0a0c] p-2 shadow-[0_40px_120px_-40px_rgba(255,106,26,0.6)] sm:p-3">
          <div className="relative aspect-video overflow-hidden rounded-xl bg-noite">
            <AnimatePresence initial={false}>
              <m.img
                key={`${s.id}-${lang}`}
                src={`${DIR}/${s.id}-${lang}.webp`}
                srcSet={`${DIR}/${s.id}-${lang}-800.webp 800w, ${DIR}/${s.id}-${lang}.webp 1600w`}
                sizes="(min-width: 1100px) 1000px, 94vw"
                alt={s.alt}
                width="1600"
                height="900"
                loading="lazy"
                decoding="async"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.45 }}
                className="absolute inset-0 size-full object-cover"
              />
            </AnimatePresence>
          </div>
        </div>
        <div className="mx-auto mt-6 max-w-2xl text-center">
          <h3 className="font-titulo text-xl font-bold text-pergaminho sm:text-2xl">{s.title}</h3>
          <p className="mt-2 leading-relaxed text-cinza">{s.text}</p>
        </div>
      </div>
    </div>
  )
}

/* ---------------------------------------------------- VÍDEO DA LUTA */

function Replay({ tier }: { tier: Tier }) {
  const { t } = useI18n()
  const video = useRef<HTMLVideoElement>(null)
  const [full, setFull] = useState(false)

  // o trecho mudo só baixa e toca quando aparece na tela; com "menos movimento" ou economia de dados, fica a capa
  useEffect(() => {
    const v = video.current
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData
    if (!v || full || tier === 'static' || saving) return
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause()), { threshold: 0.35 })
    io.observe(v)
    return () => io.disconnect()
  }, [full, tier])

  const watch = () => {
    setFull(true)
    // o vídeo só troca de arquivo no próximo desenho da página
    requestAnimationFrame(() => {
      const v = video.current
      if (!v) return
      v.focus()
      v.play().catch(() => {})
    })
  }

  return (
    <div className="mt-24 grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
      <div className="revelar mx-auto w-full max-w-[19rem] rounded-[2.4rem] border border-ouro/30 bg-[#0a0a0c] p-2.5 shadow-[0_40px_100px_-30px_rgba(255,106,26,0.55)] lg:order-2">
        <video
          key={full ? 'inteiro' : 'trecho'}
          ref={video}
          src={full ? `${DIR}/combate.mp4` : `${DIR}/combate-trecho.mp4`}
          poster={`${DIR}/combate-capa.webp`}
          width="478"
          height="850"
          preload="none"
          playsInline
          muted={!full}
          loop={!full}
          controls={full}
          aria-label={t.world.replay.alt}
          className="aspect-[478/850] w-full rounded-[1.9rem] bg-black object-cover"
        />
      </div>
      <div className="lg:order-1">
        <SectionHead eyebrow={t.world.replay.eyebrow} title={t.world.replay.title}>
          <p>{t.world.replay.text}</p>
        </SectionHead>
        {!full && (
          <div className="revelar mt-7">
            <button
              type="button"
              onClick={watch}
              className="inline-flex min-h-12 items-center gap-2.5 rounded-2xl border border-ouro/40 bg-white/[0.03] px-6 py-3.5 font-semibold text-pergaminho transition-colors hover:border-ouro hover:bg-ouro/10"
            >
              <Icon name="play" className="size-5 fill-current" /> {t.world.replay.cta}
            </button>
          </div>
        )}
        <p className="mt-4 text-sm text-cinza">{t.world.replay.note}</p>
      </div>
    </div>
  )
}

export function World3D({ tier }: { tier: Tier }) {
  const { t } = useI18n()
  return (
    <section id="em-3d" aria-labelledby="titulo-3d" className="relative overflow-hidden py-24 sm:py-32">
      <div className="chama top-40 left-1/2 size-[34rem] -translate-x-1/2 bg-brasa/10" aria-hidden="true" />
      <div className="relative mx-auto max-w-7xl px-5 lg:px-8">
        <SectionHead id="titulo-3d" eyebrow={t.world.eyebrow} title={t.world.title} center>
          <p>{t.world.text}</p>
        </SectionHead>
        <Scenes />
        <Replay tier={tier} />
      </div>
    </section>
  )
}

/* ---------------------------------------------------- HERÓIS EM 3D */

const pointIcons = ['sheet', 'spark', 'paw']

export function Heroes3D() {
  const { t } = useI18n()
  return (
    <section id="herois" aria-labelledby="titulo-herois" className="relative overflow-hidden py-24 sm:py-32">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_55%_at_50%_45%,rgba(42,20,80,0.5),transparent_70%)]" aria-hidden="true" />
      <div className="relative mx-auto max-w-7xl px-5 lg:px-8">
        <SectionHead id="titulo-herois" eyebrow={t.heroes.eyebrow} title={t.heroes.title} center>
          <p>{t.heroes.text}</p>
        </SectionHead>
        <ul className="mt-12 grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
          {t.heroes.list.map((h) => (
            <li key={h.id} className="revelar text-center">
              <img src={`${DIR}/heroi-${h.id}.webp`} alt={h.alt} width="560" height="720" loading="lazy" decoding="async" className="mx-auto w-full max-w-[15rem]" />
              <p className="mt-3 font-titulo text-lg font-bold text-pergaminho">{h.name}</p>
              <p className="text-sm text-cinza">{h.kind}</p>
            </li>
          ))}
        </ul>
        <ul className="mt-14 grid gap-5 md:grid-cols-3">
          {t.heroes.points.map((p, i) => (
            <li key={p.title} className="revelar vidro flex gap-4 rounded-3xl p-6">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brasa/15 text-ouro">
                <Icon name={pointIcons[i]} className="size-5.5" />
              </span>
              <div>
                <h3 className="font-titulo text-lg font-bold text-pergaminho">{p.title}</h3>
                <p className="mt-1.5 leading-relaxed text-cinza">{p.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
