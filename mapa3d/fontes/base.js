import { VERSOES } from './versoes.js';
// Endereço da pasta /mapa3d/ do site, a partir do próprio arquivo carregado.
const s = document.currentScript;
export const BASE = new URL('./', (s && s.src) || location.origin + '/mapa3d/mapa3d.js').href;
/** Nome do arquivo com a versão do conteúdo: 'modelos/pecas.bin' vira 'pecas.bin?v=1a2b3c4d'. */
export const comVersao = (f) => f.split('/').pop() + '?v=' + VERSOES[f];
