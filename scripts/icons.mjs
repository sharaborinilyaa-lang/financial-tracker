// Генерация PNG-иконок PWA из SVG (запуск: node scripts/icons.mjs)
import sharp from 'sharp'
import { mkdirSync } from 'node:fs'

const svg = (pad = 0) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#10b981"/>
      <stop offset="1" stop-color="#059669"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="${pad ? 0 : 116}" fill="url(#g)"/>
  <g transform="translate(${96 + pad} ${128 + pad}) scale(${pad ? 0.75 : 1})">
    <rect x="0" y="0" width="320" height="256" rx="48" fill="#ffffff"/>
    <rect x="0" y="56" width="320" height="40" fill="#059669" opacity="0.25"/>
    <rect x="208" y="112" width="112" height="80" rx="28" fill="#059669"/>
    <circle cx="252" cy="152" r="18" fill="#ffffff"/>
  </g>
</svg>`

mkdirSync('public/icons', { recursive: true })

const jobs = [
  ['public/icons/icon-192.png', 192, 0],
  ['public/icons/icon-512.png', 512, 0],
  ['public/icons/icon-maskable-512.png', 512, 64],
  ['public/icons/apple-touch-icon.png', 180, 0],
]

for (const [out, size, pad] of jobs) {
  await sharp(Buffer.from(svg(pad))).resize(size, size).png().toFile(out)
  console.log('written', out)
}
