import { writeFileSync as save } from 'node:fs'
import { Resvg } from '@resvg/resvg-js'
const paper = '#F4F1E8',
  green = '#5F6B4E'
const mark = (c = green, s = '#8A5A3B') =>
  `<path fill="${s}" d="M34 26 44 4Q45 2 47 3L57 6 55 11 48 9 39 29Z"/><path fill="${c}" d="M30 30Q20 22 5 23C0 38 5 55 24 59H30ZM34 30Q44 22 59 23C64 38 59 55 40 59H34ZM9 19V13Q24 13 32 23Q40 13 55 13V19Q43 18 32 26Q21 18 9 19"/>`
const svg = (box, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${box}">${body}</svg>`
for (const n of ['isotipo', 'favicon'])
  save('public/' + n + '.svg', svg('64 64', mark()))
for (const [name, c] of [
  ['horizontal', ''],
  ['vertical', ''],
  ['una-tinta', '#2B2B2B'],
  ['negativo', paper],
]) {
  const v = name === 'vertical'
  save(
    'public/' + name + '.svg',
    svg(
      v ? '230 124' : '300 68',
      `<g transform="translate(${v ? 83 : 0} 1)">${c ? mark(c, c) : mark()}</g><text x="${v ? 115 : 74}" y="${v ? 110 : 49}" text-anchor="${v ? 'middle' : 'start'}" font-family="Literata,Georgia,serif" font-size="42" font-weight="600" fill="${c || '#2B2B2B'}">Tintamate</text>`,
    ),
  )
}
for (const [name, width] of [
  ['favicon', 32],
  ['apple-touch-icon', 180],
  ['192', 192],
  ['512', 512],
  ['maskable', 512],
]) {
  const p = name === 'maskable' ? 15 : width === 32 ? 0 : 6
  const data = svg(
    '64 64',
    `<rect width="64" height="64" fill="${paper}"/><g transform="translate(${p} ${p}) scale(${1 - p / 32})">${mark()}</g>`,
  )
  save(
    'public/' + name + '.png',
    new Resvg(data, { fitTo: { mode: 'width', value: width } })
      .render()
      .asPng(),
  )
}
