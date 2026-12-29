import { epub } from './epub'
import { pdfInfo } from './pdf'
import { txt } from './txt'
import { openDB } from 'idb'
export type Chapter = { title: string; pos: number }
export type Book = {
  added?: number
  notes?: import('./Notes').Note[]
  id: string
  title: string
  author: string
  file: Blob
  cover?: Blob
  text: string
  toc: Chapter[]
  format: string
  pos: number
  progress: number
  last: number
  groups: string[]
}
export const db = openDB('tintamate', 1, {
  upgrade(d) {
    d.createObjectStore('books', { keyPath: 'id' })
    d.createObjectStore('meta')
  },
})
export async function all(): Promise<Book[]> {
  return ((await (await db).getAll('books')) as Book[]).sort(
    (a, b) => (b.added || 0) - (a.added || 0),
  )
}
export async function save(b: Book) {
  await (await db).put('books', b)
}
export async function parse(
  file: Blob,
  name: string,
  id: string = crypto.randomUUID(),
): Promise<Book> {
  const format = name.split('.').pop()!.toUpperCase()
  if (!['EPUB', 'TXT', 'PDF'].includes(format))
    throw Error('Formato no compatible')
  const b =
    format === 'TXT'
      ? await txt(file)
      : format === 'PDF'
        ? await pdfInfo(file)
        : await epub(file)
  return {
    ...b,
    title: b.title || name.replace(/\.\w+$/, ''),
    author: b.author || 'Autor desconocido',
    file,
    id,
    format,
    added: id.startsWith('demo') ? 0 : Date.now(),
    pos: 0,
    progress: 0,
    last: 0,
    groups: [],
  }
}
export async function init() {
  const d = await db
  if (!(await d.get('meta', 'ready'))) {
    const books = await Promise.all(
      [0, 1, 2, 3, 4].map(async (i) =>
        parse(
          await (await fetch('/' + i + '.epub')).blob(),
          i + '.epub',
          'demo' + i,
        ),
      ),
    )
    const tx = d.transaction(['books', 'meta'], 'readwrite')
    books.forEach((b) => tx.objectStore('books').put(b))
    await tx.objectStore('meta').put(true, 'ready')
    await tx.done
  }
  return all()
}
