/**
 * Um JPEG mínimo (só o cabeçalho e bytes de enchimento) para os testes que rolam o dado real:
 * desde a branch dado-com-foto o servidor recusa o valor do dado real sem a foto.
 */
"use strict";
const FOTO_DADO = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(400, 7)]).toString("base64");
module.exports = { FOTO_DADO };
