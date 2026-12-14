import { Suspense, useRef, useState, type ReactNode } from 'react'
import { useInView, useThreeReady, type Tier } from '../lib/perf'
import { D20Loader } from './Art'

/**
 * Lugar de uma cena 3D. Mostra a imagem estática até o 3D chegar, monta a cena
 * só quando ela se aproxima da tela e pausa a animação quando sai.
 */
export function SceneSlot({
  tier,
  className = '',
  fallback,
  loadingText,
  showLoader = true,
  children,
}: {
  tier: Tier
  className?: string
  fallback: ReactNode
  loadingText: string
  showLoader?: boolean
  children: (p: { tier: 'low' | 'high'; active: boolean; onReady: () => void }) => ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const { near, visible } = useInView(ref)
  const ready = useThreeReady(tier !== 'static')
  const [shown, setShown] = useState(false)
  const mount = tier !== 'static' && ready && near

  return (
    <div ref={ref} className={/\b(absolute|fixed)\b/.test(className) ? className : `relative ${className}`}>
      <div className={`absolute inset-0 flex items-center justify-center transition-opacity duration-1000 ${shown ? 'opacity-0' : 'opacity-100'}`} aria-hidden={shown}>
        {fallback}
        {mount && !shown && showLoader && (
          <div className="absolute inset-x-0 bottom-6 flex justify-center">
            <D20Loader text={loadingText} />
          </div>
        )}
      </div>
      {mount && (
        <div className={`absolute inset-0 transition-opacity duration-1000 ${shown ? 'opacity-100' : 'opacity-0'}`}>
          <Suspense fallback={null}>{children({ tier: tier as 'low' | 'high', active: visible, onReady: () => setShown(true) })}</Suspense>
        </div>
      )}
    </div>
  )
}
