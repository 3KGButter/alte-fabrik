// Haltepunkt im Stil der Hofgebäude: Backstein-Rückwand mit Fenster, Schieferdach, Holzpfosten, Bank, Schild. Rechts am Bildrand angeschnitten.
pal({ K: '#2e2630', d: '#5c5052', B: '#6a2e36', R: '#9a3c42', S: '#686666', s: '#8e8a84', W: '#b6b0a6', w: '#cacac8',
      h: '#6c4432', H: '#8c5a3c', F: '#fce8c8', f: '#e4caa6', q: '#5b7f8f', Q: '#99c4d0', g: '#45744d', o: '#ffd56a' })
sprite('halt2', { w: 40, h: 26 }, c => {
  // Bahnsteig
  c.rect(0, 22, 40, 3, 'W'); c.rect(0, 22, 40, 1, 'w'); c.rect(0, 24, 40, 1, 's'); for (let x = 3; x < 40; x += 6) c.px(x, 23, 's')
  // Rückwand aus Backstein mit Fenster
  c.rect(6, 9, 34, 13, 'R'); for (let y = 10; y < 22; y += 2) { c.rect(6, y, 34, 1, 'B'); for (let x = 6 + (y % 4 ? 0 : 2); x < 40; x += 4) c.px(x, y + 1, 'B') }
  c.rect(27, 12, 7, 6, 'F'); c.rect(28, 13, 5, 4, 'q'); c.rect(28, 13, 2, 2, 'Q'); c.rect(30, 13, 1, 4, 'F'); c.rect(26, 18, 9, 1, 'f')
  // Bank
  c.rect(10, 19, 12, 1, 'H'); c.rect(10, 20, 12, 1, 'h'); c.px(11, 21, 'd'); c.px(20, 21, 'd')
  // Pfosten vorn
  for (const x of [5, 34]) { c.rect(x, 8, 2, 14, 'h'); c.rect(x, 8, 1, 14, 'H') }
  // Pultdach aus Schiefer mit cremefarbenem Ortbrett
  c.poly([2, 6, 40, 1, 40, 6, 2, 9], 'S'); c.line(2, 8, 40, 3, 's')
  c.line(2, 6, 40, 1, 'w'); c.line(2, 9, 40, 5, 'F'); c.line(2, 10, 40, 6, 'f')
  // Schild am Dach
  c.rect(8, 11, 18, 7, 'F'); c.box(8, 11, 18, 7, 'd'); c.text(17, 12, 'HALT', 'K', { align: 'c' }); c.vline(10, 9, 2, 'd'); c.vline(23, 9, 2, 'd')
  // Laterne
  c.rect(31, 10, 2, 2, 'd'); c.px(31, 12, 'o'); c.px(32, 12, 'o')
})
