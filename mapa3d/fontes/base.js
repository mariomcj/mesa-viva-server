// Endereço da pasta /mapa3d/ do site, a partir do próprio arquivo carregado.
const s = document.currentScript;
export const BASE = new URL('./', (s && s.src) || location.origin + '/mapa3d/mapa3d.js').href;
