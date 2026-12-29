import { openDB } from 'idb'
import { useSyncExternalStore } from 'react'
import { defaults, type Library, type Book, type Card, type Chapter } from './model'
import { example, withExampleProfiles } from './sample'

type StoredCard = Omit<Card, 'turnaround'> & { hasTurnaround?: boolean }
type Index = Omit<Library, 'books'> & {
  revision: number
  books: (Omit<Book, 'chapters' | 'cards'> & { chapters: string[]; cards: StoredCard[] })[]
}
const imageKey = (id: string) => 'turnaround:' + id
type State = { library: Library; status: 'saving' | 'saved' | 'conflict' | 'error' }
let state: State
let saved: Library | undefined
let revision = 0
let writing = false
const db = openDB('moyu-writer-v1', 1, {
  upgrade(db) {
    db.createObjectStore('library')
  },
})
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
function emit(next: State) {
  state = next
  listeners.forEach((l) => l())
}
export const useLibrary = () => useSyncExternalStore(subscribe, () => state)

export async function start() {
  const local = await db
  const tx = local.transaction('library')
  const index: Index | undefined = await tx.store.get('index')
  if (index) {
    const books = await Promise.all(
      index.books.map(async (b) => {
        const chapters: Chapter[] = await Promise.all(b.chapters.map((id) => tx.store.get(id)))
        if (!chapters.every(Boolean)) throw Error('Missing chapter')
        const cards: Card[] = await Promise.all(
          b.cards.map(async ({ hasTurnaround, ...card }) => {
            if (!hasTurnaround) return card
            const turnaround = await tx.store.get(imageKey(card.id))
            if (!turnaround) throw Error('Missing turnaround')
            return { ...card, turnaround }
          }),
        )
        const book = { ...b, cards, chapters, relations: b.relations ?? [] }
        return b.relations === undefined ? withExampleProfiles(book) : book
      }),
    )
    saved = { books, active: index.active, settings: index.settings }
    revision = index.revision
    emit({ library: saved, status: 'saved' })
  } else {
    const book = example()
    emit({ library: { books: [book], active: book.id, settings: defaults }, status: 'saving' })
    void persist()
  }
  window.addEventListener('beforeunload', (event) => {
    if (state.status !== 'saved') {
      event.preventDefault()
      event.returnValue = true
    }
  })
}

// 元数据和修改过的章节在同一事务提交。跨窗口写入先比较上次读到的版本。
async function persist() {
  if (writing || state.status === 'conflict') return
  writing = true
  try {
    const local = await db
    while (saved !== state.library) {
      const next = state.library
      const previous = new Set(saved?.books.flatMap((b) => b.chapters))
      const dirty = next.books.flatMap((b) => b.chapters).filter((c) => !previous.has(c))
      const ids = new Set(next.books.flatMap((b) => b.chapters.map((c) => c.id)))
      // 三视图单独存放，编辑正文时不重复读写图片。
      const previousImages = new Map(
        saved?.books.flatMap((b) =>
          b.cards.filter((c) => c.turnaround).map((c) => [c.id, c.turnaround] as const),
        ),
      )
      const images = new Map<string, NonNullable<Card['turnaround']>>()
      const index: Index = {
        ...next,
        revision: revision + 1,
        books: next.books.map((b) => ({
          ...b,
          chapters: b.chapters.map((c) => c.id),
          cards: b.cards.map(({ turnaround, ...card }) => {
            if (!turnaround) return card
            images.set(card.id, turnaround)
            return { ...card, hasTurnaround: true }
          }),
        })),
      }
      const tx = local.transaction('library', 'readwrite')
      if (((await tx.store.get('index'))?.revision ?? 0) !== revision) {
        emit({ ...state, status: 'conflict' })
        return
      }
      const requests: Promise<unknown>[] = [
        tx.store.put(index, 'index'),
        ...dirty.map((c) => tx.store.put(c, c.id)),
      ]
      for (const c of previous) if (!ids.has(c.id)) requests.push(tx.store.delete(c.id))
      for (const [id, views] of images) {
        if (previousImages.get(id) !== views) requests.push(tx.store.put(views, imageKey(id)))
      }
      for (const id of previousImages.keys()) {
        if (!images.has(id)) requests.push(tx.store.delete(imageKey(id)))
      }
      await Promise.all([...requests, tx.done])
      saved = next
      revision++
    }
    emit({ ...state, status: 'saved' })
  } catch {
    emit({ ...state, status: 'error' })
  } finally {
    writing = false
  }
}

export function change(update: (library: Library) => Library) {
  emit({ library: update(state.library), status: state.status === 'conflict' ? 'conflict' : 'saving' })
  void persist()
}
export function editBook(update: (book: Book) => Book) {
  change((s) => ({ ...s, books: s.books.map((b) => (b.id === s.active ? update(b) : b)) }))
}
export function editChapter(id: string, update: (chapter: Chapter) => Chapter) {
  editBook((b) => ({ ...b, chapters: b.chapters.map((c) => (c.id === id ? update(c) : c)) }))
}
export function addBook(book: Book) {
  change((s) => ({ ...s, active: book.id, books: [book, ...s.books] }))
}
