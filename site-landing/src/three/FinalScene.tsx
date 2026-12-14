import { useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { CandleLight, D20Mesh, Effects, Embers, Glow, Mist, Reflections, Stage, usePointerTilt, type SceneProps } from './common'

/** O d20 de volta, ao fundo da chamada final, girando devagar entre as brasas. */
function FinalDie({ tier }: SceneProps) {
  const g = useRef<THREE.Group>(null)
  const glow = useRef(0.35)
  const tilt = usePointerTilt()
  const vp = useThree((s) => s.viewport)
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    if (!g.current) return
    g.current.rotation.x = t * 0.12 + tilt.current.y * 0.2
    g.current.rotation.y = t * 0.18 + tilt.current.x * 0.3
    g.current.position.y = Math.sin(t * 0.8) * 0.12
    glow.current = 0.3 + 0.15 * Math.sin(t * 1.3)
    void dt
  })
  const s = Math.min(1.2, vp.height * 0.3)
  const wide = vp.aspect > 1.05
  return (
    <group position={wide ? [vp.width * 0.36, -0.2, -2.5] : [0, vp.height * 0.18, -3]}>
      <group ref={g} scale={s}>
        <D20Mesh tier={tier} glow={glow} dim={0.55} />
      </group>
      <Glow color="#FF6A1A" scale={s * 5} opacity={0.22} position={[0, 0, -1]} />
    </group>
  )
}

export default function FinalScene(props: SceneProps & { label: string }) {
  const { tier } = props
  return (
    <Stage {...props} opaque camera={{ position: [0, 0, 7], fov: 35 }}>
      <fog attach="fog" args={['#0B0806', 6, 13]} />
      <ambientLight intensity={0.2} />
      <CandleLight position={[-2.5, 1.8, 2]} intensity={20} />
      <pointLight position={[2.5, -1.5, 0]} color="#5B8CFF" intensity={8} distance={9} />
      <Reflections tier={tier} />
      <FinalDie {...props} />
      <Mist count={3} opacity={0.07} />
      <Embers count={tier === 'high' ? 260 : 70} area={[12, 7, 5]} />
      <Effects tier={tier} bloom={0.8} />
    </Stage>
  )
}
