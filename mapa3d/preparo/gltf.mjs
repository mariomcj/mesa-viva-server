// Leitura simples de .glb/.gltf (só o que os pacotes usam)
import fs from 'node:fs'; import path from 'node:path';
const T = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
export function abrir(p) {
  const b = fs.readFileSync(p); let g, bin;
  if (p.endsWith('.gltf')) { g = JSON.parse(b); bin = fs.readFileSync(path.join(path.dirname(p), decodeURIComponent(g.buffers[0].uri))); }
  else { const n = b.readUInt32LE(12); g = JSON.parse(b.subarray(20, 20 + n)); bin = b.subarray(28 + n); }
  const ler = (i) => {
    const a = g.accessors[i]; if (a.bufferView === undefined) return new T[a.componentType](a.count * N[a.type]);   // tudo zero
    const v = g.bufferViews[a.bufferView], C = T[a.componentType], n = N[a.type], tam = C.BYTES_PER_ELEMENT * n, passo = v.byteStride || tam;
    const cru = new C(a.count * n), u8 = new Uint8Array(cru.buffer), ini = (v.byteOffset || 0) + (a.byteOffset || 0);
    for (let k = 0; k < a.count; k++) u8.set(bin.subarray(ini + k * passo, ini + k * passo + tam), k * tam);
    if (!a.normalized) return cru;
    const d = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType]; return Float32Array.from(cru, (x) => Math.max(-1, x / d));
  };
  return { g, ler };
}
