import { useEffect, useState } from 'react'
import { Bookmark, NotebookPen, Trash2 } from 'lucide-react'
import type { Book } from './books'
import { Modal } from './ui'
export type Note = { start: number; end: number; note: string }
type Props = {
  book: Book
  pos: number
  end: number
  go: (n: number) => void
  save: (notes: Note[]) => void
  show: (s: string) => void
  panel: string
}
export function Notes({ book, pos, end, go, save, show, panel }: Props) {
  const notes = book.notes || []
  const [selection, pick] = useState<Note>()
  const mark = notes.find((n) => n.start === pos && n.end === pos)
  const close = () => show('')
  useEffect(() => {
    pick(undefined)
    function read() {
      const sel = getSelection(),
        el = document.querySelector('.page')
      if (
        !sel ||
        !el ||
        sel.isCollapsed ||
        !el.contains(sel.anchorNode) ||
        !el.contains(sel.focusNode)
      )
        return
      const range = sel.getRangeAt(0),
        prefix = range.cloneRange()
      prefix.selectNodeContents(el)
      prefix.setEnd(range.startContainer, range.startOffset)
      const start = pos + prefix.toString().length
      pick({ start, end: start + range.toString().length, note: '' })
    }
    document.addEventListener('selectionchange', read)
    return () => document.removeEventListener('selectionchange', read)
  }, [pos, end])
  function remove(n: Note) {
    if (confirm('¿Eliminar esta anotación?')) save(notes.filter((x) => x !== n))
  }
  function add(n: Note) {
    save([...notes, n].sort((a, b) => a.start - b.start))
    pick(undefined)
    getSelection()?.removeAllRanges()
    close()
  }
  return (
    <>
      <button
        aria-label="Marcador"
        aria-pressed={!!mark}
        onClick={() =>
          mark ? remove(mark) : add({ start: pos, end: pos, note: '' })
        }
      >
        <Bookmark fill={mark ? 'currentColor' : 'none'} />
      </button>
      <button
        aria-label="Notas y subrayados"
        onClick={() => show('Notas y subrayados')}
      >
        <NotebookPen />
      </button>
      {panel === 'Notas y subrayados' && (
        <Modal title={panel} close={close}>
          {selection ? (
            <>
              <blockquote>
                {book.text.slice(selection.start, selection.end)}
              </blockquote>
              <button className="outlineBtn" onClick={() => add(selection)}>
                Subrayar
              </button>
            </>
          ) : (
            <p>
              Seleccioná texto y tocá el lápiz para subrayar. También podés
              anotar la página actual.
            </p>
          )}
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              const note = String(
                new FormData(e.currentTarget).get('nota'),
              ).trim()
              if (note) add({ ...(selection || { start: pos, end }), note })
            }}
          >
            <textarea
              required
              aria-label="Nota"
              name="nota"
              className="p-3 border rounded"
              placeholder="Escribí una nota…"
            />
            <button className="primary">Guardar nota</button>
          </form>
          {notes.map((n, i) => (
            <div key={i} className="flex justify-between border-t pt-3">
              <button className="block!" onClick={() => go(n.start)}>
                <b>
                  {n.start === n.end ? 'Marcador' : n.note || 'Subrayado'} ·{' '}
                  {Math.floor((n.start / book.text.length) * 100)}%
                </b>
                <br />
                {book.text.slice(
                  n.start,
                  n.start + Math.min(n.end - n.start || 65, 120),
                )}
              </button>
              <button aria-label="Eliminar anotación" onClick={() => remove(n)}>
                <Trash2 size={18} />
              </button>
            </div>
          ))}
        </Modal>
      )}
    </>
  )
}
export function highlighted(book: Book, pos: number, end: number) {
  const ranges =
    book.notes?.filter(
      (n) => n.end > pos && n.start < end && n.end > n.start,
    ) || []
  const parts = []
  let offset = pos
  for (const n of ranges) {
    if (offset < n.start) parts.push(book.text.slice(offset, n.start))
    if (n.end > offset)
      parts.push(
        <mark key={n.start + '-' + n.end}>
          {book.text.slice(Math.max(offset, n.start), Math.min(end, n.end))}
        </mark>,
      )
    offset = Math.max(n.end, offset)
  }
  if (offset < end) parts.push(book.text.slice(offset, end))
  return parts
}
