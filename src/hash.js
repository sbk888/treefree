// Average hash: a quick check for resized or re-saved copies, not proof of fraud
export async function imageHash(file) {
  const img = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 8
  const ctx = canvas.getContext('2d')
  ctx.drawImage(img, 0, 0, 8, 8)
  const d = ctx.getImageData(0, 0, 8, 8).data
  const gray = Array.from({ length: 64 }, (_, i) => d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2])
  const avg = gray.reduce((a, b) => a + b) / 64
  return gray.map(g => (g > avg ? '1' : '0')).join('')
}

export const similar = (a, b) => [...a].filter((bit, i) => bit !== b[i]).length <= 5
