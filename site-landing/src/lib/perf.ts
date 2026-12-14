import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react'

export type Tier = 'static' | 'low' | 'high'

/** ?og: modo usado só para gerar a imagem de compartilhamento (sem menu e sem botões). */
export const OG_MODE = typeof location !== 'undefined' && new URLSearchParams(location.search).has('og')
if (OG_MODE) document.documentElement.classList.add('og')

const rmQuery = '(prefers-reduced-motion: reduce)'

function subscribeRM(cb: () => void) {
  const mq = matchMedia(rmQuery)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}

export function useReducedMotion() {
  return useSyncExternalStore(subscribeRM, () => matchMedia(rmQuery).matches, () => false)
}

let webglOk: boolean | null = null
function hasWebGL() {
  if (webglOk !== null) return webglOk
  try {
    const c = document.createElement('canvas')
    webglOk = !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    webglOk = false
  }
  return webglOk
}

export function isMobileLike() {
  const coarse = matchMedia('(pointer: coarse)').matches
  const small = Math.min(screen.width, screen.height) < 820
  const cores = navigator.hardwareConcurrency || 4
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8
  return (coarse && small) || cores <= 4 || mem <= 4
}

/** static = sem 3D (movimento reduzido ou sem WebGL); low = celular; high = computador. */
export function useTier(): Tier {
  const reduced = useReducedMotion()
  if (OG_MODE) return 'high'
  if (reduced || !hasWebGL()) return 'static'
  return isMobileLike() ? 'low' : 'high'
}

/**
 * Libera o 3D só depois que a página já carregou e ficou ociosa,
 * ou na primeira interação — assim ele não pesa no carregamento inicial.
 */
let readyPromise: Promise<void> | null = null
export function whenThreeReady() {
  if (readyPromise) return readyPromise
  readyPromise = new Promise<void>((resolve) => {
    if (OG_MODE) return resolve()
    let done = false
    const go = () => {
      if (done) return
      done = true
      events.forEach((e) => removeEventListener(e, go))
      resolve()
    }
    const events = ['pointerdown', 'keydown', 'touchstart', 'wheel'] as const
    events.forEach((e) => addEventListener(e, go, { passive: true, once: true }))
    const idle = () => {
      const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
      setTimeout(() => (ric ? ric(go, { timeout: 2500 }) : go()), 1200)
    }
    if (document.readyState === 'complete') idle()
    else addEventListener('load', idle, { once: true })
  })
  return readyPromise
}

export function useThreeReady(enabled: boolean) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!enabled) return
    let alive = true
    whenThreeReady().then(() => alive && setReady(true))
    return () => {
      alive = false
    }
  }, [enabled])
  return ready
}

/** near = já passou perto da tela (monta); visible = está na tela agora (anima). */
export function useInView(ref: RefObject<Element | null>, margin = '60% 0px') {
  const [near, setNear] = useState(false)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const a = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: margin })
    const b = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '10% 0px' })
    a.observe(el)
    b.observe(el)
    return () => {
      a.disconnect()
      b.disconnect()
    }
  }, [ref, margin])
  return { near, visible }
}
