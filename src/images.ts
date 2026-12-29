export const imageTypes = 'image/png,image/jpeg,image/webp'

export async function photo(file: File, kind: 'portrait' | 'turnaround') {
  if (!imageTypes.split(',').includes(file.type) || file.size > 10 * 1024 * 1024)
    throw Error('请使用 10 MB 以内的 PNG、JPG 或 WebP 图片。')
  const image = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')!
    const { width, height } = image
    if (kind === 'portrait') {
      canvas.width = canvas.height = 192
      const side = Math.min(width, height)
      context.drawImage(image, (width - side) / 2, (height - side) / 2, side, side, 0, 0, 192, 192)
      return canvas.toDataURL('image/jpeg', 0.84)
    }

    // 保留画幅与透明背景。部分浏览器只能编码 PNG，按实际大小逐步缩小。
    let scale = Math.min(1, 2560 / Math.max(width, height))
    for (;;) {
      canvas.width = Math.max(1, Math.round(width * scale))
      canvas.height = Math.max(1, Math.round(height * scale))
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((data) => (data ? resolve(data) : reject(Error())), 'image/webp', 0.9),
      )
      if (blob.size <= 3 * 1024 * 1024) {
        return new Promise<string>((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(reader.result as string)
          reader.onerror = () => reject(reader.error)
          reader.readAsDataURL(blob)
        })
      }
      scale *= 0.75
    }
  } finally {
    image.close()
  }
}
