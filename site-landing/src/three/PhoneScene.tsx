import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Float, RoundedBox } from '@react-three/drei'
import { CandleLight, Embers, Glow, Reflections, Stage, usePointerTilt, type SceneProps } from './common'

export type ChatMsg = { who: 'm' | 'p'; text: string }
type PhoneProps = SceneProps & { chat: ChatMsg[]; title: string; live: string; master: string; player: string; label: string }

const W = 512
const H = 1080

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number) {
  const words = text.split(' ')
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const test = line ? line + ' ' + w : w
    if (ctx.measureText(test).width > max && line) {
      lines.push(line)
      line = w
    } else line = test
  }
  if (line) lines.push(line)
  return lines
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

/** Desenha a tela do app com as n primeiras mensagens. */
function drawChat(ctx: CanvasRenderingContext2D, p: Omit<PhoneProps, keyof SceneProps | 'label'>, n: number) {
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, '#1a0f0a')
  g.addColorStop(1, '#0b0806')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)

  // cabeçalho
  ctx.fillStyle = 'rgba(42,20,80,0.55)'
  ctx.fillRect(0, 0, W, 132)
  ctx.fillStyle = '#E8B04A'
  ctx.font = '700 34px Cinzel, Georgia, serif'
  ctx.fillText(p.title, 32, 72)
  ctx.fillStyle = '#5B8CFF'
  ctx.beginPath()
  ctx.arc(40, 104, 7, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#b9c8ff'
  ctx.font = '500 21px "Inter Variable", Inter, sans-serif'
  ctx.fillText(p.live, 56, 111)

  // mensagens
  ctx.font = '400 29px "Inter Variable", Inter, sans-serif'
  const blocks = p.chat.slice(0, n).map((m) => ({ m, lines: wrap(ctx, m.text, W - 130) }))
  const lh = 38
  const heights = blocks.map((b) => b.lines.length * lh + 72)
  let total = heights.reduce((a, b) => a + b, 0)
  let skip = 0
  while (total > H - 300 && skip < blocks.length - 1) total -= heights[skip++]
  let y = 168
  blocks.slice(skip).forEach(({ m, lines }) => {
    const isM = m.who === 'm'
    const bw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 44
    const bh = lines.length * lh + 26
    const x = isM ? 28 : W - 28 - bw
    ctx.font = '600 22px "Inter Variable", Inter, sans-serif'
    ctx.fillStyle = isM ? '#8fb0ff' : '#ffb27a'
    ctx.textAlign = isM ? 'left' : 'right'
    ctx.fillText(isM ? p.master : p.player, isM ? x + 6 : x + bw - 6, y)
    ctx.textAlign = 'left'
    roundRect(ctx, x, y + 12, bw, bh, 20)
    ctx.fillStyle = isM ? 'rgba(42,20,80,0.95)' : 'rgba(110,45,12,0.92)'
    ctx.fill()
    ctx.strokeStyle = isM ? 'rgba(91,140,255,0.6)' : 'rgba(255,106,26,0.55)'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.fillStyle = '#F3E6D3'
    ctx.font = '400 29px "Inter Variable", Inter, sans-serif'
    lines.forEach((l, i) => ctx.fillText(l, x + 22, y + 50 + i * lh))
    y += bh + 46
  })

  // barra de fala
  roundRect(ctx, 24, H - 118, W - 48, 84, 42)
  ctx.fillStyle = 'rgba(255,255,255,0.06)'
  ctx.fill()
  ctx.fillStyle = '#FF6A1A'
  ctx.beginPath()
  ctx.arc(W - 70, H - 76, 32, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#1a0f0a'
  roundRect(ctx, W - 78, H - 96, 16, 28, 8)
  ctx.fill()
  ctx.fillRect(W - 71, H - 64, 2, 10)
}

function Phone({ tier, chat, title, live, master, player }: PhoneProps) {
  const canvas = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    return c
  }, [])
  const tex = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 4
    return t
  }, [canvas])
  const shown = useRef(0)
  const speakingSince = useRef(-10)
  const rings = useRef<THREE.Group>(null)
  const arcs = useRef<THREE.Group>(null)
  const bars = useRef<THREE.Group>(null)
  const tiltGroup = useRef<THREE.Group>(null)
  const tilt = usePointerTilt()
  const p = { chat, title, live, master, player }

  useEffect(() => {
    let alive = true
    document.fonts.ready.then(() => {
      if (!alive) return
      drawChat(canvas.getContext('2d')!, p, Math.max(shown.current, 1))
      tex.needsUpdate = true
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat, title, live, master, player])

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    // uma mensagem nova a cada 2,6 s; recomeça depois de uma pausa
    const cycle = chat.length * 2.6 + 4
    const n = Math.min(chat.length, 1 + Math.floor((t % cycle) / 2.6))
    if (n !== shown.current) {
      shown.current = n
      drawChat(canvas.getContext('2d')!, p, n)
      tex.needsUpdate = true
      if (chat[n - 1]?.who === 'm') speakingSince.current = t
    }
    const speaking = t - speakingSince.current < 2.4 ? 1 : 0.25

    rings.current?.children.forEach((m, i) => {
      const k = ((t * 0.45 + i / 4) % 1)
      m.scale.setScalar(0.62 + k * 0.75)
      ;((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (1 - k) * (1 - k) * 0.6 * speaking
    })
    arcs.current?.children.forEach((m, i) => {
      ;((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (0.2 + 0.8 * Math.max(0, Math.sin(t * 6 - i * 0.9))) * speaking
    })
    bars.current?.children.forEach((m, i) => {
      m.scale.y = 0.25 + speaking * (0.5 + 0.5 * Math.abs(Math.sin(t * (7 + i * 1.7) + i)))
    })
    if (tiltGroup.current) {
      tiltGroup.current.rotation.y = THREE.MathUtils.damp(tiltGroup.current.rotation.y, -0.25 + tilt.current.x * 0.3, 3, dt)
      tiltGroup.current.rotation.x = THREE.MathUtils.damp(tiltGroup.current.rotation.x, tilt.current.y * 0.15, 3, dt)
    }
  })

  return (
    <group ref={tiltGroup}>
      <Float speed={1.4} rotationIntensity={0.35} floatIntensity={0.7}>
        <RoundedBox args={[1.6, 3.3, 0.16]} radius={0.16} smoothness={tier === 'high' ? 5 : 3}>
          <meshStandardMaterial color="#1a1410" metalness={0.85} roughness={0.3} envMapIntensity={1.2} />
        </RoundedBox>
        <mesh position={[0, 0, 0.082]}>
          <planeGeometry args={[1.46, 3.08]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
        {/* barras da voz do Mestre, por cima da tela */}
        <group ref={bars} position={[-0.42, -1.27, 0.09]}>
          {Array.from({ length: 9 }, (_, i) => (
            <mesh key={i} position={[i * 0.075, 0, 0]}>
              <boxGeometry args={[0.035, 0.16, 0.004]} />
              <meshBasicMaterial color="#5B8CFF" toneMapped={false} />
            </mesh>
          ))}
        </group>
        {/* ondas sonoras saindo do aparelho */}
        <group ref={rings} position={[0, 0, -0.12]}>
          {Array.from({ length: 4 }, (_, i) => (
            <mesh key={i}>
              <ringGeometry args={[1.75, 1.8, 96]} />
              <meshBasicMaterial color="#5B8CFF" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
            </mesh>
          ))}
        </group>
        <group ref={arcs} position={[0.95, 1.2, 0]}>
          {[0.18, 0.32, 0.46].map((r, i) => (
            <mesh key={i} rotation-z={-Math.PI / 4}>
              <ringGeometry args={[r, r + 0.035, 32, 1, 0, Math.PI / 2]} />
              <meshBasicMaterial color="#8fb0ff" transparent opacity={0.5} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
            </mesh>
          ))}
        </group>
        <Glow color="#2A1450" scale={6} opacity={0.9} position={[0, 0, -0.6]} />
        <Glow color="#5B8CFF" scale={3.2} opacity={0.25} position={[0, 0.2, -0.4]} />
      </Float>
    </group>
  )
}

export default function PhoneScene(props: PhoneProps) {
  const { tier } = props
  return (
    <Stage {...props} camera={{ position: [0, 0, 6.4], fov: 35 }}>
      <ambientLight intensity={0.3} />
      <CandleLight position={[-3, 2, 3]} intensity={14} />
      <pointLight position={[3, 1, 2]} color="#5B8CFF" intensity={12} distance={10} />
      <Reflections tier={tier} />
      <Phone {...props} />
      <Embers count={tier === 'high' ? 90 : 30} area={[6, 6, 3]} color="#5B8CFF" color2="#b9a6ff" size={18} speed={0.2} />
    </Stage>
  )
}
