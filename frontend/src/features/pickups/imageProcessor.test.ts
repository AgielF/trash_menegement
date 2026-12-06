import { afterEach, expect, test, vi } from 'vitest'
import { processImage } from './imageProcessor'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('resizes, watermarks, JPEG-encodes and hashes the processed image', async () => {
  const close = vi.fn()
  const drawImage = vi.fn()
  const fillRect = vi.fn()
  const fillText = vi.fn()
  const context = {
    drawImage,
    fillRect,
    fillText,
    measureText: vi.fn(() => ({ width: 30 })),
  } as unknown as CanvasRenderingContext2D
  const blob = new Blob(['jpeg'])
  const toBlob = vi.fn((callback: BlobCallback) => {
    callback(blob)
  })
  const canvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(() => context),
    toBlob,
  } as unknown as HTMLCanvasElement
  const digest = vi.fn().mockResolvedValue(new Uint8Array([0xab, 0xcd]).buffer)

  vi.stubGlobal(
    'createImageBitmap',
    vi.fn().mockResolvedValue({ width: 2000, height: 1000, close }),
  )
  vi.stubGlobal('crypto', { subtle: { digest } })
  vi.spyOn(document, 'createElement').mockReturnValue(canvas)

  const result = await processImage(new File(['source'], 'photo.png'), 'WIB\nPetugas\nRT 01 · Budi')

  expect(canvas.width).toBe(1280)
  expect(canvas.height).toBe(640)
  expect(drawImage).toHaveBeenCalledWith(expect.objectContaining({ width: 2000 }), 0, 0, 1280, 640)
  expect(fillRect).toHaveBeenCalledOnce()
  expect(fillText).toHaveBeenCalledTimes(3)
  expect(toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.75)
  expect(digest).toHaveBeenCalledWith('SHA-256', await blob.arrayBuffer())
  expect(result).toEqual({
    buffer: await blob.arrayBuffer(),
    sha256: 'abcd',
    width: 1280,
    height: 640,
    mime: 'image/jpeg',
  })
  expect(close).toHaveBeenCalledOnce()
})
