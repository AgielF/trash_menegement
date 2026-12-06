export interface ProcessedImage {
  buffer: ArrayBuffer
  sha256: string
  width: number
  height: number
  mime: 'image/jpeg'
}

const MAX_IMAGE_SIDE = 1280
const JPEG_QUALITY = 0.75

/** Resize, watermark, JPEG-encode and hash a captured image entirely in-browser. */
export async function processImage(file: File, watermarkText: string): Promise<ProcessedImage> {
  const image = await createImageBitmap(file)
  try {
    const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(image.width, image.height))
    const width = Math.max(1, Math.round(image.width * scale))
    const height = Math.max(1, Math.round(image.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (context === null) throw new Error('Pemrosesan gambar tidak tersedia di perangkat ini.')

    context.drawImage(image, 0, 0, width, height)
    drawWatermark(context, watermarkText, width, height)
    const blob = await canvasToBlob(canvas)
    const buffer = await blob.arrayBuffer()
    const digest = await crypto.subtle.digest('SHA-256', buffer)
    const sha256 = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, '0'),
    ).join('')

    return { buffer, sha256, width, height, mime: 'image/jpeg' }
  } finally {
    image.close()
  }
}

function drawWatermark(
  context: CanvasRenderingContext2D,
  text: string,
  width: number,
  height: number,
): void {
  const padding = Math.max(10, Math.round(width * 0.015))
  const fontSize = Math.max(14, Math.round(width * 0.022))
  const lines = text.split('\n').filter((line) => line.length > 0)
  context.font = `600 ${fontSize.toString()}px sans-serif`
  context.textBaseline = 'bottom'
  const lineHeight = Math.round(fontSize * 1.35)
  const boxHeight = lines.length * lineHeight + padding
  const boxWidth = Math.min(
    width - padding * 2,
    Math.max(...lines.map((line) => context.measureText(line).width), 0) + padding * 2,
  )
  context.fillStyle = 'rgba(0, 0, 0, 0.62)'
  context.fillRect(padding, height - boxHeight - padding, boxWidth, boxHeight)
  context.fillStyle = '#ffffff'
  lines.forEach((line, index) => {
    context.fillText(
      line,
      padding * 2,
      height - padding * 1.5 - (lines.length - index - 1) * lineHeight,
      width - padding * 4,
    )
  })
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob === null) {
          reject(new Error('Gambar gagal dikompres. Silakan coba foto lain.'))
          return
        }
        resolve(blob)
      },
      'image/jpeg',
      JPEG_QUALITY,
    )
  })
}
