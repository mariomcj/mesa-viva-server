import { useEffect, type DependencyList } from 'react'

type Anim = typeof import('./anim')
let animPromise: Promise<Anim> | null = null
/** GSAP, ScrollTrigger e Lenis chegam num pedaço separado, depois da primeira pintura. */
export function loadAnim() {
  return (animPromise ??= import('./anim'))
}

let lenis: InstanceType<Anim['Lenis']> | null = null
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Rolagem suave (Lenis) ligada ao relógio do GSAP, para o ScrollTrigger ficar em sincronia. */
export async function startSmoothScroll() {
  if (lenis || reduced()) return
  const { gsap, ScrollTrigger, Lenis } = await loadAnim()
  if (lenis) return
  lenis = new Lenis({ lerp: 0.1, smoothWheel: true, syncTouch: false })
  lenis.on('scroll', ScrollTrigger.update)
  gsap.ticker.add((time) => lenis?.raf(time * 1000))
  gsap.ticker.lagSmoothing(0)
}

export function scrollToId(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  if (lenis) lenis.scrollTo(el, { offset: -8, duration: 1.4 })
  else el.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth' })
  // leva o foco junto, para quem navega pelo teclado
  el.setAttribute('tabindex', '-1')
  el.focus({ preventScroll: true })
}

/** Roda animações GSAP dentro de um contexto que é desfeito ao desmontar. */
export function useGsap(setup: (a: Anim) => void, deps: DependencyList, enabled = true) {
  useEffect(() => {
    if (!enabled) return
    let alive = true
    let ctx: { revert: () => void } | null = null
    loadAnim().then((a) => {
      if (!alive) return
      ctx = a.gsap.context(() => setup(a))
    })
    return () => {
      alive = false
      ctx?.revert()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, enabled])
}
