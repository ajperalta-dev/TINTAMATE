import { useEffect, useState, useRef, type ReactNode } from 'react'
import { X, BookOpen } from 'lucide-react'
import type { Book } from './books'
export function Cover({ book }: { book: Book }) {
  const [url, set] = useState('')
  useEffect(() => {
    if (book.cover) {
      const u = URL.createObjectURL(book.cover)
      set(u)
      return () => URL.revokeObjectURL(u)
    }
  }, [book.cover])
  return url ? (
    <img alt="" className="cover" src={url} />
  ) : (
    <span className="cover placeholder">
      <BookOpen />
      {book.title}
    </span>
  )
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current!.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="p-6 grid gap-5">
        <header className="flex justify-between items-center">
          <h2>{title}</h2>
          <button aria-label="Cerrar" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
