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
  if (!(await d.get('meta', 'yoga-v1'))) {
    const titles = [
      ['yoga-sutras', 'Yoga Sutras · English', 'Patañjali · Charles Johnston (1912)'],
      ['bhagavad-gita', 'Bhagavad Gita · English', 'Edwin Arnold (1885)'],
    ]
    const books = await Promise.all(titles.map(async ([id, title, author]) => {
      const response = await fetch('/' + id + '.epub')
      if (!response.ok) throw Error('No pudimos cargar la colección Yoga.')
      const book = await parse(await response.blob(), id + '.epub', id)
      const cover = await fetch('/' + id + '.svg')
      if (!cover.ok) throw Error('No pudimos cargar las portadas de Yoga.')
      return {...book, title, author, cover: await cover.blob(), groups: ['Yoga'], added: 1}
    }))
    const tx = d.transaction(['books', 'meta'], 'readwrite')
    for (const book of books) {
      if (!(await tx.objectStore('books').get(book.id))) await tx.objectStore('books').put(book)
    }
    await tx.objectStore('meta').put(true, 'yoga-v1')
    await tx.done
  }
  return all()
}
