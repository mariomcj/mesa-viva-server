import * as THREE from 'three'

/**
 * d20 gerado em código: icosaedro com uma face por célula de um atlas 5×4.
 * Faces opostas somam 21, como num dado de verdade.
 */
const COLS = 5
const ROWS = 4
const CELL = 200
// triângulo equilátero dentro da célula (coordenadas locais 0..1, y para cima)
const TA = [0.5, 0.93]
const TB = [0.06, 0.17]
const TC = [0.94, 0.17]

export type D20 = {
  geometry: THREE.BufferGeometry
  edges: THREE.EdgesGeometry
  /** rotação que deixa a face pedida de frente para a câmera (+z), com o número em pé */
  quatFor: (label: number) => THREE.Quaternion
}

let cached: D20 | null = null

export function buildD20(): D20 {
  if (cached) return cached
  const base = new THREE.IcosahedronGeometry(1, 0)
  const src = base.getAttribute('position')
  const nFaces = src.count / 3

  type Face = { a: THREE.Vector3; b: THREE.Vector3; c: THREE.Vector3; n: THREE.Vector3; center: THREE.Vector3 }
  const faces: Face[] = []
  for (let i = 0; i < nFaces; i++) {
    const a = new THREE.Vector3().fromBufferAttribute(src, i * 3)
    let b = new THREE.Vector3().fromBufferAttribute(src, i * 3 + 1)
    let c = new THREE.Vector3().fromBufferAttribute(src, i * 3 + 2)
    const center = a.clone().add(b).add(c).divideScalar(3)
    let n = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
    if (n.dot(center) < 0) {
      ;[b, c] = [c, b]
      n = n.negate()
    }
    faces.push({ a, b, c, n, center })
  }

  // números: pares opostos somam 21
  const labels = new Array<number>(nFaces).fill(0)
  let k = 1
  for (let i = 0; i < nFaces; i++) {
    if (labels[i]) continue
    labels[i] = k
    let best = -1
    let bestDot = 2
    for (let j = 0; j < nFaces; j++) {
      if (labels[j]) continue
      const d = faces[i].n.dot(faces[j].n)
      if (d < bestDot) {
        bestDot = d
        best = j
      }
    }
    if (best >= 0) labels[best] = 21 - k
    k++
  }

  const pos = new Float32Array(nFaces * 9)
  const uv = new Float32Array(nFaces * 6)
  const quats = new Map<number, THREE.Quaternion>()

  faces.forEach((f, i) => {
    const label = labels[i]
    const cell = label - 1
    const col = cell % COLS
    const row = Math.floor(cell / COLS)
    const toUV = (p: number[]) => [(col + p[0]) / COLS, 1 - (row + 1) / ROWS + p[1] / ROWS]
    ;[f.a, f.b, f.c].forEach((v, j) => pos.set([v.x, v.y, v.z], i * 9 + j * 3))
    ;[TA, TB, TC].forEach((p, j) => uv.set(toUV(p), i * 6 + j * 2))

    // o "alto" do número aponta para o vértice a (mas a partir do centro do texto)
    const up = f.a.clone().sub(f.center).normalize()
    const right = up.clone().cross(f.n).normalize()
    const m = new THREE.Matrix4().makeBasis(right, up, f.n).transpose()
    quats.set(label, new THREE.Quaternion().setFromRotationMatrix(m))
  })

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  geometry.computeVertexNormals()
  const edges = new THREE.EdgesGeometry(geometry, 1)
  base.dispose()

  cached = { geometry, edges, quatFor: (l) => quats.get(l)!.clone() }
  return cached
}

function rng(seed: number) {
  let s = seed * 9301 + 49297
  return () => {
    s = (s * 9301 + 49297) % 233280
    return s / 233280
  }
}

/** Uma runa feita de traços: haste e um ou dois galhos. */
function rune(ctx: CanvasRenderingContext2D, r: () => number, h: number) {
  ctx.beginPath()
  ctx.moveTo(0, -h / 2)
  ctx.lineTo(0, h / 2)
  const kind = Math.floor(r() * 5)
  const w = h * 0.45
  if (kind === 0) {
    ctx.moveTo(0, -h / 2)
    ctx.lineTo(w, -h / 6)
    ctx.moveTo(0, -h / 6)
    ctx.lineTo(w, h / 6)
  } else if (kind === 1) {
    ctx.moveTo(0, -h / 4)
    ctx.lineTo(w, -h / 2)
    ctx.moveTo(0, -h / 4)
    ctx.lineTo(-w, -h / 2)
  } else if (kind === 2) {
    ctx.moveTo(0, -h / 2)
    ctx.lineTo(w, 0)
    ctx.lineTo(0, h / 2)
  } else if (kind === 3) {
    ctx.moveTo(-w, -h / 4)
    ctx.lineTo(w, h / 4)
  } else {
    ctx.moveTo(0, 0)
    ctx.lineTo(w, -h / 3)
    ctx.moveTo(0, 0)
    ctx.lineTo(-w, h / 3)
  }
  ctx.stroke()
}

/** Atlas emissivo: números dourados e runas que brilham sobre fundo preto. */
export async function makeD20Atlas(scale = 1): Promise<THREE.CanvasTexture> {
  try {
    await document.fonts.load('700 80px Cinzel')
  } catch {
    /* usa a fonte reserva */
  }
  const cs = Math.round(CELL * scale)
  const canvas = document.createElement('canvas')
  canvas.width = cs * COLS
  canvas.height = cs * ROWS
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  for (let label = 1; label <= 20; label++) {
    const cell = label - 1
    const col = cell % COLS
    const row = Math.floor(cell / COLS)
    const px = (p: number[]) => [(col + p[0]) * cs, (row + 1 - p[1]) * cs] as const
    const A = px(TA)
    const B = px(TB)
    const C = px(TC)
    const cx = (A[0] + B[0] + C[0]) / 3
    const cy = (A[1] + B[1] + C[1]) / 3
    const r = rng(label * 17)

    // filete fino na borda da face
    ctx.save()
    ctx.strokeStyle = 'rgba(255,140,60,0.55)'
    ctx.lineWidth = 2 * scale
    ctx.beginPath()
    const inset = (P: readonly [number, number]) => [cx + (P[0] - cx) * 0.9, cy + (P[1] - cy) * 0.9]
    const [a, b, c] = [inset(A), inset(B), inset(C)]
    ctx.moveTo(a[0], a[1])
    ctx.lineTo(b[0], b[1])
    ctx.lineTo(c[0], c[1])
    ctx.closePath()
    ctx.stroke()

    // runas ao longo das três bordas
    ctx.strokeStyle = 'rgba(255,170,80,0.75)'
    ctx.lineWidth = 2.2 * scale
    ctx.lineCap = 'round'
    ctx.shadowColor = '#FF6A1A'
    ctx.shadowBlur = 6 * scale
    const edges: [number[], number[]][] = [
      [a, b],
      [b, c],
      [c, a],
    ]
    for (const [p, q] of edges) {
      const ang = Math.atan2(q[1] - p[1], q[0] - p[0])
      for (let t = 0.3; t <= 0.71; t += 0.2) {
        const x = p[0] + (q[0] - p[0]) * t
        const y = p[1] + (q[1] - p[1]) * t
        const ix = x + (cx - x) * 0.2
        const iy = y + (cy - y) * 0.2
        ctx.save()
        ctx.translate(ix, iy)
        ctx.rotate(ang)
        rune(ctx, r, 14 * scale)
        ctx.restore()
      }
    }
    ctx.restore()

    // número
    ctx.save()
    const big = label === 20
    ctx.font = `700 ${Math.round((label >= 10 ? 62 : 70) * scale)}px Cinzel, Georgia, serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.shadowColor = big ? '#FFB347' : '#FF6A1A'
    ctx.shadowBlur = (big ? 26 : 16) * scale
    ctx.fillStyle = big ? '#FFF1C9' : '#FFC46B'
    ctx.fillText(String(label), cx, cy + 6 * scale)
    if (big) ctx.fillText(String(label), cx, cy + 6 * scale)
    if (label === 6 || label === 9) ctx.fillRect(cx - 14 * scale, cy + 36 * scale, 28 * scale, 4 * scale)
    ctx.restore()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** Textura radial suave, usada em brilhos, névoa e sombra. */
export function radialTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)', size = 128) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  grd.addColorStop(0, inner)
  grd.addColorStop(1, outer)
  g.fillStyle = grd
  g.fillRect(0, 0, size, size)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
