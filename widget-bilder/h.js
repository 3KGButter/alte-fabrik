// Erzeugt die Pixelbilder der iPhone-Widgets aus js/art.js (node + @napi-rs/canvas). Pfade unten ggf. anpassen.
const { createCanvas } = require('@napi-rs/canvas');
const fs = require('fs'), vm = require('vm');
const doc = { createElement: () => createCanvas(1, 1), getElementById: () => null, addEventListener() {}, body: {}, documentElement: { style: {} } };
const ctx = { console, Math, Date, JSON, setTimeout, clearTimeout, performance: { now: () => 0 }, document: doc, navigator: { userAgent: '' }, localStorage: { getItem: () => null, setItem() {} }, addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }), requestAnimationFrame() {}, Image: class {}, devicePixelRatio: 1 };
ctx.window = ctx; vm.createContext(ctx);
for (const f of ['ufer_spr', 'art']) vm.runInContext(fs.readFileSync('/home/claude/alte-fabrik/js/' + f + '.js', 'utf8') + '\n;globalThis.ART = typeof ART !== "undefined" ? ART : globalThis.ART;', ctx, { filename: f });
module.exports = { ART: ctx.ART, createCanvas, ctx };
