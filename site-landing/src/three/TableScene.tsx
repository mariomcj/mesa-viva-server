import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Line, RoundedBox } from '@react-three/drei'
import { CandleLight, Embers, Glow, LookAt, Reflections, Stage, type SceneProps } from './common'

const LOOK: [number, number, number] = [0, 0.15, -0.9]

type TableProps = SceneProps & { label: string; round: string; turn: string }

const PLAYERS = [
  { name: 'Lyra', color: '#FF6A1A' },
  { name: 'Bram', color: '#E8B04A' },
  { name: 'Kael', color: '#5B8CFF' },
  { name: 'Nix', color: '#b07cff' },
]

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** Mapa de combate: grade, paredes, aliados e inimigos. */
function drawMap(g: CanvasRenderingContext2D, w: number, h: number, header?: [string, string]) {
  g.fillStyle = '#17100b'
  g.fillRect(0, 0, w, h)
  const cell = Math.round(w / 16)
  // piso de pedra
  for (let y = 0; y < h; y += cell)
    for (let x = 0; x < w; x += cell) {
      g.fillStyle = `rgba(120,90,60,${0.12 + ((x * 7 + y * 13) % 5) * 0.025})`
      g.fillRect(x + 1, y + 1, cell - 2, cell - 2)
    }
  g.strokeStyle = 'rgba(232,176,74,0.22)'
  g.lineWidth = 1
  for (let x = 0; x <= w; x += cell) {
    g.beginPath()
    g.moveTo(x, 0)
    g.lineTo(x, h)
    g.stroke()
  }
  for (let y = 0; y <= h; y += cell) {
    g.beginPath()
    g.moveTo(0, y)
    g.lineTo(w, y)
    g.stroke()
  }
  // paredes
  g.fillStyle = '#3a2a1e'
  ;[
    [2, 2, 5, 1],
    [2, 2, 1, 4],
    [10, 1, 4, 1],
    [13, 1, 1, 5],
    [6, 7, 1, 3],
  ].forEach(([x, y, a, b]) => g.fillRect(x * cell, y * cell, a * cell, b * cell))
  // área de magia
  g.fillStyle = 'rgba(91,140,255,0.18)'
  g.beginPath()
  g.arc(10.5 * cell, 5.5 * cell, cell * 2.2, 0, Math.PI * 2)
  g.fill()
  const token = (x: number, y: number, color: string, label: string) => {
    g.beginPath()
    g.arc(x * cell, y * cell, cell * 0.38, 0, Math.PI * 2)
    g.fillStyle = color
    g.shadowColor = color
    g.shadowBlur = cell * 0.4
    g.fill()
    g.shadowBlur = 0
    g.fillStyle = '#0B0806'
    g.font = `700 ${Math.round(cell * 0.42)}px Cinzel, Georgia, serif`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(label, x * cell, y * cell + 1)
  }
  PLAYERS.forEach((p, i) => token(4.5 + i * 1.0, 6.5 + (i % 2), p.color, p.name[0]))
  token(10.5, 4.5, '#c0392b', 'G')
  token(11.5, 5.5, '#c0392b', 'G')
  token(9.5, 6.5, '#8e1f14', 'O')
  if (header) {
    g.fillStyle = 'rgba(11,8,6,0.8)'
    g.fillRect(0, 0, w, cell * 1.1)
    g.fillStyle = '#E8B04A'
    g.font = `700 ${Math.round(cell * 0.55)}px Cinzel, Georgia, serif`
    g.textAlign = 'left'
    g.textBaseline = 'middle'
    g.fillText(header[0], cell * 0.4, cell * 0.55)
    g.fillStyle = '#FF6A1A'
    g.textAlign = 'right'
    g.fillText(header[1], w - cell * 0.4, cell * 0.55)
  }
}

function PlayerPhone({ angle, radius, player, tier }: { angle: number; radius: number; player: (typeof PLAYERS)[number]; tier: SceneProps['tier'] }) {
  const tex = useMemo(
    () =>
      canvasTex(160, 320, (g) => {
        g.fillStyle = '#120c08'
        g.fillRect(0, 0, 160, 320)
        g.fillStyle = player.color
        g.globalAlpha = 0.25
        g.fillRect(0, 0, 160, 320)
        g.globalAlpha = 1
        g.beginPath()
        g.arc(80, 110, 44, 0, Math.PI * 2)
        g.fillStyle = player.color
        g.fill()
        g.fillStyle = '#0B0806'
        g.font = '700 50px Cinzel, Georgia, serif'
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText(player.name[0], 80, 113)
        g.fillStyle = '#F3E6D3'
        g.font = '700 26px Cinzel, Georgia, serif'
        g.fillText(player.name, 80, 190)
        g.fillStyle = 'rgba(255,255,255,0.12)'
        g.fillRect(24, 226, 112, 12)
        g.fillStyle = '#4caf50'
        g.fillRect(24, 226, 80, 12)
      }),
    [player],
  )
  const x = Math.cos(angle) * radius
  const z = Math.sin(angle) * radius
  return (
    <group position={[x, 0.9, z]} rotation-y={-angle + Math.PI / 2}>
      <RoundedBox args={[0.5, 1.0, 0.06]} radius={0.06} smoothness={tier === 'high' ? 4 : 2}>
        <meshStandardMaterial color="#1a1410" metalness={0.8} roughness={0.35} />
      </RoundedBox>
      <mesh position={[0, 0, 0.032]}>
        <planeGeometry args={[0.44, 0.92]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0, -0.032]} rotation-y={Math.PI}>
        <planeGeometry args={[0.44, 0.92]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  )
}

function Table({ tier, round, turn }: TableProps) {
  const orbit = useRef<THREE.Group>(null)
  const sparks = useRef<THREE.Group>(null)
  const lines = useRef<(THREE.Object3D | null)[]>([])
  const radius = 3
  const center = new THREE.Vector3(0, 0.25, 0)
  const top = useMemo(() => canvasTex(1024, 1024, (g) => {
    drawMap(g, 1024, 1024)
    // borda redonda: escurece fora do círculo
    const grd = g.createRadialGradient(512, 512, 380, 512, 512, 512)
    grd.addColorStop(0, 'rgba(11,8,6,0)')
    grd.addColorStop(1, 'rgba(11,8,6,0.95)')
    g.fillStyle = grd
    g.fillRect(0, 0, 1024, 1024)
  }), [])
  const tv = useMemo(() => canvasTex(1024, 576, (g) => drawMap(g, 1024, 576, [round, turn])), [round, turn])

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    if (orbit.current) orbit.current.rotation.y += dt * 0.18
    lines.current.forEach((l) => {
      const m = (l as unknown as { material?: { dashOffset: number } })?.material
      if (m) m.dashOffset -= dt * 0.8
    })
    sparks.current?.children.forEach((s, i) => {
      const k = (t * 0.5 + i * 0.25) % 1
      const a = (i / PLAYERS.length) * Math.PI * 2
      s.position.set(Math.cos(a) * radius * (1 - k), 0.9 + (0.25 - 0.9) * k, Math.sin(a) * radius * (1 - k))
    })
  })

  return (
    <>
      {/* mesa */}
      <group position={[0, 0, 0]}>
        <mesh position={[0, 0.05, 0]}>
          <cylinderGeometry args={[2.25, 2.1, 0.22, tier === 'high' ? 64 : 40]} />
          <meshStandardMaterial color="#3b2416" roughness={0.7} metalness={0.15} />
        </mesh>
        <mesh position={[0, 0.162, 0]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[2.05, tier === 'high' ? 64 : 40]} />
          <meshStandardMaterial map={top} emissiveMap={top} emissive="#ffffff" emissiveIntensity={0.35} roughness={0.85} />
        </mesh>
        {/* velas */}
        {[
          [-1.75, 0.95],
          [1.6, -1.1],
        ].map(([x, z], i) => (
          <group key={i} position={[x, 0.3, z]}>
            <mesh>
              <cylinderGeometry args={[0.07, 0.08, 0.3, 12]} />
              <meshStandardMaterial color="#e9dcc3" roughness={0.9} />
            </mesh>
            <Glow color="#FFB347" scale={0.45} opacity={0.95} position={[0, 0.24, 0]} />
            <Glow color="#FF6A1A" scale={1.6} opacity={0.35} position={[0, 0.24, 0]} />
          </group>
        ))}
      </group>
      <CandleLight position={[0, 1.4, 0.4]} intensity={16} distance={9} />

      {/* celulares em órbita, ligados por linhas de luz */}
      <group ref={orbit}>
        {PLAYERS.map((p, i) => {
          const a = (i / PLAYERS.length) * Math.PI * 2
          const end: [number, number, number] = [Math.cos(a) * radius, 0.9, Math.sin(a) * radius]
          return (
            <group key={p.name}>
              <PlayerPhone angle={a} radius={radius} player={p} tier={tier} />
              <Line
                ref={(el) => {
                  lines.current[i] = el as unknown as THREE.Object3D
                }}
                points={[end, [center.x, center.y, center.z]]}
                color={p.color}
                lineWidth={2}
                dashed
                dashSize={0.18}
                gapSize={0.12}
                transparent
                opacity={0.85}
                toneMapped={false}
              />
            </group>
          )
        })}
        <group ref={sparks}>
          {PLAYERS.map((p) => (
            <Glow key={p.name} color={p.color} scale={0.35} opacity={1} position={[0, 0, 0]} />
          ))}
        </group>
      </group>

      {/* TV com o mapa de combate */}
      <group position={[0, 2.15, -3.6]}>
        <RoundedBox args={[4.1, 2.45, 0.14]} radius={0.06} smoothness={2}>
          <meshStandardMaterial color="#120d0a" metalness={0.6} roughness={0.4} />
        </RoundedBox>
        <mesh position={[0, 0, 0.072]}>
          <planeGeometry args={[3.92, 2.2]} />
          <meshBasicMaterial map={tv} toneMapped={false} />
        </mesh>
        <Glow color="#5B8CFF" scale={6.5} opacity={0.22} position={[0, 0, -0.3]} />
      </group>
      <Line points={[[0, 0.3, 0], [0, 1.0, -1.8], [0, 1.4, -3.5]]} color="#5B8CFF" lineWidth={1.5} dashed dashSize={0.1} gapSize={0.1} transparent opacity={0.6} toneMapped={false} />
    </>
  )
}

export default function TableScene(props: TableProps) {
  const { tier } = props
  return (
    <Stage {...props} camera={{ position: [0, 3.3, 7.4], fov: 38 }}>
      <LookAt target={LOOK} />
      <ambientLight intensity={0.35} />
      <pointLight position={[4, 3, 2]} color="#5B8CFF" intensity={10} distance={12} />
      <Reflections tier={tier} />
      <group position={[0, -1.1, 0]} rotation-x={0.05}>
        <Table {...props} />
      </group>
      <Embers count={tier === 'high' ? 140 : 40} area={[10, 6, 8]} size={20} />
    </Stage>
  )
}
