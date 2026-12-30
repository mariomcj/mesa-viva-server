import { useEffect } from 'react'
import { LazyMotion, MotionConfig } from 'framer-motion'
import { useI18n } from './i18n'
import { useTier } from './lib/perf'
import { startSmoothScroll, useGsap } from './lib/motion'

const motionFeatures = () => import('./lib/motionFeatures').then((r) => r.default)
import { Nav } from './components/Nav'
import { Faq, Features, Final, Friends, Hero, How, Master, Trailer } from './components/Sections'
import { Heroes3D, World3D } from './components/World3D'
import { Footer } from './components/Footer'

export default function App() {
  const { t } = useI18n()
  const tier = useTier()

  useEffect(() => {
    if (tier !== 'static') startSmoothScroll()
  }, [tier])

  // títulos e blocos surgem de baixo ao entrar na tela
  useGsap(
    ({ gsap, ScrollTrigger }) => {
      const els = gsap.utils.toArray<HTMLElement>('.revelar').filter((el) => el.getBoundingClientRect().top > innerHeight)
      gsap.set(els, { opacity: 0, y: 40 })
      ScrollTrigger.batch(els, {
        start: 'top 88%',
        once: true,
        onEnter: (b) => gsap.to(b, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.08 }),
      })
      document.fonts?.ready.then(() => ScrollTrigger.refresh())
    },
    [],
    tier !== 'static',
  )

  return (
    <LazyMotion features={motionFeatures} strict>
      <MotionConfig reducedMotion="user">
        <a href="#conteudo" className="sr-only z-[60] rounded-lg bg-ouro px-4 py-2 font-bold text-noite focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
          {t.skip}
        </a>
        <Nav />
        <main id="conteudo">
          <Hero tier={tier} />
          <Master tier={tier} />
          <World3D tier={tier} />
          <Heroes3D />
          <How tier={tier} />
          <Friends tier={tier} />
          <Features tier={tier} />
          <Trailer />
          <Faq />
          <Final tier={tier} />
        </main>
        <Footer />
      </MotionConfig>
    </LazyMotion>
  )
}
