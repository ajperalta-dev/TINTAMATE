import { useState, useRef, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Library,
  Clock3,
  Folder,
  Settings,
  HardDrive,
  Search,
  Plus,
  BookOpen,
  LayoutGrid,
  List,
  EllipsisVertical,
  ArrowDownWideNarrow,
  Menu,
  X,
  Trash2,
  FolderPlus,
  CloudDownload,
} from 'lucide-react'
import { type Book, init, save, db, parse, all } from './books'
import { Modal, Cover } from './ui'
import Backup from './Backup'
import Reader from './Reader'
import './style.css'

const tabs = ['Biblioteca', 'Recientes', 'Colecciones']
function App() {
  const [books, set] = useState<Book[]>([]),
    [active, open] = useState<Book>(),
    [tab, go] = useState(0),
    [query, search] = useState(''),
    [list, toggle] = useState(localStorage.list === 'true'),
    [sort, order] = useState('Agregados'),
    [menu, show] = useState(false),
    [modal, popup] = useState(''),
    [chosen, choose] = useState<Book>(),
    [group, filter] = useState(''),
    [used, space] = useState(0),
    [busy, status] = useState(''),
    [drag, hover] = useState(false)
  const [offline, ready] = useState(false)
  useEffect(() => {
    if (import.meta.env.PROD)
      navigator.serviceWorker?.ready.then(() => ready(true))
  }, [])
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    localStorage.list = String(list)
  }, [list])
  useEffect(() => {
    init()
      .then(set)
      .catch((e) => alert(String(e)))
    navigator.storage?.persist?.().catch(() => {})
  }, [])
  useEffect(() => {
    navigator.storage?.estimate?.().then((x) => space(x.usage || 0))
  }, [books])
  const recent = books.filter((b) => b.last).sort((a, b) => b.last - a.last)
  const hero = recent[0] || books[0]
  const groups = [...new Set(books.flatMap((b) => b.groups))]
  const visible = (tab === 1 ? recent : books).filter(
    (b) =>
      (!group || b.groups.includes(group)) &&
      (b.title + ' ' + b.author).toLowerCase().includes(query.toLowerCase()),
  )
  if (sort === 'Título')
    visible.sort((a, b) => a.title.localeCompare(b.title, 'es'))
  if (sort === 'Autor')
    visible.sort((a, b) => a.author.localeCompare(b.author, 'es'))
  if (sort === 'Progreso') visible.sort((a, b) => b.progress - a.progress)
  function navigate(i: number) {
    go(i)
    filter('')
    search('')
    show(false)
  }
  async function update(b: Book) {
    set((old) => old.map((x) => (x.id === b.id ? b : x)))
    await save(b)
  }
  async function add(files: FileList) {
    navigator.storage?.persist?.().catch(() => {})
    for (const file of Array.from(files)) {
      status('Abriendo ' + file.name + '…')
      try {
        const b = await parse(file, file.name)
        await save(b)
        set((old) => [b, ...old])
        navigate(0)
      } catch (e) {
        alert(file.name + ' · ' + String(e))
      }
    }
    status('')
  }
  const close = () => popup('')
  function groupBook(g: string) {
    if (!chosen || !g.trim()) return
    const b = {
      ...chosen,
      groups: chosen.groups.includes(g)
        ? chosen.groups.filter((x) => x !== g)
        : [...chosen.groups, g.trim()],
    }
    choose(b)
    update(b)
  }
  if (active)
    return (
      <Reader
        book={books.find((b) => b.id === active.id) || active}
        update={update}
        close={() => open(undefined)}
      />
    )
  return (
    <div
      className="shell"
      onDragOver={(e) => {
        e.preventDefault()
        hover(true)
      }}
      onDragLeave={(e) => {
        if (!e.relatedTarget) hover(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        hover(false)
        add(e.dataTransfer.files)
      }}
    >
      {drag && <div className="drop">Soltá tus libros acá</div>}
      <aside className={menu ? 'shown' : ''}>
        <div className="brand">
          <img src="/isotipo.svg" alt="" />
          Tintamate
          <button
            aria-label="Cerrar menú"
            className="mobile"
            onClick={() => show(false)}
          >
            <X />
          </button>
        </div>
        <p className="tag">Leé sin apuro</p>
        <nav>
          {[Library, Clock3, Folder].map((Icon, i) => (
            <button
              key={i}
              aria-current={tab === i ? 'page' : undefined}
              onClick={() => navigate(i)}
            >
              <Icon />
              {tabs[i]}
            </button>
          ))}
        </nav>
        <div className="mt-auto grid gap-1">
          <button onClick={() => popup('Copia de seguridad')}>
            <CloudDownload />
            Copia de seguridad
          </button>
          <button onClick={() => popup('Ajustes')}>
            <Settings />
            Ajustes
          </button>
          <div className="storage">
            <HardDrive size={17} />
            {(used / 1048576).toLocaleString('es-AR', {
              maximumFractionDigits: 1,
            })}{' '}
            MB usados
          </div>
        </div>
      </aside>
      <main>
        <header className="top">
          <button
            className="mobile"
            aria-label="Menú"
            onClick={() => show(true)}
          >
            <Menu />
          </button>
          <h1>{tabs[tab]}</h1>
          <label className="search">
            <Search size={19} />
            <input
              type="search"
              aria-label="Buscar libros"
              placeholder="Buscar por título o autor"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <button className="primary" onClick={() => input.current?.click()}>
            <Plus />
            Agregar libro
          </button>
          <input
            hidden
            type="file"
            multiple
            accept=".epub,.pdf,.txt"
            ref={input}
            onChange={async (e) => {
              await add(e.target.files!)
              input.current!.value = ''
            }}
          />
        </header>
        {busy && <p role="status">{busy}</p>}
        {tab === 0 && !query && hero && (
          <section className={hero.id === 'demo0' ? 'hero' : 'hero other'}>
            <button
              aria-label={'Abrir ' + hero.title}
              onClick={() => open(hero)}
            >
              <Cover book={hero} />
            </button>
            <div className="min-w-0">
              <div className="eyebrow">
                {hero.last ? 'Seguí leyendo' : 'Lectura recomendada'}
              </div>
              <h2 className="line-clamp-2">{hero.title}</h2>
              <p>{hero.author}</p>
              <button className="primary" onClick={() => open(hero)}>
                <BookOpen size={18} />
                {hero.last ? 'Continuar' : 'Empezar a leer'}
                {hero.last ? ' · ' + hero.progress + '%' : ''}
              </button>
            </div>
          </section>
        )}
        {tab === 2 && (
          <div className="flex flex-wrap gap-3 my-6">
            {['', ...groups].map((g) => (
              <button
                key={g}
                className={group === g ? 'primary' : 'outlineBtn'}
                onClick={() => filter(g)}
              >
                {g || 'Todas'}
              </button>
            ))}
            <p className="w-full">
              Usá el menú de un libro para crear una colección o agregarlo a una
              existente.
            </p>
          </div>
        )}
        <div className="bar">
          <h2>
            {query
              ? 'Resultados'
              : tab === 1
                ? 'Últimas lecturas'
                : group || 'Todos los libros'}{' '}
            <small>{visible.length}</small>
          </h2>
          <label className="flex items-center gap-2">
            <ArrowDownWideNarrow size={18} />
            <select
              aria-label="Ordenar libros"
              value={sort}
              onChange={(e) => order(e.target.value)}
            >
              {['Agregados', 'Título', 'Autor', 'Progreso'].map((s, i) => (
                <option key={s} value={s}>
                  {i ? s : tab === 1 ? 'Recientes' : 'Últimos agregados'}
                </option>
              ))}
            </select>
          </label>
          <div className="switch">
            <button
              aria-label="Grilla"
              aria-pressed={!list}
              onClick={() => toggle(false)}
            >
              <LayoutGrid size={18} />
            </button>
            <button
              aria-label="Lista"
              aria-pressed={list}
              onClick={() => toggle(true)}
            >
              <List size={19} />
            </button>
          </div>
        </div>
        <section className={list ? 'rows' : 'shelf'}>
          {visible.map((b) => (
            <article key={b.id}>
              <button className="book" onClick={() => open(b)}>
                <Cover book={b} />
                <span className="info">
                  <strong>{b.title}</strong>
                  <span>{b.author}</span>
                  <span className="progress">
                    <progress max="100" value={b.progress} />
                    {b.progress}%
                  </span>
                </span>
              </button>
              <button
                className="more"
                aria-label={'Opciones de ' + b.title}
                onClick={() => {
                  choose(b)
                  popup('Libro')
                }}
              >
                <EllipsisVertical size={20} />
              </button>
            </article>
          ))}
        </section>
        {!visible.length && (
          <p>
            {query
              ? 'No encontramos libros.'
              : tab === 1
                ? 'Abrí un libro para verlo acá.'
                : 'Agregá o arrastrá un EPUB, PDF o TXT.'}
          </p>
        )}
      </main>
      {modal && (
        <Modal title={modal === 'Libro' ? chosen!.title : modal} close={close}>
          {modal === 'Libro' && chosen && (
            <>
              <p>
                {chosen.author} · {chosen.format}
              </p>
              <h3 className="flex items-center gap-2">
                <FolderPlus />
                Colecciones
              </h3>
              {groups.map((g) => (
                <label key={g}>
                  <input
                    type="checkbox"
                    checked={chosen.groups.includes(g)}
                    onChange={() => groupBook(g)}
                  />{' '}
                  {g}
                </label>
              ))}
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  const g = String(
                    new FormData(e.currentTarget).get('group'),
                  ).trim()
                  if (!chosen.groups.includes(g)) groupBook(g)
                  e.currentTarget.reset()
                }}
              >
                <input
                  name="group"
                  required
                  placeholder="Nueva colección"
                  aria-label="Nueva colección"
                />
                <button className="primary">Crear</button>
              </form>
              <button
                onClick={async () => {
                  if (
                    confirm('¿Eliminar «' + chosen.title + '» y sus notas?')
                  ) {
                    await (await db).delete('books', chosen.id)
                    set(await all())
                    filter('')
                    close()
                  }
                }}
              >
                <Trash2 />
                Eliminar libro
              </button>
            </>
          )}
          {modal === 'Copia de seguridad' && <Backup books={books} set={set} />}
          {modal === 'Ajustes' && (
            <>
              <p role="status">
                {offline
                  ? 'Disponible sin conexión'
                  : import.meta.env.PROD
                    ? 'Preparando la lectura sin conexión…'
                    : 'Modo de desarrollo'}
              </p>
              <p>
                Los libros se guardan en este dispositivo. Abrí un libro para
                ajustar el tema y la lectura.
              </p>
              <label>
                Vista de biblioteca
                <select
                  className="outlineBtn mt-2"
                  value={list ? 'Lista' : 'Grilla'}
                  onChange={(e) => toggle(e.target.value === 'Lista')}
                >
                  <option>Grilla</option>
                  <option>Lista</option>
                </select>
              </label>
              <button
                className="outlineBtn"
                onClick={async () =>
                  alert(
                    (await navigator.storage?.persist?.())
                      ? 'Almacenamiento persistente activo.'
                      : 'El navegador no habilitó la persistencia. Guardá una copia de seguridad.',
                  )
                }
              >
                Solicitar almacenamiento persistente
              </button>
            </>
          )}
        </Modal>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('/sw.js')
