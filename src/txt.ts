import type { Chapter } from './books'
export async function txt(file: Blob) {
  const data = await file.arrayBuffer()
  let text = ''
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(data)
  } catch {
    text = new TextDecoder('windows-1252').decode(data)
  }
  text = text.replace(/\r\n?/g, '\n').trim()
  if (!text) throw Error('El archivo está vacío.')
  const toc: Chapter[] = []
  for (const match of text.matchAll(
    /^(?:cap[ií]tulo\b|parte\b|#|[IVXL]+\.?$).*/gim,
  ))
    toc.push({ title: match[0], pos: match.index })
  if (!toc.length)
    for (let pos = 0; pos < text.length; pos += 10000)
      toc.push({ title: pos ? 'Sección ' + (toc.length + 1) : 'Inicio', pos })
  return { text, toc, title: '', author: '' }
}
