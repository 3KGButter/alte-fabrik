pal({ k: "#1d1826", Y: "#f7d86a", y: "#e8a83a", o: "#c07a2a", O: "#7a4a1c",
      g: "#4a4652", G: "#6b6672", s: "#8f8a92", S: "#b5afb0", w: "#d8d2cc", b: "#2c2834", B: "#3b3f4a",
      f: "#e0a878", F: "#b9794f", v: "#e86a2a", V: "#a8441c", r: "#e8e4d8", j: "#2f4a6a", J: "#223650",
      h: "#eeeae0", H: "#b8b4ac", R: "#b8474b", l: "#ffb03a", L: "#ffe8a0", d: "#5a2a1c", c: "#9ad0ff",
      A: "#f1c43e", a: "#ecb122", q: "#cf7b18", Q: "#a64e14", E: "#f8e08a", z: "#dc901b", n: "#f4b884", N: "#d77551", e: "#2d0d06", m: "#46647c", u: "#c9dfdb", U: "#8fb0b4", p: "#2e3d56", P: "#252c42" })

// Fahrer im Stil der Arbeiter in den Hallen (gelber Helm, helles Hemd, blaue Latzhose), nur kleiner, weil er weiter hinten fährt
sprite("_fahrer", `
  ...aEaa..
  ..AAAAAq.
  .zzzzzzQ.
  ..nennmm.
  .nnnnNm..
  ...NNN...
  ...uuuuU.
  nuuupppU.
  ...pppP..
  ppppppP..`)

// ---- Gabelstapler, Seitenansicht, Gabel zeigt nach links. Rahmen 30 x 26. Kontur macht selout.py (weich, nur außen).
// Der Hubmast und die Gabel sind eigene Teile, damit das Spiel die Gabelhöhe frei bewegen kann.
const wheel = (c, cx, cy, r, f) => {             // Reifen mit Profil, Felge mit drehenden Radmuttern
  c.circ(cx, cy, r, "b"); c.ring(cx, cy, r, "B")
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + f * Math.PI / 8; c.px(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), "g") }
  c.circ(cx, cy, r - 1, "G"); c.circ(cx, cy, r - 2, "s"); c.px(cx - 1, cy - 1, "S"); c.px(cx, cy, "B")
  const a = -f * Math.PI / 8; for (let q = 0; q < 4; q++) { const aa = a + q * Math.PI / 2; c.px(Math.round(cx + Math.cos(aa) * (r - 2)), Math.round(cy + Math.sin(aa) * (r - 2)), "g") }
}
const body = (c, f, aus) => {
  // Schutzdach: Dach mit Gitter, vordere schräge Säule, hintere Säule
  c.rect(7, 2, 15, 2, "g"); c.hline(7, 2, 15, "G"); for (let x = 9; x < 21; x += 3) c.px(x, 3, "B")
  c.line(8, 4, 5, 13, "g"); c.line(9, 4, 6, 13, "G")
  c.rect(20, 4, 2, 6, "g"); c.vline(20, 4, 6, "G")
  // Rundumleuchte
  c.rect(17, 0, 3, 2, aus ? "o" : "l"); if (!aus) c.px(17, 0, "L")
  // Sitz mit Lehne
  c.rect(17, 8, 3, 6, "B"); c.vline(17, 8, 6, "g"); c.rect(13, 13, 6, 1, "B")
  c.stamp("_fahrer", 9, 4)
  // Lenksäule und Lenkrad
  c.line(8, 11, 10, 14, "g"); c.hline(7, 10, 3, "B"); c.px(7, 11, "B")
  // Karosserie: vorne der Motorhaubenteil, Mitte Trittstufe, hinten das Gegengewicht
  c.rect(3, 13, 7, 7, "y"); c.hline(3, 13, 7, "Y"); c.vline(3, 13, 7, "o")
  c.rect(10, 15, 10, 5, "y"); c.hline(10, 15, 10, "Y"); c.hline(10, 18, 10, "o")
  c.rect(19, 9, 9, 11, "y"); c.hline(20, 9, 7, "Y"); c.px(19, 9, "o"); c.px(27, 9, "O"); c.vline(27, 10, 10, "o"); c.vline(28, 11, 8, "O")
  c.rect(19, 18, 9, 2, "o"); c.hline(3, 19, 25, "O")
  // Fugen, Lüftungsschlitze, Warnstreifen am Heck, Lichter
  c.vline(10, 15, 4, "o"); c.vline(19, 10, 8, "o")
  for (let x = 4; x < 9; x += 2) c.vline(x, 15, 2, "O")
  for (let i = 0; i < 3; i++) { c.px(23 + i * 2, 15, "k"); c.px(24 + i * 2, 16, "k") }
  c.hline(21, 12, 4, "o")
  c.px(28, 12, "R"); c.px(28, 13, "R"); c.rect(3, 13, 1, 2, "L"); c.px(2, 14, "w")
  c.rect(11, 20, 7, 1, "g")                                         // Trittblech
  wheel(c, 7, 21, 4, f); wheel(c, 23, 22, 3, f)
}
anim("stapler", { w: 30, h: 26, frames: 8, fps: 10 }, (c) => body(c, c.frame % 4, c.frame >> 2))   // Bild = Rad (0–3) + 4 × Leuchte (an/aus)

// Hubmast (Abschnitt, wird senkrecht gekachelt) und Gabelträger mit Gabel
sprite("mast", { w: 3, h: 4 }, rect(0, 0, 3, 4, "g"), vline(0, 0, 4, "G"), vline(2, 0, 4, "B"), px(1, 1, "s"))
sprite("gabel", { w: 17, h: 8 },
  rect(14, 0, 3, 7, "B"), vline(14, 0, 7, "G"), hline(14, 2, 3, "s"), hline(14, 5, 3, "s"),   // Gabelträger mit Gitter
  rect(0, 6, 16, 1, "S"), rect(0, 7, 16, 1, "G"), px(0, 6, "s"), vline(15, 3, 4, "S"))         // Gabelzinke
