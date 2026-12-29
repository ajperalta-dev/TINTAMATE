import { EPUB } from 'foliate-js/epub.js'
import { unzipSync, strFromU8 } from 'fflate'
import type { Chapter } from './books'

const label = (v: unknown): string =>
  typeof v === 'string'
    ? v
    : v && typeof v === 'object'
      ? label('name' in v ? v.name : Object.values(v)[0])
      : ''

// Keep mixed content in source order without inserting untrusted markup into the reader.
function extract(doc: Document, base: number, toc: Chapter[]) {
  let text = '',
    buffer = '',
    heading = false
  function flush() {
    const line = buffer.trim().replace(/[ \t]+/g, ' ')
    buffer = ''
    if (!line) return
    if (heading)
      toc.push({ title: line.slice(0, 125), pos: base + text.length })
    text += line + '\n\n'
  }
  function walk(node: Node) {
    if (node.nodeType === Node.TEXT_NODE) {
      buffer += node.textContent?.replace(/\s+/g, ' ')
      return
    }
    if (!(node instanceof Element)) return
    const tag = node.localName.toLowerCase()
    if (['script', 'style', 'nav', 'head', 'svg', 'noscript'].includes(tag))
      return
    if (tag === 'br') {
      buffer += '\n'
      return
    }
    if (tag === 'img') {
      buffer += node.getAttribute('alt') || ''
      return
    }
    const isHeading = /^h[1-6]$/.test(tag)
    const block =
      isHeading ||
      /^(p|li|div|section|article|tr|pre|blockquote|aside|figure|figcaption|dt|dd)$/.test(
        tag,
      )
    if (block) flush()
    if (isHeading) heading = true
    for (const child of node.childNodes) walk(child)
    if (block) flush()
    if (isHeading) heading = false
  }
  walk(doc.documentElement)
  flush()
  return text
}
export async function epub(file: Blob) {
  const data = unzipSync(new Uint8Array(await file.arrayBuffer()))
  const entry = (url: string) => data[url] ?? data[decodeURI(url)]
  const e = new EPUB({
    loadText: (u: string) => (entry(u) ? strFromU8(entry(u)) : null),
    loadBlob: (u: string) => entry(u) && new Blob([entry(u).slice()]),
    getSize: (u: string) => entry(u)?.length || 0,
  })
  try {
    await e.init()
    const toc: Chapter[] = []
    let text = ''
    for (const section of e.sections) {
      if (section.linear === 'no') continue
      const start = text.length,
        before = toc.length
      const doc = await section.createDocument()
      text += extract(doc, start, toc)
      if (text.length > start && toc.length === before)
        toc.push({
          title: text.slice(start, start + 60).split('\n')[0],
          pos: start,
        })
    }
    if (!text.trim()) throw Error('El EPUB no contiene texto legible.')
    const cover = await e.getCover().catch(() => null)
    return {
      title: label(e.metadata.title),
      author: label(e.metadata.author),
      cover: cover || undefined,
      text,
      toc,
    }
  } finally {
    e.destroy()
  }
}
