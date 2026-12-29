// Five sky stops, then cloud colours from reflected skylight up to the sunlit rim.
const skies = [
  [0x2058aa, 0x2764b3, 0x388ccb, 0x63b7d9, 0x80c9e9],
  [0x47479f, 0x8762bd, 0xe77e99, 0xffb367, 0xffe39a],
  [0x161957, 0x243d89, 0x27599f, 0x258fa7, 0x72dbc2],
  [0x261f69, 0x3e3689, 0x5659a8, 0x648aca, 0x99c3da],
]
const clouds = [
  [0x74a3d1, 0x9cbddd, 0xc3d7e2, 0xdfe7e6, 0xf8f5e7, 0xfffce9],
  [0x865eab, 0xb16da8, 0xe48999, 0xffb286, 0xffde98, 0xfff6c6],
  [0x303879, 0x435599, 0x537cb4, 0x64b7c8, 0x8aead9, 0xd9fff3],
  [0x252459, 0x3d3d7f, 0x5863a8, 0x828fd0, 0xb1c1ef, 0xe2eeff],
]

function seeded(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// Midpoint displacement on a wrapping grid creates soft, broken brush edges.
function makeBrush() {
  const values = new Float32Array(256 * 256)
  const random = seeded(127)
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) values[y * 256 + x] = (random() - 0.5) * 8
  }
  for (let s = 16; s >= 1; s /= 2) {
    const weight = Math.pow(s, 0.55) * 0.79
    for (let y = 0; y < 256; y += 2 * s) {
      const row = y * 256
      for (let x = s; x < 256; x += 2 * s) {
        values[row + x] =
          0.5 * (values[row + x - s] + values[row + ((x + s) & 255)]) + (random() - 0.5) * weight
      }
    }
    for (let y = s; y < 256; y += 2 * s) {
      const row = y * 256,
        offset = s * 256
      for (let x = 0; x < 256; x += s) {
        const i = row + x
        values[i] = 0.5 * (values[i - offset] + values[(i + offset) & 65535]) + (random() - 0.5) * weight
      }
    }
  }
  return values
}
let brush: Float32Array | undefined

// Paint premultiplied light and coverage for the whole cloudscape. Each curl has a cool base,
// a soft terminator, then a warm cap. Front curls fade into the mass below them.
function cumulus(w: number, h: number) {
  const field = new Float32Array(w * h)
  const coverage = new Float32Array(w * h)
  const stride = (w + 31) >> 5
  const occupied = new Uint8Array(stride * ((h + 31) >> 5))
  const random = seeded(433)
  function puff(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    sun: number,
    light: number,
    opacity: number,
  ) {
    const left = Math.max(0, Math.floor(cx - rx)),
      right = Math.min(w, cx + rx)
    const top = Math.max(0, Math.floor(cy - ry)),
      bottom = Math.min(h, cy + ry)
    if (right <= left || bottom <= top) return
    for (let i = Math.max(0, top - 12) >> 5; i <= Math.min(h - 1, bottom + 12) >> 5; i++) {
      const start = i * stride
      occupied.fill(
        1,
        start + (Math.max(0, left - 12) >> 5),
        start + (Math.min(w - 1, right + 12) >> 5) + 1,
      )
    }
    const feather = Math.max(2.75, Math.min(rx, ry) * 0.4)
    for (let y = top; y < bottom; ++y) {
      const dy = (y - cy) / ry,
        d = 1 - dy * dy
      for (let x = left, i = y * w + x; x < right; ++x, ++i) {
        const dx = (x - cx) / rx,
          z = d - dx * dx
        if (z <= 0) continue
        const facing = sun * dx - dy + 0.28 * Math.sqrt(z)
        const value = Math.max(
          0.22,
          Math.min(1, light + facing * 0.229 + 0.185 * Math.min(1, Math.max(0, (facing - 0.49) * 6))),
        )
        const a = Math.min(1, z * feather) * opacity * Math.min(1, 1.08 - dy * 0.41)
        const old = field[i]
        const alpha = a * (old > value * coverage[i] ? Math.min(1, Math.max(0.095, 0.8 - dy)) : 1)
        field[i] += (value - old) * alpha
        coverage[i] += (1 - coverage[i]) * alpha
      }
    }
  }

  // x/y denote the centre of the cloud shelf. A negative span reverses the wind.
  function bank(x: number, y: number, span: number, height: number, depth = 1) {
    const cx = x * w,
      cy = y * h,
      rx = Math.abs(span) * w,
      ry = height * h
    const sun = x < 0.5 ? 0.68 : -0.68
    const side = span * w
    function roll(u: number, v: number, a: number, b: number, light: number, curls: number) {
      const px = cx + side * u,
        py = cy + ry * v,
        rw = rx * a,
        rh = ry * b
      for (let i = 0; i < curls; ++i) {
        const angle = Math.PI * (1 + (i + random()) / curls)
        const size = 0.18 + random() * 0.242
        puff(
          px + rw * Math.cos(angle) * 0.785,
          py + rh * Math.sin(angle) * 0.683,
          rw * size,
          rh * size,
          sun,
          light,
          depth * 0.74,
        )
      }
      puff(px, py, rw, rh, sun, light, depth)
    }
    // Wind-swept base and a broken flank of smaller towers.
    roll(0.03, 0.066, 0.878, 0.244, 0.29, 4)
    roll(-0.28, 0.156, 0.56, 0.247, 0.25, 2)
    roll(0.18, 0.125, 0.44, 0.198, 0.28, 1)
    roll(0.775, -0.032, 0.219, 0.117, 0.44, 4)
    roll(0.56 + random() * 0.08, -0.11, 0.155, 0.14 + 0.15 * random(), 0.49, 3)
    roll(0.29, -0.17, 0.21, 0.18 + random() * 0.16, 0.48, 3)
    roll(-0.49, -0.2, 0.32, 0.3 + random() * 0.21, 0.44, 3)
    roll(-0.21 + random() * 0.23, -0.36, 0.28 + 0.1 * random(), 0.5 + 0.19 * random(), 0.51, 3)
    roll(-0.07, -0.29, 0.169, 0.19, 0.435, 1)
    roll(0.2, -0.1, 0.17, 0.19, 0.42, 2)
    roll(-0.52, -0.04, 0.31, 0.28, 0.39, 3)
    roll(-0.24, 0.05, 0.23, 0.24, 0.34, 3)
    puff(cx + side * 0.062, cy + ry * 0.111, rx * 0.12, ry * 0.079, sun, 0.34, depth * 0.48)
    roll(0.47, 0.028, 0.19, 0.13, 0.35, 2)
  }

  // Perspective compresses the banks as they recede into the open middle.
  const portrait = Math.min(1, Math.max(0, (1.55 - w / h) / 1.05))
  const scale = Math.min(1, (h * 1.85) / w)
  const tall = 1 - 0.498 * portrait
  const wide = scale * (0.966 + 0.378 * portrait)
  function edge(right: boolean, x: number, y: number, span: number, height: number, depth = 1) {
    bank(right ? 1 - x * wide : x * wide, y, (right ? -1 : 1) * span * wide, height * tall, depth)
  }

  edge(false, 0.023, 0.234, 0.09, 0.069, 0.39)
  edge(true, 0.035, 0.187, 0.164, 0.08, 0.34)
  edge(false, 0.191, 0.125 - 0.017 * portrait, 0.02, 0.021, 0.52)
  edge(true, 0.158, 0.238, 0.024, 0.021, 0.54)
  edge(false, 0.119, 0.197 - 0.023 * portrait, 0.167, 0.129)
  edge(true, 0.064, 0.194, 0.172, 0.125)
  edge(false, 0.005, 0.234 - 0.026 * portrait, 0.144, 0.147)
  edge(true, -0.043, 0.231, 0.167, 0.153)
  edge(false, 0.008, 0.605, 0.081, 0.055, 0.12)
  edge(true, 0.014, 0.638, 0.134, 0.048, 0.13)
  edge(true, 0.105, 0.576, 0.012, 0.013, 0.21)

  // Distant islands of cloud and overlapping banks of the lower sea.
  bank(0.41, 0.949, 0.138, 0.075 * tall, 0.24)
  bank(0.718, 0.871, -0.161, 0.074 * tall, 0.25)
  bank(0.364, 0.88, 0.047, 0.029 * tall, 0.16)
  edge(false, 0.126, 0.876 - 0.072 * portrait, 0.165, 0.098, 0.88)
  edge(true, 0.174, 0.911 - 0.085 * portrait, 0.165, 0.128, 0.96)
  edge(false, 0.017, 0.819 - 0.096 * portrait, 0.15, 0.183)
  edge(true, 0.032, 0.774 - 0.154 * portrait, 0.126, 0.185)
  edge(true, 0.017, 0.863 - 0.144 * portrait, 0.172, 0.206)
  edge(false, 0.083, 0.942 - 0.01 * portrait, 0.194, 0.17)
  bank(0.286, 1.033, 0.184, 0.127 * tall)
  bank(0.575, 1.02, -0.246, 0.127 * tall)
  edge(true, 0.13, 0.991 - 0.032 * portrait, 0.184, 0.138)
  edge(false, 0.015, 1.015, 0.163, 0.182)
  edge(true, -0.02, 1.005, 0.174, 0.238)
  if (portrait > 0) {
    edge(true, 0.012, 0.862, 0.128, 0.239, portrait)
    edge(true, 0.084, 0.97, 0.125, 0.2, portrait)
    edge(false, -0.024, 0.81, 0.178, 0.172, portrait)
    edge(false, 0.023, 1.013, 0.238, 0.191, portrait)
  }
  return { field, coverage, occupied, stride }
}

function ramp(colors: number[], steps: number) {
  const result = new Float32Array(steps * 3)
  for (let i = 0; i < steps; i++) {
    const f = (i / steps) * (colors.length - 1),
      k = f | 0,
      t = f - k
    for (let c = 0; c < 3; c++) {
      const s = 16 - c * 8
      result[i * 3 + c] = ((colors[k] >> s) & 255) * (1 - t) + ((colors[k + 1] >> s) & 255) * t
    }
  }
  return result
}

// The sun and auroral curtains lie behind the banks, so even a very bright
// patch of sky can't wash out the shaded side of a foreground cloud.
function atmosphere(pixels: ImageData, style: number, noise: Float32Array) {
  const { width: w, height: h, data } = pixels
  const sky = ramp(skies[style], h)
  let seed = 714
  for (let y = 0, i = 0; y < h; ++y) {
    const r = sky[y * 3],
      g = sky[y * 3 + 1],
      b = sky[y * 3 + 2]
    for (let x = 0; x < w; ++x, i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0
      const grain = seed * (2 / 0x80000000) + noise[((y & 255) << 8) | (x & 255)] * 0.49
      data[i] = r + grain
      data[i + 1] = g + grain
      data[i + 2] = b + grain
      data[i + 3] = 255
    }
  }

  if (style === 1) {
    const radius = Math.min(w, h) * 0.081
    const cx = w * (w > h ? 0.23 : 0.294),
      cy = h * (w > h ? 0.811 : 0.753)
    for (let y = 0; y < h; y++) {
      const dy = (y - cy) / radius
      for (let x = 0, i = y * w * 4; x < w; x++, i += 4) {
        const dx = (x - cx) / radius
        const d = dx * dx + dy * dy
        const glow = 1 / (0.94 + d * 0.29)
        const disc = Math.max(0, Math.min(1, (1 - d) * radius * 0.5))
        data[i] += glow * 85
        data[i + 1] += glow * 54 + disc * 27
        data[i + 2] += glow * 41 + disc * 76
      }
    }
  } else if (style === 2) {
    const random = seeded(818)
    for (let x = 0; x < w; x++) {
      const t = x / w
      const wave = 0.21 + Math.cos(t * 5.4) * 0.092 + 0.032 * Math.sin(t * 13)
      const fold = 0.038 * Math.sin(t * 21 + Math.sin(t * 9))
      const intensity = 0.6 + 0.1 * Math.sin(t * 38) + 0.055 * Math.cos(t * 127) + 0.1 * random()
      for (let y = 0, i = x * 4; y < h * 0.47; y++, i += w * 4) {
        const v = y / h - wave
        const top = v + fold
        const fade = intensity * Math.min(1, (0.47 - y / h) * 9)
        const violet = fade / (1 + (v + 0.073) ** 2 * 310)
        const green = fade / (1 + top * top * (top < 0 ? 93 : 1140))
        data[i] += violet * 87 + green * 6
        data[i + 1] += green * 134
        data[i + 2] += green * 61 + violet * 76
      }
    }
  }
}

function lightning(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const random = seeded(177)
  ctx.save()
  ctx.resetTransform()
  ctx.globalCompositeOperation = 'screen'
  const width = Math.min(w, h)
  for (const side of [1, -1]) {
    const x = side > 0 ? 0.063 * w : 0.946 * w
    const y = side > 0 ? 0.245 * h : 0.227 * h
    const glow = ctx.createRadialGradient(x, y, 0, x, y, width * 0.19)
    glow.addColorStop(0, '#b1d9ff91')
    glow.addColorStop(0.31, '#8978ed55')
    glow.addColorStop(1, '#914dea00')
    ctx.fillStyle = glow
    ctx.fillRect(x - width * 0.19, y - width * 0.19, width * 0.38, width * 0.38)
    const path = new Path2D()
    function fork(px: number, py: number, dir: number, steps: number) {
      for (let i = 0; i < steps; i++) {
        const dx = width * (0.002 + random() * 0.013) * dir
        const dy = width * (0.006 + random() * 0.014)
        path.moveTo(px, py)
        px += i % 4 === 2 ? -dx : dx
        py += dy
        path.lineTo(px, py)
        if (i === 4 && steps > 9) fork(px, py, -dir, 8)
      }
    }
    fork(x, y, side, side > 0 ? 16 : 10)
    ctx.lineCap = 'round'
    for (const weight of [7, 3, 1]) {
      ctx.lineWidth = (weight * width) / 535
      const flash = ctx.createLinearGradient(x, y, x, y + width * (side > 0 ? 0.235 : 0.152))
      const tint = weight > 1 ? '#9ca1ff' : '#badcff'
      flash.addColorStop(0, tint + (weight > 1 ? '24' : 'dd'))
      flash.addColorStop(1, tint + '00')
      ctx.strokeStyle = flash
      ctx.stroke(path)
    }
  }
  ctx.restore()
}

/** Bake once at backing-store resolution. Themes: clear, sunset, aurora, storm. */
export function paintSky(ctx: CanvasRenderingContext2D, w: number, h: number, theme: number): void {
  if (w <= 0 || h <= 0) return
  const style = skies[theme] ? theme : 0
  const palette = ramp(clouds[style], 256)
  // Shade the soft volumes at reduced resolution, then sample at full device
  // resolution for the contours and paper grain. Skip empty 32x32 tiles.
  const scale = Math.min(1, 504 / Math.sqrt(w * h))
  const sw = Math.max(2, Math.ceil(w * scale)),
    sh = Math.max(2, Math.ceil(h * scale))
  const { field, coverage, occupied, stride } = cumulus(sw, sh)
  const noise = (brush ??= makeBrush())
  const pixels = ctx.createImageData(w, h)
  const data = pixels.data
  atmosphere(pixels, style, noise)
  for (let y = 0, i = 0; y < h; ++y) {
    const sourceY = y * scale,
      row = (sourceY >> 5) * stride
    const haze = style === 0 ? Math.max(0, y / h - 0.38) * 31 : 0
    for (let x = 0; x < w; ++x, i += 4) {
      const sourceX = x * scale
      if (!occupied[row + (sourceX >> 5)]) continue
      const n = ((y & 255) << 8) | (x & 255)
      const grain = noise[(n + 19123) & 65535]
      const fx = Math.min(sw - 1.001, Math.max(0, sourceX + noise[n] * 0.512 + grain * 0.093))
      const fy = Math.min(sh - 1.001, Math.max(0, sourceY + noise[n ^ 0x8080] * 0.31))
      const j = (fy | 0) * sw + (fx | 0)
      const tx = fx - (fx | 0),
        ty = fy - (fy | 0)
      const light =
        (field[j] * (1 - tx) + field[j + 1] * tx) * (1 - ty) +
        (field[j + sw] * (1 - tx) + field[j + sw + 1] * tx) * ty
      if (light > 0) {
        const a =
          (coverage[j] * (1 - tx) + coverage[j + 1] * tx) * (1 - ty) +
          (coverage[j + sw] * (1 - tx) + coverage[j + sw + 1] * tx) * ty
        const k =
          3 *
          (Math.min(255, Math.max(0, (light / a - 0.205) * 318 + noise[n] * 3 + grain * 1.45 + haze)) |
            0)
        data[i] += (palette[k] - data[i]) * a + grain * 0.33
        data[i + 1] += (palette[k + 1] - data[i + 1]) * a + grain * 0.33
        data[i + 2] += (palette[k + 2] - data[i + 2]) * a + grain * 0.33
      }
    }
  }
  ctx.putImageData(pixels, 0, 0)
  if (style === 3) lightning(ctx, w, h)
}
