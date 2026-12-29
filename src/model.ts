import { z } from 'zod'
import DOMPurify from 'dompurify'

export const uid = () => crypto.randomUUID()
export const size = (text: string) => Array.from(text.replace(/\s/g, '')).length
export const fmt = (n: number) => n.toLocaleString('zh-CN')
export const chapterLabel = (c: { title: string }) => c.title.trim() || '未命名章节'
export const fontNames = ['宋体', '黑体', '楷体'] as const
export const categories = ['角色', '设定', '笔记'] as const
export const tabs = ['角色', '章纲', '设定', '笔记'] as const

const str = z.string()
const snapshot = z.object({ title: str, html: str, at: z.number(), manual: z.boolean() })
const chapterSchema = z.object({
  id: str,
  volume: str,
  title: str,
  html: str,
  text: str,
  count: z.number(),
  outline: str,
  history: z.array(snapshot).max(30),
  deleted: z.boolean(),
})
const viewImage = str
  .max(4_200_000)
  .regex(/^data:image\/(?:webp|png);base64,[A-Za-z0-9+/]+={0,2}$/)
  .optional()
const turnaround = z.object({
  sheet: viewImage,
  front: viewImage,
  side: viewImage,
  back: viewImage,
})
export type Turnaround = z.infer<typeof turnaround>
const cardSchema = z.object({
  id: str,
  kind: z.enum(categories),
  name: str,
  tag: str,
  note: str,
  avatar: z.number().int().min(0).max(3).optional(),
  portrait: str
    .max(180000)
    .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/)
    .optional(),
  turnaround: turnaround.optional(),
  aliases: str.optional(),
  age: str.optional(),
  identity: str.optional(),
  faction: str.optional(),
  traits: str.optional(),
  motive: str.optional(),
  position: z
    .object({ x: z.number().min(-100000).max(100000), y: z.number().min(-100000).max(100000) })
    .optional(),
})
const relationSchema = z.object({
  id: str,
  from: str,
  to: str,
  label: str.trim().min(1).max(30),
  directed: z.boolean(),
  note: str,
})
const bookSchema = z.object({
  id: str,
  title: str.trim().min(1),
  cover: z.boolean(),
  active: str,
  volumes: z.array(z.object({ id: str, title: str })).min(1),
  chapters: z.array(chapterSchema).min(1),
  cards: z.array(cardSchema),
  relations: z.array(relationSchema).default([]),
  goal: z.number().int().positive().max(9999999),
  outline: str,
})
export type Book = z.infer<typeof bookSchema>
export type Card = z.infer<typeof cardSchema>
export type Relation = z.infer<typeof relationSchema>
export type Chapter = z.infer<typeof chapterSchema>
export type Snapshot = z.infer<typeof snapshot>
export type Preferences = {
  font: (typeof fontNames)[number]
  fontSize: number
  spacing: number
  indent: boolean
  dark: boolean
  width: number
}
export type Library = { books: Book[]; active: string; settings: Preferences }
export const defaults: Preferences = {
  font: '宋体',
  fontSize: 18,
  spacing: 2,
  indent: true,
  dark: false,
  width: 760,
}

export function asHTML(text: string) {
  const p = document.createElement('p')
  return text
    .split(/\r?\n/)
    .map((line) => {
      p.textContent = line
      return p.outerHTML
    })
    .join('')
}

export function asText(html: string) {
  const node = document.createElement('div')
  node.innerHTML = html
  for (const br of node.querySelectorAll('br')) br.replaceWith('\n')
  for (const p of node.querySelectorAll('p,li')) p.append('\n')
  return (node.textContent ?? '').replace(/\n$/, '')
}

export function newChapter(volume: string, title: string, text = '', outline = ''): Chapter {
  return {
    id: uid(),
    volume,
    title,
    html: asHTML(text),
    text,
    count: size(text),
    outline,
    history: [],
    deleted: false,
  }
}

export function newBook(title: string): Book {
  const v = { id: uid(), title: '第一卷' }
  const chapter = newChapter(v.id, '第一章')
  return {
    id: uid(),
    title,
    volumes: [v],
    chapters: [chapter],
    active: chapter.id,
    cover: false,
    cards: [],
    relations: [],
    goal: 2000,
    outline: '',
  }
}

export function ordered(book: Book) {
  return book.volumes.flatMap((v) => book.chapters.filter((c) => c.volume === v.id && !c.deleted))
}

export function checkpoint(chapter: Chapter, manual = false) {
  const { html, title, history } = chapter
  const last = history[0]
  if (last && last.html === html && last.title === title) return history
  return [{ html, title, manual, at: Date.now() }, ...history].slice(0, 30)
}

export function updateDraft(chapter: Chapter, change: Partial<Chapter>, newSession: boolean) {
  const due = !chapter.history.length || Date.now() - chapter.history[0].at > 300_000
  const history =
    (due || newSession) && (chapter.title || chapter.text) ? checkpoint(chapter) : chapter.history
  return { ...chapter, history, ...change }
}

export function download(book: Book, mode: 'book' | 'chapter' | 'json') {
  const c = book.chapters.find((c) => c.id === book.active)!
  const section = (c: Chapter) => chapterLabel(c) + '\n\n' + c.text
  const full = () =>
    [
      book.title,
      ...book.volumes.map((v) =>
        [v.title, ...book.chapters.filter((c) => c.volume === v.id && !c.deleted).map(section)].join(
          '\n\n',
        ),
      ),
    ].join('\n\n')
  const json = mode === 'json'
  const data = json
    ? JSON.stringify({ moyu: 1, book })
    : '\uFEFF' + (mode === 'book' ? full() : section(c))
  const url = URL.createObjectURL(
    new Blob([data], { type: json ? 'application/json' : 'text/plain;charset=utf-8' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download =
    (mode === 'chapter' ? chapterLabel(c) : book.title).replace(/[\\/:?*"<>|]/g, '_') +
    (json ? '.moyu.json' : '.txt')
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

function clean(html: string) {
  const fragment = DOMPurify.sanitize(html, {
    RETURN_DOM_FRAGMENT: true,
    ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'u', 's', 'ol', 'ul', 'li', 'blockquote', 'b', 'i'],
    ALLOWED_ATTR: ['style'],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  })
  if (!fragment) throw Error('无法读取正文')
  for (const el of fragment.querySelectorAll<HTMLElement>('[style]')) {
    const align = el.style.textAlign
    el.removeAttribute('style')
    if (['left', 'center', 'right', 'justify'].includes(align)) el.style.textAlign = align
  }
  const div = document.createElement('div')
  div.append(fragment)
  return div.innerHTML
}

function fromBackup(text: string) {
  const { book } = z.object({ moyu: z.literal(1), book: bookSchema }).parse(JSON.parse(text))
  const volumes = new Map(book.volumes.map((v) => [v.id, uid()]))
  if (volumes.size !== book.volumes.length) throw Error()
  book.volumes.forEach((v) => (v.id = volumes.get(v.id)!))
  const active = book.chapters.find((c) => c.id === book.active && !c.deleted)
  if (!active) throw Error()
  for (const c of book.chapters) {
    if (!volumes.has(c.volume)) throw Error()
    c.id = uid()
    c.volume = volumes.get(c.volume)!
    c.html = clean(c.html)
    c.text = asText(c.html)
    c.count = size(c.text)
    c.history.forEach((h) => (h.html = clean(h.html)))
  }
  const people = new Map<string, string>()
  for (const card of book.cards) {
    const id = uid()
    if (card.kind === '角色') {
      if (people.has(card.id)) throw Error('重复的人物编号')
      people.set(card.id, id)
    }
    card.id = id
  }
  for (const edge of book.relations) {
    const from = people.get(edge.from)
    const to = people.get(edge.to)
    if (!from || !to || from === to) throw Error('无效的人物关系')
    Object.assign(edge, { id: uid(), from, to })
  }
  return { ...book, id: uid(), active: active.id }
}

export async function importBook(file: File) {
  const text = (await file.text()).replace(/^\uFEFF/, '')
  if (/\.json$/i.test(file.name)) return fromBackup(text)
  if (!/\.txt$/i.test(file.name) || !text.trim() || text.includes('\0')) throw Error()
  const b = newBook(file.name.slice(0, -4).trim() || '导入作品')
  const headings = /^第[零一二三四五六七八九十百千万两〇0-9０-９]+([卷章节回]).{0,80}$/u
  b.chapters = []
  let v = b.volumes[0],
    title = '',
    body: string[] = []
  let started = false
  function commit() {
    if (title || body.join('').trim())
      b.chapters.push(newChapter(v.id, title || '序章', body.join('\n').replace(/^\n+|\n+$/g, '')))
    body = []
    title = ''
  }
  for (const line of text.split(/\r?\n/)) {
    const match = line.trim().match(headings)
    if (!match) {
      body.push(line)
      continue
    }
    if (!started && body.join('\n').trim() === b.title) body = []
    commit()
    if (match[1] === '卷') {
      if (started || b.chapters.length) {
        v = { id: uid(), title: line.trim() }
        b.volumes.push(v)
      } else v.title = line.trim()
    } else title = line.trim()
    started = true
  }
  commit()
  if (!b.chapters.length) b.chapters = [newChapter(v.id, '第一章', text)]
  b.active = b.chapters[0].id
  return b
}
