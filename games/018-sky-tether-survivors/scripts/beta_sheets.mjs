// Run from the game directory after sourcing ../../scripts/env.sh.
// node scripts/beta_sheets.mjs [--out DIR] [--input DIR]
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const { chromium } = createRequire(import.meta.url)('playwright')
const ffmpeg =
  '/NAS2020/Workspaces/DMGroup/chiangel/.gameswarm-toolchain/ms-playwright/ffmpeg-1010/ffmpeg-linux'
const { values } = parseArgs({
  options: {
    out: { type: 'string', default: 'qa_report' },
    input: { type: 'string', default: '/tmp/open_beta_018-sky-tether-survivors' },
  },
})
const out = resolve(values.out)
const limit = 400_000
const font = await readFile(
  'node_modules/@fontsource/nunito/files/nunito-latin-800-normal.woff2',
  'base64',
)

async function extract(video, dir, width) {
  const frames = []
  for (let t = 0; t <= 15; t++) {
    const png = join(dir, `frame-${t}.png`)
    try {
      // Decode the very first frame without seeking, even if entirely blank.
      // Accurate input seeking decodes from the preceding keyframe to each later timestamp.
      execFileSync(
        ffmpeg,
        [
          '-nostdin',
          '-loglevel',
          'error',
          '-xerror',
          '-abort_on',
          'empty_output',
          ...(t ? ['-ss', String(t), '-accurate_seek'] : []),
          '-i',
          video,
          '-frames:v',
          '1',
          '-fps_mode',
          'passthrough',
          '-vf',
          `scale=${width}:-1:flags=lanczos`,
          '-threads',
          '1',
          '-c:v',
          'png',
          '-f',
          'image2',
          '-update',
          '1',
          '-y',
          png,
        ],
        { stdio: 'pipe' },
      )
      frames.push(await readFile(png, 'base64'))
    } catch (err) {
      throw new Error(`${video} at t=${t}s: ${err.stderr?.toString().trim() || err.message}`)
    }
  }
  return frames
}

async function compose({ frames, columns, font, limit }) {
  // The shared headless browser may have no system fonts.
  document.fonts.add(await new FontFace('Nunito', `url(data:font/woff2;base64,${font})`).load())
  const images = await Promise.all(
    frames.map(async (data) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + data
      await img.decode()
      return img
    }),
  )
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { alpha: false })
  const gap = 6
  const bar = 32
  const rows = images.length / columns
  for (let scale = 1; scale >= 0.45; scale *= 0.9) {
    const w = Math.round(images[0].width * scale)
    const h = Math.round((images[0].height * w) / images[0].width)
    canvas.width = columns * (w + gap) + gap
    canvas.height = rows * (h + bar + gap) + gap
    ctx.imageSmoothingQuality = 'high'
    ctx.fillStyle = '#091425'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.font = '21px Nunito'
    images.forEach((image, t) => {
      const x = gap + (t % columns) * (w + gap)
      const y = gap + Math.floor(t / columns) * (h + bar + gap)
      ctx.fillStyle = '#192d46'
      ctx.fillRect(x, y, w, bar)
      ctx.fillStyle = '#5aead6'
      ctx.fillRect(x, y, 5, bar)
      ctx.fillStyle = '#ffffff'
      ctx.fillText(`t=${String(t).padStart(2, '0')}s`, x + 14, y + 23)
      ctx.drawImage(image, x, y + bar, w, h)
    })

    // Keep labels sharp when shrinking busy sheets. Check actual encoded bytes.
    let best
    let low = 78
    let high = 95
    while (low <= high) {
      const q = Math.floor((low + high) / 2)
      const jpeg = canvas.toDataURL('image/jpeg', q / 100).split(',')[1]
      if (atob(jpeg).length <= limit) {
        best = { jpeg, width: canvas.width, height: canvas.height, quality: q }
        low = q + 1
      } else {
        high = q - 1
      }
    }
    if (best) return best
  }
  throw new Error('Cannot fit sheet within the JPEG size limit')
}

await mkdir(out, { recursive: true })
const temp = await mkdtemp(join(out, '.beta-sheets-'))
let browser
try {
  browser = await chromium.launch({ args: ['--no-sandbox'] })
  const page = await browser.newPage()
  const sheets = []
  for (const [device, columns] of [
    ['desktop', 4],
    ['mobile', 8],
  ]) {
    const video = resolve(values.input, `first_15s_${device}.webm`)
    const frames = await extract(video, temp, 1920 / columns)
    const { jpeg, width, height, quality } = await page.evaluate(compose, {
      frames,
      columns,
      font,
      limit,
    })
    const file = join(out, `open_beta_10s_${device}.jpg`)
    sheets.push({ file, data: Buffer.from(jpeg, 'base64'), width, height, quality })
  }
  // A short or missing second recording must not replace just one previous sheet.
  for (const { file, data, width, height, quality } of sheets) {
    await writeFile(file, data)
    console.log(`${file}  16 frames, ${width}×${height}, JPEG ${quality}, ${data.length} bytes`)
  }
} finally {
  await browser?.close()
  await rm(temp, { recursive: true, force: true })
}
