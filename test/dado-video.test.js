"use strict";
// 0.2.27: o vídeo da rolagem do d20 real (videos-dado.js), com o ffmpeg de verdade quando ele existe.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawnSync } = require("child_process");
const VD = require("../videos-dado");
const { procurarFfmpeg } = require("../video-combate");
const { processadorFalso, VIDEO_DADO } = require("./video-dado-teste");

const cinza = (v) => Buffer.alloc(VD.LADO * VD.LADO, v);

test("movimento: quadros iguais não contam; um pedaço que muda conta", () => {
  const parado = Array.from({ length: 12 }, () => cinza(80));
  assert.equal(VD.analisarMovimento(parado).pico, 0);
  assert.equal(VD.avaliar(VD.analisarMovimento(parado)), VD.MSG.parado);
  // ruído pequeno (até 10 tons) também não conta
  const ruido = parado.map((q, i) => Buffer.from(q.map((v, p) => v + ((p * 7 + i * 3) % 10))));
  assert.equal(VD.analisarMovimento(ruido).pico, 0);
  // um dado claro (2% da imagem) que anda
  const anda = Array.from({ length: 12 }, (_, i) => { const q = cinza(60); for (let p = 0; p < 80; p++) q[i * 100 + p] = 220; return q; });
  const an = VD.analisarMovimento(anda);
  assert.ok(an.pico > 0.03, String(an.pico));
  assert.equal(an.segundos, 2);
  assert.equal(VD.avaliar(an), null);
  // menos de 1 s
  assert.equal(VD.avaliar(VD.analisarMovimento(anda.slice(0, 4))), VD.MSG.curto);
});

test("vídeo: reconhece MP4/MOV/3GP e WEBM; recusa o resto", () => {
  assert.ok(VD.ehVideo(VIDEO_DADO));
  assert.ok(VD.ehVideo(Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(20)])));
  assert.ok(!VD.ehVideo(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(400)])), "JPEG não é vídeo");
  assert.ok(!VD.ehVideo(Buffer.alloc(3)));
  assert.ok(!VD.ehVideo("ftyp"));
});

test("recebe, confere e gasta uma vez; vence em 15 min; só do mesmo jogador e da mesma mesa", async () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "dado-video-"));
  let t = 1_000_000_000_000;
  const V = VD.criar({ pasta, agora: () => t, processar: processadorFalso });
  assert.equal((await V.receber(Buffer.alloc(5000, 3), "u1", "ABC")).status, 400, "não é vídeo");
  assert.equal((await V.receber(Buffer.alloc(100), "u1", "ABC")).status, 400, "pequeno demais");
  const r = await V.receber(VIDEO_DADO, "u1", "ABC");
  assert.ok(r.id, JSON.stringify(r));
  assert.match(r.quadro, /^\/images\/dados\/d20_\d+_[a-z0-9]+\.jpg$/);
  assert.match(r.video, /^\/images\/dados\/d20_\d+_[a-z0-9]+\.mp4$/);
  assert.ok(fs.existsSync(path.join(pasta, r.video.split("/").pop())));
  assert.equal(V.conferir(r.id, "u2", "ABC").erro, VD.MSG.venceu, "outro jogador");
  assert.equal(V.conferir(r.id, "u1", "XYZ").erro, VD.MSG.venceu, "outra mesa");
  assert.equal(V.conferir(undefined, "u1", "ABC").erro, VD.MSG.semVideo);
  assert.deepEqual(V.conferir(r.id, "u1", "ABC"), { video: r.video, quadro: r.quadro });
  V.consumir(r.id);
  assert.equal(V.conferir(r.id, "u1", "ABC").erro, VD.MSG.venceu, "já usado");
  const r2 = await V.receber(VIDEO_DADO, "u1", "ABC");
  t += 16 * 60_000;
  assert.equal(V.conferir(r2.id, "u1", "ABC").erro, VD.MSG.venceu, "vencido");
  // a limpeza: o abandonado sai em 1 h; o usado fica 7 dias
  t += 60 * 60_000;
  V.limpar(true);
  assert.ok(!fs.existsSync(path.join(pasta, r2.video.split("/").pop())), "o abandonado saiu");
  assert.ok(fs.existsSync(path.join(pasta, r.video.split("/").pop())), "o usado ficou");
  const velho = (t - 8 * 86400_000) / 1000;
  fs.utimesSync(path.join(pasta, r.video.split("/").pop()), velho, velho);
  fs.writeFileSync(path.join(pasta, "d20_1_foto.jpg"), "x");   // uma foto da leva 27
  fs.utimesSync(path.join(pasta, "d20_1_foto.jpg"), velho, velho);
  V.limpar(true);
  assert.ok(!fs.existsSync(path.join(pasta, r.video.split("/").pop())), "o de 8 dias saiu");
  assert.ok(!fs.existsSync(path.join(pasta, "d20_1_foto.jpg")), "a foto antiga também");
  // sem ffmpeg, o servidor avisa
  assert.equal((await VD.criar({ pasta }).receber(VIDEO_DADO, "u1", "ABC")).status, 503);
  fs.rmSync(pasta, { recursive: true, force: true });
});

const bin = procurarFfmpeg();
test("com o ffmpeg: o dado que rola passa; o parado e o curto demais não", { skip: !bin && "sem ffmpeg" }, async () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "dado-video-ff-"));
  const gerar = (nome, filtro, dur) => {
    const arq = path.join(pasta, nome);
    const r = spawnSync(bin, ["-hide_banner", "-loglevel", "error", "-y", "-f", "lavfi", "-i", `color=c=0x505050:s=720x1280:r=30:d=${dur}`,
      "-f", "lavfi", "-i", `color=c=white:s=90x90:r=30:d=${dur}`, "-filter_complex", filtro, "-c:v", "libx264", "-pix_fmt", "yuv420p", arq], { timeout: 60000 });
    assert.equal(r.status, 0, String(r.stderr));
    return fs.readFileSync(arq);
  };
  const rola = gerar("rola.mp4", "[0][1]overlay=x='60+t*200':y='300+t*150'", 3);
  const parado = gerar("parado.mp4", "[0][1]overlay=x=300:y=600", 3);
  const curto = gerar("curto.mp4", "[0][1]overlay=x='60+t*400':y=300", 0.5);
  const V = VD.criar({ pasta: path.join(pasta, "saida"), bin });
  const ok = await V.receber(rola, "u1", "ABC");
  assert.ok(ok.id, JSON.stringify(ok));
  assert.ok(ok.segundos >= 2.5 && ok.segundos <= 3.5, String(ok.segundos));
  const mp4 = path.join(pasta, "saida", ok.video.split("/").pop()), jpg = path.join(pasta, "saida", ok.quadro.split("/").pop());
  assert.ok(fs.statSync(mp4).size > 1000);
  assert.ok(fs.statSync(jpg).size > 500);
  assert.equal(fs.readFileSync(jpg)[0], 0xff, "o quadro é um JPEG");
  // o vídeo foi reduzido (cabe em 640 × 640, em pé) e não tem som
  const info = String(spawnSync(bin, ["-hide_banner", "-i", mp4], { timeout: 15000 }).stderr);
  assert.match(info, /360x640/);
  assert.doesNotMatch(info, /Audio:/);
  assert.equal((await V.receber(parado, "u1", "ABC")).erro, VD.MSG.parado);
  assert.equal((await V.receber(curto, "u1", "ABC")).erro, VD.MSG.curto);
  assert.equal(fs.readdirSync(path.join(pasta, "saida")).length, 2, "os recusados não deixam arquivos");
  fs.rmSync(pasta, { recursive: true, force: true });
});
