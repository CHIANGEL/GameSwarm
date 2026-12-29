import { sprite, text } from './art'

// Like the map, a first draw of complex SVG paths can block a software GPU.
// Rasterise the four local drawings once after the font loads. Leave each
// original intact until its cached illustration is ready, including in hosts
// that block data URLs or canvas export.
export async function cacheRuleIcon(icon: SVGSVGElement) {
  const copy = icon.cloneNode(true) as SVGSVGElement
  const label = copy.querySelector('text')
  label?.remove()
  const { width, height } = copy.viewBox.baseVal
  const scale = 3
  copy.setAttribute('width', String(width * scale))
  copy.setAttribute('height', String(height * scale))
  const image = new Image()
  image.src =
    'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy))
  await image.decode()
  const art = sprite(width, height, scale, (c) => {
    c.drawImage(image, 0, 0, width, height)
    if (label) text(c, label.textContent!, width / 2, 42, 37, '#fff', '#984410', 5)
  })
  const layer = document.createElementNS(icon.namespaceURI, 'image') as SVGImageElement
  layer.setAttribute('width', String(width))
  layer.setAttribute('height', String(height))
  const preview = new Image()
  preview.src = art.toDataURL()
  await preview.decode()
  layer.setAttribute('href', preview.src)
  icon.replaceChildren(layer)
}
