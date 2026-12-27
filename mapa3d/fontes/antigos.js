// Navegadores de TV mais antigos (2019 em diante) não têm estas funções.
if (!Array.prototype.at) Object.defineProperty(Array.prototype, 'at', { value(i) { i = Math.trunc(i) || 0; return this[i < 0 ? this.length + i : i]; } });
if (!Object.fromEntries) Object.fromEntries = (l) => { const o = {}; for (const [k, v] of l) o[k] = v; return o; };
if (!Array.prototype.flatMap) Object.defineProperty(Array.prototype, 'flatMap', { value(f) { return [].concat(...this.map((x, i) => f(x, i, this))); } });
if (!Array.prototype.flat) Object.defineProperty(Array.prototype, 'flat', { value() { return [].concat(...this); } });
if (typeof globalThis === 'undefined') window.globalThis = window;
