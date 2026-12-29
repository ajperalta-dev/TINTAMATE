import { useState, useLayoutEffect, useRef, useEffect } from 'react'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  List,
  Search,
  Maximize,
  Settings2,
} from 'lucide-react'
import { Notes, highlighted } from './Notes'
import type { Book } from './books'
import { Modal } from './ui'
import './reader.css'
import { themes } from './themes'
import { Pdf } from './pdf'
const defaults = {
  theme: 'Papel' as keyof typeof themes,
  Tamaño: 21,
  Interlineado: 1.65,
  Márgenes: 8,
  Brillo: 100,
  Calidez: 0,
}
export type Props = {
  book: Book
  update: (b: Book) => Promise<void>
  close: () => void
}
export default function Reader(props: Props) {
  return props.book.format === 'PDF' ? (
    <Pdf {...props} />
  ) : (
    <TextReader {...props} />
  )
}
function TextReader({ book, update, close }: Props) {
  const [prefs, set] = useState<typeof defaults>(
    () => JSON.parse(localStorage.prefs || 'null') || defaults,
  )
  const [pos, jump] = useState(book.pos),
    [end, limit] = useState(book.pos),
    [panel, show] = useState(''),
    [q, query] = useState('')
  const area = useRef<HTMLDivElement>(null),
    measure = useRef<HTMLDivElement>(null),
    touch = useRef(0),
    history = useRef<number[]>([])
  const { text, toc } = book
  const [backgroundColor, color] = themes[prefs.theme]
  const progress =
    end === text.length ? 100 : Math.floor((pos / text.length) * 100)
  const minutes = Math.ceil((text.length - end) / 1200)
  const remaining =
    minutes > 59
      ? Math.floor(minutes / 60) + ' h ' + (minutes % 60) + ' min'
      : minutes + ' min'
  function fit(start: number, back = false) {
    const el = measure.current!
    let lo = 1,
      hi = Math.min(20000, back ? start : text.length - start)
    while (lo < hi) {
      const n = Math.ceil((lo + hi) / 2)
      el.textContent = back
        ? text.slice(start - n, start)
        : text.slice(start, start + n)
      if (el.scrollHeight <= el.clientHeight) lo = n
      else hi = n - 1
    }
    const edge = start + (back ? -lo : lo)
    if (back) {
      if (!edge || /\s/.test(text[edge - 1])) return edge
      const n = text.slice(edge, start).search(/\s/)
      return n < 0 ? edge : edge + n + 1
    }
    if (edge >= text.length) return text.length
    if (/\s/.test(text[edge - 1])) return edge
    const cut = text.slice(start, edge).search(/\s+\S*$/)
    return cut < 1 ? edge : start + cut + 1
  }
  useLayoutEffect(() => {
    const resize = () => limit(fit(pos))
    resize()
    const obs = new ResizeObserver(resize)
    obs.observe(area.current!)
    let live = true
    document.fonts.ready.then(() => {
      if (live) resize()
    })
    return () => {
      live = false
      obs.disconnect()
    }
  }, [pos, prefs])
  useEffect(() => {
    const reset = () => {
      history.current = []
    }
    window.addEventListener('resize', reset)
    return () => window.removeEventListener('resize', reset)
  }, [])
  useEffect(() => {
    localStorage.prefs = JSON.stringify(prefs)
    history.current = []
  }, [prefs])
  useEffect(() => {
    update({ ...book, pos, progress, last: Date.now() }).catch(() =>
      alert('No pudimos guardar el progreso.'),
    )
  }, [pos, progress])
  function move(forward: boolean) {
    if (forward && end > pos && end < text.length) {
      history.current.push(pos)
      jump(end)
    }
    if (!forward && pos > 0) jump(history.current.pop() ?? fit(pos, true))
  }
  function go(n: number) {
    history.current = []
    jump(n)
    show('')
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (!panel && ['ArrowRight', 'ArrowLeft'].includes(e.key))
        move(e.key === 'ArrowRight')
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const hits: number[] = []
  if (panel === 'Buscar' && q.trim()) {
    const str = text.toLowerCase()
    for (
      let i = str.indexOf(q.toLowerCase());
      i >= 0 && hits.length < 100;
      i = str.indexOf(q.toLowerCase(), i + q.length)
    )
      hits.push(i)
  }
  return (
    <main
      className="reader"
      style={{
        backgroundColor,
        color,
        filter:
          'brightness(' + prefs.Brillo + '%) sepia(' + prefs.Calidez + '%)',
      }}
    >
      <header>
        <button aria-label="Volver a la biblioteca" onClick={close}>
          <ArrowLeft />
        </button>
        <span className="truncate mr-auto">{book.title}</span>
        <button aria-label="Índice" onClick={() => show('Índice')}>
          <List />
        </button>
        <button aria-label="Buscar" onClick={() => show('Buscar')}>
          <Search />
        </button>
        <Notes
          book={book}
          pos={pos}
          end={end}
          go={go}
          save={(notes) => update({ ...book, notes })}
          show={show}
          panel={panel}
        />
        <button aria-label="Preferencias" onClick={() => show('Preferencias')}>
          <Settings2 />
        </button>
        {document.fullscreenEnabled && (
          <button
            aria-label="Pantalla completa"
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen()
            }
          >
            <Maximize />
          </button>
        )}
      </header>
      <div
        className="stage"
        style={{
          marginInline: prefs.Márgenes + '%',
          fontSize: prefs.Tamaño,
          lineHeight: prefs.Interlineado,
        }}
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - touch.current
          if (Math.abs(dx) > 55 && !getSelection()?.toString()) {
            e.preventDefault()
            move(dx < 0)
          }
        }}
      >
        <div className="page" ref={area}>
          {highlighted(book, pos, end)}
        </div>
        <div className="page measure" ref={measure} aria-hidden />
      </div>
      <footer>
        <button aria-label="Página anterior" onClick={() => move(false)}>
          <ChevronLeft />
        </button>
        <span>
          {progress}% · {remaining} restantes
        </span>
        <button aria-label="Página siguiente" onClick={() => move(true)}>
          <ChevronRight />
        </button>
      </footer>
      {panel && panel !== 'Notas y subrayados' && (
        <Modal title={panel} close={() => show('')}>
          {panel === 'Índice' &&
            toc.map((c) => (
              <button key={c.pos} onClick={() => go(c.pos)}>
                {c.title}
              </button>
            ))}
          {panel === 'Buscar' && (
            <>
              <input
                autoFocus
                placeholder="Buscar en el libro"
                value={q}
                onChange={(e) => query(e.target.value)}
              />
              {hits.map((n) => (
                <button key={n} onClick={() => go(n)}>
                  {text.slice(n, n + 80)}…
                </button>
              ))}
              {q && !hits.length && 'Sin resultados'}
            </>
          )}
          {panel === 'Preferencias' && (
            <>
              <div className="flex flex-wrap gap-2">
                {Object.entries(themes).map(
                  ([theme, [backgroundColor, color]]) => (
                    <button
                      key={theme}
                      className="p-2 rounded border"
                      style={{ backgroundColor, color }}
                      onClick={() =>
                        set({ ...prefs, theme: theme as keyof typeof themes })
                      }
                    >
                      {theme}
                    </button>
                  ),
                )}
              </div>
              {(
                [
                  ['Tamaño', 14, 38, 1],
                  ['Interlineado', 1.15, 2.2, 0.05],
                  ['Márgenes', 4, 20, 1],
                  ['Brillo', 55, 110, 1],
                  ['Calidez', 0, 65, 1],
                ] as const
              ).map(([k, min, max, step]) => (
                <label key={k}>
                  {k} · {prefs[k]}
                  <input
                    type="range"
                    className="w-full"
                    min={min}
                    max={max}
                    step={step}
                    value={prefs[k]}
                    onChange={(e) => set({ ...prefs, [k]: +e.target.value })}
                  />
                </label>
              ))}
            </>
          )}
        </Modal>
      )}
    </main>
  )
}
