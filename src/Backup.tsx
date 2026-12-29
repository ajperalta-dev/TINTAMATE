import { useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { zipSync, strToU8, strFromU8, unzipSync } from 'fflate'
import { type Book, db, parse, all } from './books'

async function exportBooks(books: Book[]) {
  const files: Record<string, Uint8Array> = {}
  const items = books.map(
    ({ id, title, format, pos, progress, last, groups, notes, added }) => ({
      id,
      title,
      format,
      pos,
      progress,
      last,
      groups,
      notes,
      added,
    }),
  )
  files['tintamate.json'] = strToU8(JSON.stringify({ version: 1, items }))
  for (const [i, b] of books.entries())
    files[i + '.' + b.format] = new Uint8Array(await b.file.arrayBuffer())
  const a = document.createElement('a')
  a.download = 'Tintamate-' + new Date().toISOString().slice(0, 10) + '.zip'
  a.href = URL.createObjectURL(
    new Blob([zipSync(files, { level: 0 }).slice()], {
      type: 'application/zip',
    }),
  )
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
async function restore(file: File) {
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()))
  const { items, version } = JSON.parse(strFromU8(files['tintamate.json']))
  if (version !== 1 || !Array.isArray(items)) throw Error()
  const books: Book[] = []
  for (const [i, b] of (items as Book[]).entries()) {
    if (
      typeof b.id !== 'string' ||
      typeof b.title !== 'string' ||
      !Array.isArray(b.groups) ||
      !b.groups.every((g) => typeof g === 'string') ||
      !Number.isSafeInteger(b.pos) ||
      b.pos < 0 ||
      !Number.isFinite(b.progress) ||
      !Number.isFinite(b.last)
    )
      throw Error()
    const entry = files[i + '.' + b.format]
    const parsed = await parse(
      new Blob([entry.slice()]),
      b.title + '.' + b.format,
      b.id,
    )
    if (b.format !== 'PDF' && b.pos > parsed.text.length) throw Error()
    if (
      b.notes &&
      (!Array.isArray(b.notes) ||
        !b.notes.every(
          (n) =>
            Number.isInteger(n.start) &&
            Number.isInteger(n.end) &&
            n.start >= 0 &&
            n.start <= n.end &&
            n.end <= parsed.text.length &&
            typeof n.note === 'string',
        ))
    )
      throw Error()
    const { pos, last, progress, groups, notes, added } = b
    books.push({ ...parsed, pos, last, progress, groups, notes, added })
  }
  if (
    !confirm(
      '¿Importar ' +
        books.length +
        ' libros? Si ya están en tu biblioteca, se reemplazarán sus notas, colecciones y avances por los de la copia.',
    )
  )
    return
  const tx = (await db).transaction('books', 'readwrite')
  books.forEach((b) => tx.store.put(b))
  await tx.done
}
export default function Backup({
  books,
  set,
}: {
  books: Book[]
  set: (b: Book[]) => void
}) {
  const [msg, status] = useState(''),
    [busy, wait] = useState(false)
  async function run(file?: File) {
    wait(true)
    status('Preparando la copia…')
    try {
      if (file) {
        await restore(file)
        set(await all())
        status('')
      } else {
        await exportBooks(books)
        status('Descarga iniciada.')
      }
    } catch {
      status(
        'No pudimos procesar la copia. Revisá el archivo y el espacio disponible.',
      )
    } finally {
      wait(false)
    }
  }
  return (
    <>
      <p>
        Guardá tus libros, colecciones, avances y anotaciones en un archivo ZIP.
        Conservá la copia en un lugar privado.
      </p>
      <button disabled={busy} className="primary" onClick={() => run()}>
        <Download />
        Exportar copia
      </button>
      <label className="flex items-center gap-2">
        <Upload />
        Importar copia
      </label>
      <input
        aria-label="Importar copia"
        type="file"
        disabled={busy}
        accept=".zip"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) run(f)
          e.target.value = ''
        }}
      />
      <p role="status">{msg}</p>
    </>
  )
}
