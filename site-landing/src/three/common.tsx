import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { buildD20, makeD20Atlas, radialTexture } from './d20'
import { OG_MODE, type Tier } from '../lib/perf'

export type SceneProps = { tier: Exclude<Tier, 'static'>; active: boolean; onReady?: () => void }

/** Canvas com as regras de desempenho: pausa fora da tela, dpr menor no celular. */
export function Stage({
  tier,
  active,
  onReady,
  children,
  camera = { position: [0, 0, 6] as [number, number, number], fov: 35 },
  opaque = false,
  label,
}: SceneProps & { children: ReactNode; camera?: { position: [number, number, number]; fov: number }; opaque?: boolean; label: string }) {
  const [dpr, setDpr] = useState<number>(() => Math.min(window.devicePixelRatio || 1, tier === 'high' ? 2 : 1.5))
  return (
    <Canvas
      aria-label={label}
      role="img"
      frameloop={active ? 'always' : 'never'}
      dpr={dpr}
      camera={camera}
      gl={{ antialias: tier === 'high', alpha: !opaque, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: OG_MODE }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        requestAnimationFrame(() => requestAnimationFrame(() => onReady?.()))
      }}
      style={{ pointerEvents: 'none' }}
    >
      {opaque && <color attach="background" args={['#0B0806']} />}
      <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(1, d * 0.75))} flipflops={3} onFallback={() => setDpr(1)} />
      {children}
    </Canvas>
  )
}

/** Luzes de estúdio procedurais para os reflexos do metal (sem baixar HDR). */
export function Reflections({ tier }: { tier: SceneProps['tier'] }) {
  return (
    <Environment resolution={tier === 'high' ? 128 : 32} frames={1}>
      <Lightformer form="rect" intensity={4} color="#FF8A3D" position={[-4, 2, 3]} scale={[4, 2, 1]} />
      <Lightformer form="rect" intensity={3} color="#E8B04A" position={[4, 3, 2]} scale={[3, 3, 1]} />
      <Lightformer form="ring" intensity={2.5} color="#5B8CFF" position={[0, -1, -5]} scale={4} />
      <Lightformer form="rect" intensity={1.2} color="#FFE2B0" position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={[6, 6, 1]} />
    </Environment>
  )
}

export function Effects({ tier, bloom = 0.9 }: { tier: SceneProps['tier']; bloom?: number }) {
  if (tier !== 'high') return null
  return (
    <EffectComposer multisampling={0}>
      <Bloom mipmapBlur intensity={bloom} luminanceThreshold={0.55} luminanceSmoothing={0.25} radius={0.7} />
      <Vignette darkness={0.65} offset={0.25} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  )
}

/** O d20 de metal com números e runas que brilham. */
export function D20Mesh({ glow, tier, dim = 1 }: { glow?: React.MutableRefObject<number>; tier: SceneProps['tier']; dim?: number }) {
  const d20 = useMemo(buildD20, [])
  const [atlas, setAtlas] = useState<THREE.CanvasTexture | null>(null)
  const mat = useRef<THREE.MeshStandardMaterial>(null)
  const edgeMat = useRef<THREE.LineBasicMaterial>(null)

  useEffect(() => {
    let alive = true
    makeD20Atlas(tier === 'high' ? 1.25 : 0.8).then((t) => alive && setAtlas(t))
    return () => {
      alive = false
    }
  }, [tier])

  useFrame(({ clock }) => {
    const g = glow?.current ?? 0
    const flicker = 0.08 * Math.sin(clock.elapsedTime * 7.3) + 0.05 * Math.sin(clock.elapsedTime * 13.1)
    if (mat.current) mat.current.emissiveIntensity = (1.35 + flicker + g * 2.2) * dim
    if (edgeMat.current) edgeMat.current.opacity = (0.35 + g * 0.5 + flicker) * dim
  })

  if (!atlas) return null
  return (
    <group>
      <mesh geometry={d20.geometry}>
        <meshStandardMaterial
          ref={mat}
          color="#4a2c18"
          metalness={0.92}
          roughness={0.28}
          emissive="#ffffff"
          emissiveMap={atlas}
          emissiveIntensity={1.4}
          envMapIntensity={1.3}
          flatShading
        />
      </mesh>
      <lineSegments geometry={d20.edges} scale={1.002}>
        <lineBasicMaterial ref={edgeMat} color="#FFB060" transparent opacity={0.4} toneMapped={false} />
      </lineSegments>
    </group>
  )
}

/** Brasas e poeira subindo, tudo no shader (uma única chamada de desenho). */
export function Embers({
  count,
  area = [8, 6, 4],
  color = '#FF7A2A',
  color2 = '#E8B04A',
  size = 26,
  speed = 0.35,
}: {
  count: number
  area?: [number, number, number]
  color?: string
  color2?: string
  size?: number
  speed?: number
}) {
  const mat = useRef<THREE.ShaderMaterial>(null)
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const p = new Float32Array(count * 3)
    const s = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      p[i * 3] = (Math.random() - 0.5) * area[0]
      p[i * 3 + 1] = (Math.random() - 0.5) * area[1]
      p[i * 3 + 2] = (Math.random() - 0.5) * area[2]
      s[i] = Math.random()
    }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('seed', new THREE.BufferAttribute(s, 1))
    return g
  }, [count, area])

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uH: { value: area[1] },
      uSize: { value: size },
      uSpeed: { value: speed },
      uC1: { value: new THREE.Color(color) },
      uC2: { value: new THREE.Color(color2) },
      uPR: { value: Math.min(window.devicePixelRatio, 2) },
    }),
    [area, size, speed, color, color2],
  )

  useFrame((_, dt) => {
    if (mat.current) mat.current.uniforms.uTime.value += dt
  })

  return (
    <points geometry={geo} frustumCulled={false}>
      <shaderMaterial
        ref={mat}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        uniforms={uniforms}
        vertexShader={/* glsl */ `
          attribute float seed;
          uniform float uTime, uH, uSize, uSpeed, uPR;
          varying float vSeed; varying float vLife;
          void main(){
            vec3 p = position;
            float sp = uSpeed * (0.5 + seed);
            float y = mod(p.y + uH*0.5 + uTime*sp, uH);
            vLife = y / uH;
            p.y = y - uH*0.5;
            p.x += sin(uTime*0.7 + seed*20.0) * 0.25 * (0.4+seed);
            p.z += cos(uTime*0.5 + seed*13.0) * 0.15;
            vec4 mv = modelViewMatrix * vec4(p,1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = uSize * uPR * (0.35 + seed*0.9) / -mv.z;
            vSeed = seed;
          }`}
        fragmentShader={/* glsl */ `
          uniform vec3 uC1, uC2; uniform float uTime;
          varying float vSeed; varying float vLife;
          void main(){
            float d = length(gl_PointCoord - 0.5);
            float a = smoothstep(0.5, 0.0, d);
            a *= smoothstep(0.0, 0.15, vLife) * smoothstep(1.0, 0.6, vLife);
            a *= 0.55 + 0.45*sin(uTime*(3.0+vSeed*5.0) + vSeed*40.0);
            gl_FragColor = vec4(mix(uC1, uC2, vSeed) * 1.6, a);
          }`}
      />
    </points>
  )
}

/** Névoa: alguns planos com textura radial, bem transparentes, à deriva. */
export function Mist({ count = 4, color = '#8a5a3a', opacity = 0.09, spread = 6 }: { count?: number; color?: string; opacity?: number; spread?: number }) {
  const tex = useMemo(() => radialTexture('rgba(255,255,255,0.9)', 'rgba(255,255,255,0)', 128), [])
  const group = useRef<THREE.Group>(null)
  const seeds = useMemo(() => Array.from({ length: count }, (_, i) => ({ x: (i / count - 0.5) * spread, y: -1.2 + Math.random() * 0.8, s: 4 + Math.random() * 3, p: Math.random() * 6 })), [count, spread])
  useFrame(({ clock }) => {
    group.current?.children.forEach((m, i) => {
      const s = seeds[i]
      m.position.x = s.x + Math.sin(clock.elapsedTime * 0.06 + s.p) * 1.2
      m.position.y = s.y + Math.sin(clock.elapsedTime * 0.09 + s.p) * 0.2
    })
  })
  return (
    <group ref={group}>
      {seeds.map((s, i) => (
        <mesh key={i} position={[s.x, s.y, -1.5 - i * 0.3]} scale={[s.s * 1.8, s.s * 0.7, 1]}>
          <planeGeometry />
          <meshBasicMaterial map={tex} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      ))}
    </group>
  )
}

/** Um brilho (sprite) aditivo, que funciona mesmo sem bloom. */
export function Glow({ color = '#FF6A1A', scale = 3, opacity = 0.5, position = [0, 0, -0.5] as [number, number, number], refMat }: { color?: string; scale?: number; opacity?: number; position?: [number, number, number]; refMat?: React.Ref<THREE.SpriteMaterial> }) {
  const tex = useMemo(() => radialTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 128), [])
  return (
    <sprite position={position} scale={[scale, scale, 1]}>
      <spriteMaterial ref={refMat} map={tex} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </sprite>
  )
}

/** Luz que pulsa como chama de vela. */
export function CandleLight({ position, intensity = 18, color = '#FF8A3D', distance = 12 }: { position: [number, number, number]; intensity?: number; color?: string; distance?: number }) {
  const l = useRef<THREE.PointLight>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (l.current) l.current.intensity = intensity * (0.82 + 0.1 * Math.sin(t * 5.1) + 0.06 * Math.sin(t * 11.7 + 1.3) + 0.04 * Math.sin(t * 23.0))
  })
  return <pointLight ref={l} position={position} color={color} intensity={intensity} distance={distance} decay={1.6} />
}

/** Ponteiro (mouse) ou inclinação do celular, normalizados entre -1 e 1. */
export function usePointerTilt() {
  const v = useRef({ x: 0, y: 0 })
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      v.current.x = (e.clientX / innerWidth) * 2 - 1
      v.current.y = (e.clientY / innerHeight) * 2 - 1
    }
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return
      v.current.x = THREE.MathUtils.clamp(e.gamma / 30, -1, 1)
      v.current.y = THREE.MathUtils.clamp((e.beta - 45) / 30, -1, 1)
    }
    addEventListener('pointermove', onMove, { passive: true })
    addEventListener('deviceorientation', onTilt, { passive: true })
    return () => {
      removeEventListener('pointermove', onMove)
      removeEventListener('deviceorientation', onTilt)
    }
  }, [])
  return v
}

export const smoothstep = (a: number, b: number, x: number) => {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Aponta a câmera para um ponto (a câmera padrão olha reto para -z). */
export function LookAt({ target }: { target: [number, number, number] }) {
  const camera = useThree((s) => s.camera)
  useEffect(() => {
    camera.lookAt(...target)
    camera.updateProjectionMatrix()
  }, [camera, target])
  return null
}
