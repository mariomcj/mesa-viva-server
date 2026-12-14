import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { buildD20, radialTexture } from './d20'
import { CandleLight, D20Mesh, Effects, Embers, Glow, Mist, Reflections, Stage, smoothstep, usePointerTilt, type SceneProps } from './common'

type HeroProps = SceneProps & { progress: React.MutableRefObject<number>; label: string }

/**
 * Hero: o d20 gira devagar e segue o mouse. Ao rolar a página (progress 0→1)
 * ele cai, quica, rola e para com o 20 virado para cima, num clarão.
 */
function HeroDie({ progress, tier }: HeroProps) {
  const holder = useRef<THREE.Group>(null)
  const spinner = useRef<THREE.Group>(null)
  const flashLight = useRef<THREE.PointLight>(null)
  const flareMat = useRef<THREE.SpriteMaterial>(null)
  const shadow = useRef<THREE.Mesh>(null)
  const glow = useRef(0)
  const tilt = usePointerTilt()
  const smooth = useRef({ x: 0, y: 0 })
  const viewport = useThree((s) => s.viewport)
  const d20 = useMemo(buildD20, [])
  const target = useMemo(() => d20.quatFor(20), [d20])
  const shadowTex = useMemo(() => radialTexture('rgba(0,0,0,0.85)', 'rgba(0,0,0,0)'), [])

  const tmp = useMemo(
    () => ({
      idle: new THREE.Quaternion(),
      tumble: new THREE.Quaternion(),
      tiltQ: new THREE.Quaternion(),
      e: new THREE.Euler(),
      axis: new THREE.Vector3(1, 0.35, 0.2).normalize(),
      lastIdle: new THREE.Quaternion(),
    }),
    [],
  )

  const wide = viewport.aspect > 1.05
  const scale = wide ? Math.min(1.15, viewport.height * 0.3) : Math.min(0.75, viewport.width * 0.25)
  const start = wide ? new THREE.Vector3(viewport.width * 0.2, 0.05, 0) : new THREE.Vector3(0, viewport.height * 0.245, 0)
  const end = wide ? new THREE.Vector3(0, 0.28, 0.2) : new THREE.Vector3(0, viewport.height * 0.12, 0.2)
  const floorY = end.y - scale * 1.05

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    const p = progress.current
    smooth.current.x = THREE.MathUtils.damp(smooth.current.x, tilt.current.x, 4, dt)
    smooth.current.y = THREE.MathUtils.damp(smooth.current.y, tilt.current.y, 4, dt)

    // giro lento enquanto ninguém rola a página
    tmp.e.set(t * 0.21, t * 0.33, t * 0.07)
    tmp.idle.setFromEuler(tmp.e)
    if (p < 0.02) tmp.lastIdle.copy(tmp.idle)
    const from = p < 0.02 ? tmp.idle : tmp.lastIdle

    // rolagem: cambalhotas que desaceleram e assentam na face 20
    const roll = smoothstep(0.04, 0.82, p)
    tmp.tumble.setFromAxisAngle(tmp.axis, roll * Math.PI * 5).premultiply(from)
    const settle = smoothstep(0.5, 0.86, p)
    spinner.current!.quaternion.slerpQuaternions(tmp.tumble, target, settle)

    // inclinação pelo mouse/celular, menor depois que o dado para
    const tiltK = 1 - settle * 0.7
    tmp.e.set(smooth.current.y * 0.35 * tiltK, smooth.current.x * 0.5 * tiltK, 0)
    tmp.tiltQ.setFromEuler(tmp.e)
    holder.current!.quaternion.copy(tmp.tiltQ)

    // queda com quiques que vão diminuindo
    const f = smoothstep(0.02, 0.86, p)
    const pos = holder.current!.position
    pos.lerpVectors(start, end, smoothstep(0, 0.6, p))
    const bounce = Math.abs(Math.cos(f * Math.PI * 3.5)) * Math.pow(1 - f, 2) * 1.6 * (p > 0.02 ? 1 : 0)
    const hover = Math.sin(t * 1.1) * 0.08 * (1 - settle)
    pos.y += bounce * smoothstep(0.02, 0.12, p) + hover
    holder.current!.scale.setScalar(scale * (1 + settle * (wide ? 0.04 : 0.4)))

    // clarão quando o 20 aparece
    const flash = smoothstep(0.84, 0.89, p) * (1 - smoothstep(0.9, 0.97, p) * 0.85)
    glow.current = smoothstep(0.82, 0.9, p) * 0.45 + flash * 0.4
    if (flashLight.current) flashLight.current.intensity = flash * (tier === 'high' ? 40 : 14)
    if (flareMat.current) flareMat.current.opacity = 0.22 + flash * 0.5
    if (shadow.current) {
      const h = pos.y - floorY
      shadow.current.position.set(pos.x, floorY, pos.z)
      const s = scale * (2.4 - Math.min(h, 2) * 0.4)
      shadow.current.scale.set(s, s, 1)
      ;(shadow.current.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.clamp(0.75 - h * 0.25, 0.15, 0.75) * smoothstep(0.0, 0.25, p)
    }
  })

  return (
    <>
      <group ref={holder}>
        <group ref={spinner}>
          <D20Mesh tier={tier} glow={glow} />
        </group>
        <Glow refMat={flareMat} color="#FF7A2A" scale={4.2} opacity={0.3} position={[0, 0, -1]} />
        <pointLight ref={flashLight} position={[0, 0, 3.2]} color="#FFD58A" intensity={0} distance={8} />
      </group>
      <mesh ref={shadow} rotation-x={-Math.PI / 2}>
        <planeGeometry />
        <meshBasicMaterial map={shadowTex} transparent opacity={0} depthWrite={false} />
      </mesh>
    </>
  )
}

export default function HeroScene(props: HeroProps) {
  const { tier } = props
  return (
    <Stage {...props} opaque camera={{ position: [0, 0, 7], fov: 35 }}>
      <fog attach="fog" args={['#0B0806', 7, 16]} />
      <ambientLight intensity={0.25} color="#ffd9b0" />
      <CandleLight position={[-2.5, 1.5, 3]} intensity={tier === 'high' ? 28 : 22} />
      <pointLight position={[3, -1, -2]} color="#5B8CFF" intensity={10} distance={10} />
      <Reflections tier={tier} />
      <HeroDie {...props} />
      <Mist count={tier === 'high' ? 5 : 3} />
      <Embers count={tier === 'high' ? 320 : 90} area={[11, 7, 5]} />
      <Embers count={tier === 'high' ? 120 : 30} area={[10, 6, 4]} color="#6b5a48" color2="#b8a081" size={14} speed={0.08} />
      <Effects tier={tier} bloom={1.05} />
    </Stage>
  )
}
