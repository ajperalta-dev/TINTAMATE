import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Maximize,
} from 'lucide-react'
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { Props } from './Reader'
import { themes } from './themes'

async function load(file: Blob) {
  const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs')
  pdf.GlobalWorkerOptions.workerSrc = worker
  return pdf.getDocument({
    data: await file.arrayBuffer(),
    wasmUrl: location.origin + '/wasm/',
    standardFontDataUrl: location.origin + '/standard_fonts/',
    cMapUrl: location.origin + '/cmaps/',
    cMapPacked: true,
  }).promise
}
async function render(doc: PDFDocumentProxy, index: number, width: number) {
  const page = await doc.getPage(index + 1)
  const size = page.getViewport({ scale: 1 })
  const viewport = page.getViewport({
    scale: Math.min(
      width / size.width,
      Math.sqrt(14500000 / (size.width * size.height)),
    ),
  })
  const canvas = document.createElement('canvas')
  canvas.width = viewport.width
  canvas.height = viewport.height
  await page.render({ canvas, viewport }).promise
  return canvas
}
export async function pdfInfo(file: Blob) {
  const doc = await load(file)
  try {
    const { info } = (await doc.getMetadata()) as {
      info: { Title?: string; Author?: string }
    }
    const canvas = await render(doc, 0, 420)
    const cover = await new Promise<Blob | undefined>((r) =>
      canvas.toBlob((b) => r(b || undefined), 'image/jpeg'),
    )
    return {
      title: info.Title || '',
      author: info.Author || '',
      text: '',
      toc: [],
      cover,
    }
  } finally {
    await doc.loadingTask.destroy()
  }
}
export function Pdf({ book, update, close }: Props) {
  const [doc, set] = useState<PDFDocumentProxy>(),
    [page, go] = useState(book.pos),
    [zoom, scale] = useState(100)
  const [theme, change] = useState<keyof typeof themes>(
    () => (localStorage.pdfTheme as keyof typeof themes) || 'Papel',
  )
  useEffect(() => {
    localStorage.pdfTheme = theme
  }, [theme])
  const frame = useRef<HTMLDivElement>(null),
    touch = useRef(0)
  const [backgroundColor, color] = themes[theme]
  useEffect(() => {
    const task = load(book.file)
    let active = true
    task
      .then((d) => {
        if (active) set(d)
      })
      .catch(() => alert('No pudimos abrir el PDF.'))
    return () => {
      active = false
      task.then((d) => d.loadingTask.destroy()).catch(() => {})
    }
  }, [])
  function turn(dx: number) {
    if (doc && page + dx >= 0 && page + dx < doc.numPages) go(page + dx)
  }
  useEffect(() => {
    if (!doc) return
    update({
      ...book,
      last: Date.now(),
      pos: page,
      progress: Math.round(((page + 1) * 100) / doc.numPages),
    })
    function key(e: KeyboardEvent) {
      if (e.target instanceof HTMLSelectElement) return
      if (e.key === 'ArrowRight') turn(1)
      if (e.key === 'ArrowLeft') turn(-1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [page, doc])
  useEffect(() => {
    if (!doc) return
    let active = true
    const el = frame.current!
    render(
      doc,
      page,
      ((el.clientWidth * zoom) / 100) * Math.min(2, devicePixelRatio),
    )
      .then((canvas) => {
        if (!active) return
        canvas.style.cssText =
          'margin:auto;max-width:none;width:' +
          zoom +
          '%;filter:' +
          {
            Papel: 'none',
            Sepia: 'sepia(.42)',
            Noche: 'invert(.9) hue-rotate(180deg)',
            Gris: 'grayscale(1) brightness(.85)',
          }[theme]
        el.replaceChildren(canvas)
        el.scrollTo(0, 0)
      })
      .catch(() => alert('No pudimos mostrar esta página.'))
    return () => {
      active = false
    }
  }, [doc, page, theme, zoom])
  return (
    <main className="reader" style={{ backgroundColor, color }}>
      <header>
        <button aria-label="Volver a la biblioteca" onClick={close}>
          <ArrowLeft />
        </button>
        <span className="truncate mr-auto">{book.title}</span>
        <button
          aria-label="Alejar"
          disabled={zoom <= 50}
          onClick={() => scale(zoom - 25)}
        >
          <Minus />
        </button>
        {zoom}%
        <button
          aria-label="Acercar"
          disabled={zoom >= 300}
          onClick={() => scale(zoom + 25)}
        >
          <Plus />
        </button>
        <select
          aria-label="Tema"
          value={theme}
          onChange={(e) => change(e.target.value as typeof theme)}
        >
          {Object.keys(themes).map((t) => (
            <option key={t} style={{ backgroundColor, color }}>
              {t}
            </option>
          ))}
        </select>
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
        ref={frame}
        className="w-full overflow-auto"
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - touch.current
          if (zoom <= 100 && Math.abs(dx) > 60) turn(dx < 0 ? 1 : -1)
        }}
      />
      <footer>
        <button aria-label="Página anterior" onClick={() => turn(-1)}>
          <ChevronLeft />
        </button>
        {doc ? page + 1 + ' / ' + doc.numPages : 'Cargando…'}
        <button aria-label="Página siguiente" onClick={() => turn(1)}>
          <ChevronRight />
        </button>
      </footer>
    </main>
  )
}
