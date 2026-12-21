import { lazy, useRef, useState } from 'react'
import { m, useMotionValue, useSpring, useTransform } from 'framer-motion'
import { useI18n } from '../i18n'
import type { Tier } from '../lib/perf'
import { scrollToId, useGsap } from '../lib/motion'
import { APK_URL, rulebookUrl, TRAILER_YOUTUBE_ID } from '../config'
import { SceneSlot } from './SceneSlot'
import { D20Art, PhoneMock, TableArt } from './Art'
import { GhostButton, Icon, PlayButton, SectionHead } from './ui'

const HeroScene = lazy(() => import('../three/HeroScene'))
const PhoneScene = lazy(() => import('../three/PhoneScene'))
const TableScene = lazy(() => import('../three/TableScene'))
const FinalScene = lazy(() => import('../three/FinalScene'))

/* ------------------------------------------------------------------ HERO */

export function Hero({ tier }: { tier: Tier }) {
  const { t } = useI18n()
  const progress = useRef(0)
  const section = useRef<HTMLElement>(null)
  const copy = useRef<HTMLDivElement>(null)
  const hint = useRef<HTMLDivElement>(null)
  const crit = useRef<HTMLDivElement>(null)
  const flash = useRef<HTMLDivElement>(null)
  const animated = tier !== 'static'

  useGsap(
    ({ gsap }) => {
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: section.current,
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.6,
          onUpdate: (s) => (progress.current = s.progress),
        },
      })
      tl.to(hint.current, { opacity: 0, duration: 0.08 }, 0)
        .to(copy.current, { opacity: 0, y: -60, duration: 0.3 }, 0.08)
        .fromTo(flash.current, { opacity: 0 }, { opacity: 1, duration: 0.04 }, 0.85)
        .to(flash.current, { opacity: 0, duration: 0.1 }, 0.89)
        .fromTo(crit.current, { opacity: 0, scale: 0.85, y: 20 }, { opacity: 1, scale: 1, y: 0, duration: 0.07 }, 0.87)
        .to({}, { duration: 0.06 })
    },
    [],
    animated,
  )

  return (
    <section id="topo" ref={section} aria-labelledby="titulo-hero" className={animated ? 'relative h-[230vh]' : 'relative'}>
      <div className={`${animated ? 'sticky top-0 h-[100svh]' : 'relative min-h-[100svh]'} overflow-hidden`}>
        <SceneSlot
          tier={tier}
          className="absolute inset-0"
          loadingText={t.loading}
          showLoader={false}
          fallback={
            <div className="absolute inset-0 bg-[radial-gradient(60%_60%_at_70%_45%,rgba(255,106,26,0.18),transparent_70%)]">
              <div className="absolute top-[10%] left-1/2 w-[min(48vw,14rem)] -translate-x-1/2 [animation:flutuar_6s_ease-in-out_infinite] lg:top-1/2 lg:left-[70%] lg:w-[min(34vw,30rem)] lg:-translate-y-1/2">
                <D20Art label={t.hero.diceAlt} />
              </div>
            </div>
          }
        >
          {(p) => <HeroScene {...p} progress={progress} label={t.hero.diceAlt} />}
        </SceneSlot>
        <div className="chama top-1/3 -left-40 size-[28rem] bg-brasa/15" aria-hidden="true" />
        <div className="nevoa" aria-hidden="true" />

        <div className="relative z-10 mx-auto flex h-full min-h-[100svh] max-w-7xl items-end px-5 pt-24 pb-10 sm:pb-14 lg:items-center lg:px-8 lg:pb-0">
          <div ref={copy} className="max-w-xl">
            <p className="eyebrow">{t.hero.eyebrow}</p>
            <h1 id="titulo-hero" className="titulo-brasa mt-3 font-titulo text-5xl leading-[0.95] font-bold sm:text-7xl lg:text-8xl">
              {t.hero.title}
            </h1>
            <p className="mt-3 font-titulo text-lg leading-snug font-semibold text-pergaminho sm:mt-4 sm:text-2xl lg:text-3xl">{t.hero.subtitle}</p>
            <p data-og-hide className="mt-3 max-w-lg text-[0.95rem] leading-relaxed text-cinza sm:mt-4 sm:text-lg">{t.hero.lead}</p>
            <div data-og-hide className="mt-6 flex flex-wrap items-center gap-3 sm:mt-7">
              <PlayButton />
              <GhostButton href="#trailer" onClick={() => scrollToId('trailer')}>
                <Icon name="play" className="size-5 fill-current" /> {t.hero.trailer}
              </GhostButton>
            </div>
            <p data-og-hide className="mt-4 text-sm text-cinza">{t.hero.note}</p>
          </div>
        </div>

        {animated && (
          <>
            <div ref={hint} data-og-hide className="absolute bottom-5 left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-2 text-xs tracking-[0.25em] text-cinza uppercase lg:flex" aria-hidden="true">
              {t.hero.scroll}
              <span className="h-10 w-px bg-gradient-to-b from-ouro to-transparent" />
            </div>
            <div ref={flash} className="pointer-events-none absolute inset-0 z-20 bg-[radial-gradient(circle_at_50%_50%,rgba(255,236,190,0.9),rgba(255,106,26,0.35)_35%,transparent_70%)] opacity-0" aria-hidden="true" />
            <div ref={crit} className="pointer-events-none absolute inset-x-0 bottom-[10%] z-20 text-center opacity-0" aria-hidden="true">
              <p className="titulo-brasa font-titulo text-5xl font-bold sm:text-6xl">{t.hero.critTitle}</p>
              <p className="mt-2 font-titulo text-lg tracking-[0.2em] text-pergaminho uppercase">{t.hero.critText}</p>
            </div>
          </>
        )}
      </div>
    </section>
  )
}

/* ------------------------------------------------------------- IA MESTRE */

export function Master({ tier }: { tier: Tier }) {
  const { t } = useI18n()
  return (
    <section id="mestre" aria-labelledby="titulo-mestre" className="relative overflow-hidden py-24 sm:py-32">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(50%_60%_at_75%_50%,rgba(42,20,80,0.55),transparent_70%)]" aria-hidden="true" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-5 lg:grid-cols-2 lg:px-8">
        <div>
          <SectionHead id="titulo-mestre" eyebrow={t.master.eyebrow} title={t.master.title}>
            <p>{t.master.text}</p>
          </SectionHead>
          <ul className="mt-8 space-y-3">
            {t.master.points.map((p, i) => (
              <li key={p} className="revelar flex items-center gap-3 text-pergaminho">
                <span className="grid size-9 shrink-0 place-items-center rounded-full border border-azul/40 bg-arcano/60 text-[#a9c0ff]">
                  <Icon name={['voice', 'mic', 'dice'][i]} className="size-4.5" />
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>
        <SceneSlot tier={tier} className="h-[32rem] sm:h-[38rem] [mask-image:radial-gradient(farthest-side,#000_82%,transparent)]" loadingText={t.loading} fallback={<PhoneMock t={t} />}>
          {(p) => (
            <PhoneScene {...p} chat={t.master.chat} title={t.master.chatTitle} live={t.master.chatLive} master={t.master.master} player={t.master.player} label={t.master.phoneAlt} />
          )}
        </SceneSlot>
      </div>
    </section>
  )
}

/* -------------------------------------------------------- COMO FUNCIONA */

const stepIcons = ['sheet', 'mic', 'dice', 'story']

export function How({ tier }: { tier: Tier }) {
  const { t } = useI18n()
  const grid = useRef<HTMLOListElement>(null)

  useGsap(
    ({ gsap, ScrollTrigger }) => {
      const cards = grid.current!.querySelectorAll<HTMLElement>('.carta')
      gsap.set(cards, { rotateY: 180 })
      ScrollTrigger.batch(cards, {
        start: 'top 85%',
        once: true,
        onEnter: (els) => gsap.to(els, { rotateY: 0, duration: 1.1, ease: 'back.out(1.4)', stagger: 0.18 }),
      })
    },
    [],
    tier !== 'static',
  )

  return (
    <section id="como-funciona" aria-labelledby="titulo-como" className="relative py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <SectionHead id="titulo-como" eyebrow={t.how.eyebrow} title={t.how.title} center />
        <ol ref={grid} className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {t.how.steps.map((s, i) => (
            <li key={i} className="[perspective:1200px]">
              <div className="carta relative h-72 [transform-style:preserve-3d]">
                {/* frente */}
                <div className="absolute inset-0 flex flex-col rounded-3xl border border-ouro/25 bg-gradient-to-b from-[#24150d] to-carvao p-6 [backface-visibility:hidden] shadow-[0_20px_50px_-25px_rgba(255,106,26,0.6)]">
                  <div className="flex items-center justify-between">
                    <span className="grid size-12 place-items-center rounded-2xl bg-brasa/15 text-brasa">
                      <Icon name={stepIcons[i]} className="size-6" />
                    </span>
                    <span className="font-titulo text-5xl font-bold text-ouro/25" aria-hidden="true">
                      {i + 1}
                    </span>
                  </div>
                  <p className="mt-auto text-xs tracking-[0.2em] text-ouro uppercase">
                    {t.how.step} {i + 1}
                  </p>
                  <h3 className="mt-1 font-titulo text-2xl font-bold text-pergaminho">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-cinza">{s.text}</p>
                </div>
                {/* verso, com runas */}
                <div aria-hidden="true" className="absolute inset-0 grid place-items-center rounded-3xl border border-ouro/30 bg-[repeating-linear-gradient(45deg,#1b100a_0_12px,#160d08_12px_24px)] [backface-visibility:hidden] [transform:rotateY(180deg)]">
                  <div className="absolute inset-3 rounded-2xl border border-ouro/20" />
                  <div className="w-24 opacity-80">
                    <D20Art />
                  </div>
                  <span className="absolute bottom-5 font-titulo text-sm tracking-[0.4em] text-ouro/60">ᚠ ᚱ ᛟ ᛗ</span>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------- COM AMIGOS */

export function Friends({ tier }: { tier: Tier }) {
  const { t, lang } = useI18n()
  return (
    <section id="amigos" aria-labelledby="titulo-amigos" className="relative overflow-hidden py-24 sm:py-32">
      <div className="chama top-1/4 right-0 size-[30rem] bg-ouro/10" aria-hidden="true" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-5 lg:grid-cols-[1fr_1.25fr] lg:px-8">
        <div>
          <SectionHead id="titulo-amigos" eyebrow={t.friends.eyebrow} title={t.friends.title}>
            <p>{t.friends.text}</p>
          </SectionHead>
          <ul className="revelar mt-7 flex flex-wrap gap-2.5">
            {t.friends.chips.map((c) => (
              <li key={c} className="rounded-full border border-ouro/25 bg-white/[0.03] px-4 py-2 text-sm text-pergaminho">
                {c}
              </li>
            ))}
          </ul>
          <div className="revelar vidro mt-8 flex gap-4 rounded-3xl p-6">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-azul/15 text-azul">
              <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                <rect x="2.5" y="4" width="19" height="13" rx="2" />
                <path d="M8 21h8M12 17v4" />
              </svg>
            </span>
            <div>
              <h3 className="font-titulo text-xl font-bold text-pergaminho">{t.friends.tvTitle}</h3>
              <p className="mt-1.5 text-cinza">{t.friends.tvText}</p>
            </div>
          </div>
        </div>
        <SceneSlot tier={tier} className="h-[26rem] sm:h-[34rem] [mask-image:radial-gradient(farthest-side,#000_78%,transparent)]" loadingText={t.loading} fallback={<TableArt label={t.friends.sceneAlt} />}>
          {(p) => <TableScene {...p} label={t.friends.sceneAlt} round={lang === 'pt' ? 'Rodada 3' : 'Round 3'} turn={lang === 'pt' ? 'Vez de Lyra' : "Lyra's turn"} />}
        </SceneSlot>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------- RECURSOS */

function TiltCard({ icon, title, text, tilt }: { icon: string; title: string; text: string; tilt: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const mx = useMotionValue(0.5)
  const my = useMotionValue(0.5)
  const rx = useSpring(useTransform(my, [0, 1], [8, -8]), { stiffness: 220, damping: 18 })
  const ry = useSpring(useTransform(mx, [0, 1], [-10, 10]), { stiffness: 220, damping: 18 })

  const onMove = (e: React.PointerEvent) => {
    if (!tilt || e.pointerType !== 'mouse') return
    const r = ref.current!.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width
    const y = (e.clientY - r.top) / r.height
    mx.set(x)
    my.set(y)
    ref.current!.style.setProperty('--mx', `${x * 100}%`)
    ref.current!.style.setProperty('--my', `${y * 100}%`)
  }
  const reset = () => {
    mx.set(0.5)
    my.set(0.5)
  }

  return (
    <li className="revelar [perspective:1000px]">
      <m.div
        ref={ref}
        onPointerMove={onMove}
        onPointerLeave={reset}
        style={tilt ? { rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' } : undefined}
        className="group relative h-full overflow-hidden rounded-3xl border border-ouro/15 bg-gradient-to-b from-[#1d120c] to-carvao p-7"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          style={{ background: 'radial-gradient(320px circle at var(--mx,50%) var(--my,50%), rgba(255,106,26,0.22), transparent 60%)' }}
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-3xl opacity-0 transition-opacity duration-300 group-hover:opacity-100" style={{ boxShadow: 'inset 0 0 0 1px rgba(232,176,74,0.45)' }} />
        <div style={{ transform: 'translateZ(40px)' }} className="relative">
          <span className="grid size-13 place-items-center rounded-2xl border border-ouro/25 bg-brasa/10 text-ouro">
            <Icon name={icon} className="size-6.5" />
          </span>
          <h3 className="mt-5 font-titulo text-xl font-bold text-pergaminho">{title}</h3>
          <p className="mt-2 leading-relaxed text-cinza">{text}</p>
        </div>
      </m.div>
    </li>
  )
}

export function Features({ tier }: { tier: Tier }) {
  const { t } = useI18n()
  return (
    <section id="recursos" aria-labelledby="titulo-recursos" className="relative py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-5 lg:px-8">
        <SectionHead id="titulo-recursos" eyebrow={t.features.eyebrow} title={t.features.title} center />
        <ul className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {t.features.items.map((f) => (
            <TiltCard key={f.icon} {...f} tilt={tier !== 'static'} />
          ))}
        </ul>
      </div>
    </section>
  )
}

/* ---------------------------------------------------------------- TRAILER */

function Corner({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 60 60" className={`absolute size-12 text-ouro sm:size-16 ${className}`} aria-hidden="true">
      <path d="M4 56V20C4 11 11 4 20 4h36" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path d="M12 56V24c0-7 5-12 12-12h32" fill="none" stroke="currentColor" strokeOpacity=".5" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="4" fill="currentColor" />
    </svg>
  )
}

export function Trailer() {
  const { t, lang } = useI18n()
  const [playing, setPlaying] = useState(false)
  const hasVideo = TRAILER_YOUTUBE_ID.trim() !== ''
  return (
    <section id="trailer" aria-labelledby="titulo-trailer" className="relative py-24 sm:py-32">
      <div className="mx-auto max-w-5xl px-5 lg:px-8">
        <SectionHead id="titulo-trailer" eyebrow={t.trailer.eyebrow} title={t.trailer.title} center />
        <div className="revelar relative mt-12 rounded-[1.75rem] bg-[linear-gradient(135deg,#d9b779,#a87c43_30%,#e6c98f_55%,#8f6534)] p-3 shadow-[0_40px_120px_-30px_rgba(255,106,26,0.55)] sm:p-5">
          <div className="pointer-events-none absolute inset-0 rounded-[1.75rem] opacity-40 mix-blend-multiply [background:repeating-radial-gradient(circle_at_30%_20%,transparent_0_6px,rgba(90,50,20,0.25)_7px_8px)]" aria-hidden="true" />
          <div className="relative overflow-hidden rounded-2xl border-4 border-[#3a2414] bg-noite">
            <Corner className="top-2 left-2 z-10" />
            <Corner className="top-2 right-2 z-10 rotate-90" />
            <Corner className="right-2 bottom-2 z-10 rotate-180" />
            <Corner className="bottom-2 left-2 z-10 -rotate-90" />
            <div className="relative aspect-video">
              {playing && hasVideo ? (
                <iframe
                  className="absolute inset-0 size-full"
                  src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(TRAILER_YOUTUBE_ID)}?autoplay=1&rel=0&modestbranding=1`}
                  title={t.trailer.frameTitle}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <button
                  type="button"
                  disabled={!hasVideo}
                  onClick={() => setPlaying(true)}
                  className="group absolute inset-0 size-full cursor-pointer disabled:cursor-default"
                  aria-label={hasVideo ? t.trailer.play : t.trailer.soon}
                >
                  <img src={`/site/trailer-capa-${lang}.webp`} alt="" width="1280" height="720" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover opacity-75 transition duration-700 group-hover:scale-105 group-hover:opacity-90" />
                  <span className="absolute inset-0 bg-[radial-gradient(circle,rgba(11,8,6,0.35),rgba(11,8,6,0.85))]" />
                  <span className="relative flex flex-col items-center gap-4">
                    <span className="grid size-20 place-items-center rounded-full bg-brasa text-noite shadow-[0_0_60px_rgba(255,106,26,0.8)] transition group-hover:scale-110 sm:size-24">
                      <Icon name="play" className="size-9 translate-x-0.5 fill-current" />
                    </span>
                    <span className="font-titulo text-lg font-bold text-pergaminho">{hasVideo ? t.trailer.play : t.trailer.soon}</span>
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
        <p className="mt-5 text-center text-sm text-cinza">{t.trailer.note}</p>
      </div>
    </section>
  )
}

/* -------------------------------------------------------- CHAMADA FINAL */

export function Final({ tier }: { tier: Tier }) {
  const { t, lang } = useI18n()
  return (
    <section id="baixar" aria-labelledby="titulo-final" className="relative overflow-hidden">
      <SceneSlot
        tier={tier}
        className="absolute inset-0"
        loadingText={t.loading}
        showLoader={false}
        fallback={
          <div className="w-[min(80vw,30rem)] opacity-30">
            <D20Art />
          </div>
        }
      >
        {(p) => <FinalScene {...p} label={t.hero.diceAlt} />}
      </SceneSlot>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-noite to-transparent" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(45%_45%_at_50%_50%,rgba(11,8,6,0.75),transparent)]" aria-hidden="true" />
      <div className="relative z-10 mx-auto flex min-h-[90svh] max-w-3xl flex-col items-center justify-center px-5 py-28 text-center">
        <p className="revelar eyebrow">Mesa Viva</p>
        <h2 id="titulo-final" className="revelar titulo-brasa mt-4 font-titulo text-4xl leading-tight font-bold sm:text-6xl">
          {t.final.title}
        </h2>
        <p className="revelar mt-6 max-w-xl text-lg leading-relaxed text-pergaminho/85">{t.final.text}</p>
        <div className="revelar mt-10 flex flex-wrap items-center justify-center gap-3">
          <PlayButton size="lg" />
          <GhostButton href={rulebookUrl(lang)}>
            <Icon name="book" className="size-5" /> {t.final.rulebook}
          </GhostButton>
        </div>
        {APK_URL && (
          <a href={APK_URL} className="revelar mt-6 text-sm text-cinza underline decoration-ouro/40 underline-offset-4 hover:text-ouro">
            {t.final.apk}
          </a>
        )}
      </div>
    </section>
  )
}

export function Faq() {
  const { t } = useI18n()
  return (
    <section id="perguntas" aria-labelledby="titulo-perguntas" className="relative py-24 sm:py-32">
      <div className="mx-auto max-w-3xl px-5 lg:px-8">
        <SectionHead id="titulo-perguntas" eyebrow={t.faq.eyebrow} title={t.faq.title} center />
        <div className="revelar mt-12 divide-y divide-ouro/15 overflow-hidden rounded-2xl border border-ouro/20 bg-[#130d09]/80">
          {t.faq.items.map((it) => (
            <details key={it.q} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 px-6 py-5 font-titulo text-lg font-bold text-pergaminho transition hover:text-ouro sm:text-xl [&::-webkit-details-marker]:hidden">
                <h3>{it.q}</h3>
                <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full border border-ouro/30 text-ouro transition group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="px-6 pb-6 leading-relaxed text-cinza">{it.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
