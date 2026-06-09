// 从 public/favicon.svg 程序化栅格化出 PWA 图标(应用外壳，非游戏美术)。
// 用法: node scripts/gen-icons.mjs
import sharp from 'sharp'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const svg = readFileSync(resolve(root, 'public/favicon.svg'))
const out = (name) => resolve(root, 'public', name)
const BG = '#0b0e16'

const targets = [
  { name: 'pwa-192x192.png', size: 192, flatten: false },
  { name: 'pwa-512x512.png', size: 512, flatten: false },
  { name: 'apple-touch-icon-180x180.png', size: 180, flatten: true },
  { name: 'maskable-512x512.png', size: 512, flatten: true, pad: 0.12 },
]

for (const t of targets) {
  let pipe = sharp(svg, { density: 384 })
  if (t.pad) {
    const inner = Math.round(t.size * (1 - t.pad * 2))
    const buf = await sharp(svg, { density: 384 }).resize(inner, inner).png().toBuffer()
    pipe = sharp({
      create: { width: t.size, height: t.size, channels: 4, background: BG },
    }).composite([{ input: buf, gravity: 'center' }])
  } else {
    pipe = pipe.resize(t.size, t.size)
    if (t.flatten) pipe = pipe.flatten({ background: BG })
  }
  await pipe.png().toFile(out(t.name))
  console.log('wrote', t.name)
}
console.log('icons done')
