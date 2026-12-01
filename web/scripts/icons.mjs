// Renders public/icon.svg into the PNG sizes Android needs for "Install app".
// Run inside Docker: ./scripts/web.sh node scripts/icons.mjs
import { readFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'

const svg = await readFile(new URL('../public/icon.svg', import.meta.url), 'utf8')
const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
const browser = await chromium.launch()

async function render(file, size, { maskable = false } = {}) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  // A maskable icon is cropped to a circle or squircle by the launcher, so its artwork sits
  // inside the central safe zone on a full-bleed background.
  const inner = maskable ? Math.round(size * 0.78) : size
  await page.setContent(
    `<body style="margin:0;width:${size}px;height:${size}px;display:grid;place-items:center;` +
      `background:${maskable ? '#5b4fd6' : 'transparent'}">` +
      `<img src="${dataUrl}" width="${inner}" height="${inner}"></body>`,
  )
  await page.screenshot({ path: new URL(`../public/${file}`, import.meta.url).pathname, omitBackground: !maskable })
  await page.close()
}

await render('icon-192.png', 192)
await render('icon-512.png', 512)
await render('icon-maskable-512.png', 512, { maskable: true })
await browser.close()
