/**
 * Render every AIS Harness brand asset from the orbit logo outlines in `FishLogo.tsx`.
 *
 * Usage: node scripts/render-ais-brand.mjs
 * Then run the derived renderers: `render:app-icons` in apps/web and `render:tray-icon` in apps/desktop.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { crc32, deflateSync } from 'node:zlib'

const ROOT = resolve(import.meta.dirname, '..')
const sharp = createRequire(resolve(ROOT, 'apps/desktop/package.json'))('sharp')
const TILE = '#FFFFFF'
const INK = '#0A0A0A'

const logoSource = readFileSync(resolve(ROOT, 'packages/client/ui-primitives/src/client/FishLogo.tsx'), 'utf8')
const outline = (name) => {
  const match = new RegExp(`const ${name} = '([^']+)'`).exec(logoSource)
  if (match === null) throw new Error(`brand: FishLogo.tsx must define ${name}`)
  return match[1]
}
const BODY = ['LETTER_A', 'LETTER_I', 'LETTER_S', 'ORBIT_LOWER', 'ORBIT_UPPER'].map(outline).join('')
const STAR = outline('STAR')
/** The star, scaled about its centre; the animations twinkle it. */
const star = scale => `<path transform="translate(186.5 212.5) scale(${scale.toFixed(3)}) translate(-186.5 -212.5)" d="${STAR}"/>`
/** The full logo, `height` units high and 1.6 times as wide, from the origin. */
const logo = (height, ink, twinkle = 1) =>
  `<g transform="scale(${height / 265}) translate(-59 -49)" fill="${ink}"><path d="${BODY}"/>${star(twinkle)}</g>`
/** The letter A and its star in a square of `edge` units: the small-size form of the logo. */
const compact = (edge, ink, twinkle = 1) =>
  `<g transform="scale(${edge / 190}) translate(-89 -91.5)" fill="${ink}"><path d="${outline('LETTER_A')}"/>${star(twinkle)}</g>`
const logoAt = (x, y, height, ink) => `<g transform="translate(${x} ${y})">${logo(height, ink)}</g>`
const svg = (width, height, body, viewBox = `0 0 ${width} ${height}`) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${viewBox}" fill="none">\n${body}\n</svg>\n`

const wordmarkSource = readFileSync(resolve(ROOT, 'packages/client/ui-primitives/src/client/BrandWordmark.tsx'), 'utf8')
const BADGE_LETTERS = [...wordmarkSource.matchAll(/<path d="([^"]+)" fill="var\(--dsw-alias-label-primary-inverted\)"\/>/g)]
  .map(match => match[1])
if (BADGE_LETTERS.length !== 7) throw new Error('brand: BrandWordmark must hold the seven HARNESS letters')
const BADGE_SHIFT = -88.348
const badge = inverted => `<g transform="translate(${BADGE_SHIFT})"><rect x="129.348" y="5.5" width="52" height="14" rx="2" fill="currentColor"/>`
  + BADGE_LETTERS.map(d => `<path d="${d}" fill="${inverted}"/>`).join('') + '</g>'
/** Logo and badge; 94 by 24 units. */
const lockup = inverted => `${logo(24, 'currentColor')}${badge(inverted)}`

function save(path, data) {
  const target = resolve(ROOT, path)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, data)
}
const png = (document, width, height = width) =>
  sharp(Buffer.from(document), { density: 288 }).resize(width, height).png().toBuffer()

// Desktop tiles. The group filters keep the ids that the web and tray renderers look for.
const DEFS = '<defs>\n<filter id="filter0_d_1637_371" x="-8" y="-16" width="1120" height="1120" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">'
  + '<feDropShadow dx="0" dy="8" stdDeviation="20" flood-color="#000" flood-opacity="0.12"/></filter>\n'
  + '<filter id="filter1_ddi_1637_371" x="0" y="0" width="1104" height="1104" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">'
  + '<feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#0F172A" flood-opacity="0.12"/></filter>\n</defs>'
const desktopTile = (radius, id = '', artwork = logoAt(8, 23.75, 52.5, INK)) => `<g filter="url(#filter0_d_1637_371)">\n<rect${radius ? ` rx="${radius}"` : ''} width="1024" height="1024" transform="translate(40 32)" fill="${TILE}"/>\n`
  + `<g${id} filter="url(#filter1_ddi_1637_371)">\n<g transform="translate(40 32) scale(10.24)">${artwork}</g>\n</g>\n</g>`
const ICONS = {
  icon: svg(1104, 1104, `${desktopTile(0)}\n${DEFS}`),
  'icon-windows': svg(1024, 1024, `<g transform="translate(32 32) scale(0.9375) translate(-40 -32)">${desktopTile(192)}</g>\n${DEFS}`),
  'icon-macos': svg(1024, 1024, `<g transform="translate(100 100) scale(0.8046875) translate(-40 -32)">${desktopTile(230)}</g>\n${DEFS}`),
}
for (const [name, document] of Object.entries(ICONS)) {
  save(`apps/desktop/resources/${name}.svg`, document)
  save(`apps/desktop/resources/${name}.png`, await sharp(Buffer.from(document)).png().toBuffer())
}

// The tray shows 16 px bitmaps, so it carries the compact form.
save('apps/desktop/resources/tray-windows.svg', svg(1024, 1024,
  `<g transform="translate(32 32) scale(0.9375) translate(-40 -32)">${desktopTile(192, ' id="tray-glyph"', `<g transform="translate(12 12)">${compact(76, INK)}</g>`)}</g>\n${DEFS}`))

// Favicons and wordmarks.
save('apps/web/public/favicon.svg', svg(50, 50, compact(50, INK)))
save('apps/web/public/favicon-dark.svg', svg(50, 50, compact(50, '#FFFFFF')))
save('website/public/favicon.svg', svg(50, 50,
  `<style>svg{color:${INK}}@media (prefers-color-scheme:dark){svg{color:#FFFFFF}}</style>${compact(50, 'currentColor')}`))
save('website/public/wordmark.svg', svg(38.4, 24, logo(24, 'currentColor')))
const themeStyle = readFileSync(resolve(ROOT, 'apps/desktop/renderer/assets/welcome-brand.svg'), 'utf8').match(/<style>[\s\S]*?<\/style>/)[0]
save('apps/desktop/renderer/assets/welcome-brand.svg', svg(472, 40,
  `${themeStyle}\n<g transform="translate(177.25 5) scale(1.25)" style="color:var(--dsw-alias-label-primary)">${lockup('var(--dsw-alias-label-primary-inverted)')}</g>`))

// Windows installer artwork.
for (const [suffix, color, inverted] of [['', '#0F1115', '#FFFFFF'], ['-dark', '#F9FAFB', '#353638']]) {
  const document = svg(600, 196, `<g color="${color}">${logoAt(204, 12, 120, 'currentColor')}`
    + `<g transform="translate(300 150) scale(1.8) translate(-67 -5.5)">${badge(inverted)}</g></g>`)
  save(`apps/desktop/installer/assets/brand${suffix}.png`, await png(document, 600, 196))
  save(`apps/desktop/installer/assets/brand${suffix}-2x.png`, await png(document, 1200, 392))
}
save('apps/desktop/installer/assets/uninstaller-sidebar.png', await sharp(Buffer.from(svg(164, 314,
  `<rect width="164" height="314" fill="#F3F4F6"/>${logoAt(14, 114.5, 85, INK)}`))).removeAlpha().png().toBuffer())

// Attribution badge.
save('packages/experimental/skill-badge/assets/dsh-badge.png', await sharp(Buffer.from(svg(726, 120,
  `<rect width="726" height="120" fill="#555555"/><rect x="566" width="160" height="120" fill="#111111"/>`
  + logoAt(20, 32, 56, '#FFFFFF')
  + '<g font-family="Verdana, DejaVu Sans, sans-serif" font-size="66" fill="#FFFFFF"><text x="130" y="83" textLength="410">powered by</text>'
  + '<text x="592" y="83" textLength="108">AIS</text></g>'))).removeAlpha().png().toBuffer())

// macOS Computer Use helper icon: an ICNS container of PNG entries.
const entries = []
for (const [type, size] of [['ic07', 128], ['ic08', 256], ['ic09', 512], ['ic10', 1024]]) {
  const data = await sharp(Buffer.from(ICONS['icon-macos'])).resize(size, size).png().toBuffer()
  const header = Buffer.alloc(8)
  header.write(type, 'latin1')
  header.writeUInt32BE(data.length + 8, 4)
  entries.push(header, data)
}
const icns = Buffer.concat(entries)
const icnsHeader = Buffer.alloc(8)
icnsHeader.write('icns', 'latin1')
icnsHeader.writeUInt32BE(icns.length + 8, 4)
save('packages/computer-use/cua-macos/native/DSHComputerUse.icns', Buffer.concat([icnsHeader, icns]))

// Running indicator: 60 frames of 50 ms, 28 px grey and alpha, as an APNG mask. The mark hops and its star twinkles.
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data])
  const out = Buffer.alloc(body.length + 8)
  out.writeUInt32BE(data.length, 0)
  body.copy(out, 4)
  out.writeUInt32BE(crc32(body), body.length + 4)
  return out
}
const u32 = (...values) => Buffer.concat(values.map((value) => { const b = Buffer.alloc(4); b.writeUInt32BE(value); return b }))
const FRAMES = 60
const parts = [Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', Buffer.concat([u32(28, 28), Buffer.from([8, 4, 0, 0, 0])])), chunk('acTL', u32(FRAMES, 0))]
let sequence = 0
for (let frame = 0; frame < FRAMES; frame++) {
  const hop = Math.abs(Math.sin(frame / FRAMES * Math.PI * 3)) * 10
  const twinkle = 1 + 0.45 * Math.sin(frame / FRAMES * Math.PI * 4)
  const body = svg(28, 28, `<g transform="translate(0 ${(5 - hop).toFixed(2)})">${compact(100, '#FFFFFF', twinkle)}</g>`, '0 0 100 100')
  const { data } = await sharp(Buffer.from(body), { density: 288 }).resize(28, 28).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const rows = Buffer.alloc(28 * (1 + 28 * 2))
  for (let y = 0; y < 28; y++) {
    for (let x = 0; x < 28; x++) rows[y * 57 + 2 + x * 2] = data[(y * 28 + x) * 4 + 3]
  }
  parts.push(chunk('fcTL', Buffer.concat([u32(sequence++, 28, 28, 0, 0), Buffer.from([0, 1, 0, 20, 0, 0])])))
  const pixels = deflateSync(rows, { level: 9 })
  parts.push(frame === 0 ? chunk('IDAT', pixels) : chunk('fdAT', Buffer.concat([u32(sequence++), pixels])))
}
save('packages/client/ui-chat/src/client/assets/running-mark@2x.png', Buffer.concat([...parts, chunk('IEND', Buffer.alloc(0))]))

// Home animation atlas: red is the dot radius and green the opacity of each cell. The logo dissolves in, its star twinkles, and it dissolves out.
const ATLAS = { width: 192, height: 108, columns: 12, frames: 137 }
const stride = ATLAS.width * ATLAS.columns
const atlas = Buffer.alloc(stride * ATLAS.height * 12 * 3)
const ease = value => { const t = Math.min(1, Math.max(0, value)); return t * t * (3 - 2 * t) }
let seed = 7
const noise = Array.from({ length: ATLAS.width * ATLAS.height }, () => { seed = Math.imul(seed, 48271) >>> 0; return seed / 2 ** 32 })
for (let frame = 0; frame < ATLAS.frames; frame++) {
  const presence = ease(frame / 34) * ease((ATLAS.frames - 1 - frame) / 34)
  const twinkle = 1 + 0.4 * Math.sin(frame / 5)
  const lift = 14 * (1 - ease(frame / 40)) + 1.6 * Math.sin(frame / 12)
  const body = svg(ATLAS.width, ATLAS.height, `<g transform="translate(24 ${(9 + lift).toFixed(2)})">${logo(90, '#FFFFFF', twinkle)}</g>`)
  const data = await sharp(Buffer.from(body)).ensureAlpha().raw().toBuffer()
  const originX = (frame % ATLAS.columns) * ATLAS.width
  const originY = Math.floor(frame / ATLAS.columns) * ATLAS.height
  for (let y = 0; y < ATLAS.height; y++) {
    for (let x = 0; x < ATLAS.width; x++) {
      const cell = y * ATLAS.width + x
      const alpha = data[cell * 4 + 3] / 255 * ease((presence * 1.4 - noise[cell]) / 0.4)
      const at = ((originY + y) * stride + originX + x) * 3
      atlas[at] = Math.round(alpha * 118)
      atlas[at + 1] = Math.round(alpha * 255)
    }
  }
}
save('packages/client/ui-brand-official/src/client/assets/mark-atlas.webp',
  await sharp(atlas, { raw: { width: stride, height: ATLAS.height * 12, channels: 3 } }).webp({ lossless: true }).toBuffer())
console.log('brand: assets written')
