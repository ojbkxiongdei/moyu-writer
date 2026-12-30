import { useState, useRef, type ReactNode } from 'react'
import {
  Plus,
  Upload,
  ChevronRight,
  Ellipsis,
  ExternalLink,
  RotateCcw,
  Check,
  Save,
  ArrowDown,
  ArrowUp,
  Trash2,
} from 'lucide-react'
import { People } from './People'
import { ProfileForm } from './Forms'
import { Dialog, IconButton, type Open, type Pane, type Jump } from './ui'
import { Cover } from './Panels'
import { prefs } from './Writer'
import { addBook, change, editBook, editChapter, useLibrary } from './library'
import {
  asText,
  chapterLabel,
  checkpoint,
  fmt,
  fontNames,
  importBook,
  newBook,
  newChapter,
  ordered,
  size,
  uid,
  type Book,
  type Chapter,
  type Card,
  type Snapshot,
} from './model'

type Props = {
  b: Book
  c: Chapter
  pane: Pane
  open: Open
  jump: Jump
  notify: (msg: string) => void
  reset: () => void
}

function Confirm({ action, children }: { action: () => void; children: ReactNode }) {
  const [yes, set] = useState(false)
  return (
    <button type="button" className="danger" onClick={() => (yes ? action() : set(true))}>
      {yes ? '再次点击确认' : children}
    </button>
  )
}
function Actions({
  title = '确定',
  disabled = false,
  children,
}: {
  title?: string
  disabled?: boolean
  children?: ReactNode
}) {
  return (
    <div className="actions">
      {children}
      <div className="grow" />
      <button className="primary" disabled={disabled}>
        {title}
      </button>
    </div>
  )
}

function Shelf({ open, jump, notify }: Props) {
  const { library } = useLibrary()
  const file = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)
  return (
    <>
      <div className="row shelfActions">
        <button className="primary" onClick={() => open('addBook')}>
          <Plus />
          新建作品
        </button>
        <button className="outline" disabled={busy} onClick={() => file.current?.click()}>
          <Upload />
          {busy ? '导入中…' : '导入作品'}
        </button>
        <input
          hidden
          ref={file}
          type="file"
          accept=".txt,.json"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            e.target.value = ''
            setBusy(true)
            setError(false)
            try {
              const book = await importBook(f)
              addBook(book)
              jump(book.active)
              notify('已导入为独立作品')
            } catch {
              setError(true)
            } finally {
              setBusy(false)
            }
          }}
        />
      </div>
      {error && <p role="alert">无法导入。请检查文件是否为 UTF-8 的 TXT 稿件或完整的墨屿 JSON 备份。</p>}
      <div className="stack">
        {library.books.map((b) => (
          <div className="shelfItem" key={b.id}>
            <button
              className="grow"
              onClick={() => {
                change((s) => ({ ...s, active: b.id }))
                jump(b.active)
              }}
            >
              <Cover b={b} />
              <div className="grow">
                <h3 className="truncate">{b.title}</h3>
                <small>
                  {ordered(b).length} 章 · {fmt(ordered(b).reduce((sum, c) => sum + c.count, 0))} 字{' '}
                  {b.cover ? ' · 示例作品' : ''}
                </small>
              </div>
              {library.active === b.id && <Check className="accent" />}
            </button>
            <IconButton
              label={b.title + ' 作品设置'}
              icon={Ellipsis}
              onClick={() => open({ type: 'book', id: b.id })}
            />
          </div>
        ))}
      </div>
      <p className="muted">
        作品仅保存在当前浏览器。换设备或清理网站数据前，请导出 JSON 备份。导入 TXT 或备份会创建新作品。
      </p>
    </>
  )
}

function Preferences() {
  const {
    library: { settings: s },
  } = useLibrary()
  return (
    <div className="stack">
      <label className="row">
        正文字体
        <select value={s.font} onChange={(e) => prefs({ font: e.target.value as typeof s.font })}>
          {fontNames.map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <label className="row">
        字号 · {s.fontSize} px
        <input
          type="range"
          min={14}
          max={28}
          value={s.fontSize}
          onChange={(e) => prefs({ fontSize: +e.target.value })}
        />
      </label>
      <label className="row">
        行距 · {s.spacing} 倍
        <input
          type="range"
          step="0.1"
          min={1.4}
          max={2.6}
          value={s.spacing}
          onChange={(e) => prefs({ spacing: +e.target.value })}
        />
      </label>
      <label className="row">
        正文宽度 · {s.width} px
        <input
          type="range"
          step="20"
          min={520}
          max={1080}
          value={s.width}
          onChange={(e) => prefs({ width: +e.target.value })}
        />
      </label>
      <label className="row">
        首行缩进两字
        <input type="checkbox" checked={s.indent} onChange={() => prefs({ indent: !s.indent })} />
      </label>
      <label className="row">
        深色模式
        <input type="checkbox" checked={s.dark} onChange={() => prefs({ dark: !s.dark })} />
      </label>
      <p className="muted">
        排版偏好适用于本机所有作品。按 ⌘ / Ctrl + S 创建章节快照，按 ⌘ / Ctrl + K 搜索全书。
      </p>
    </div>
  )
}

function CardEditor({ card, b, close }: { card: Card; b: Book; close: () => void }) {
  const exists = b.cards.some((a) => a.id === card.id)
  const [item, setItem] = useState(card)
  function save(remove = false) {
    editBook((old) => ({
      ...old,
      cards: remove
        ? old.cards.filter((a) => a.id !== item.id)
        : exists
          ? old.cards.map((a) => (a.id === item.id ? item : a))
          : [...old.cards, item],
    }))
    close()
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <label>
        标题
        <input
          data-first
          type="text"
          required
          maxLength={100}
          value={item.name}
          onChange={(e) => setItem({ ...item, name: e.target.value })}
        />
      </label>
      <label>
        标签
        <input
          placeholder="可选"
          value={item.tag}
          maxLength={18}
          onChange={(e) => setItem({ ...item, tag: e.target.value })}
        />
      </label>
      <label>
        内容
        <textarea
          rows={6}
          value={item.note}
          onChange={(e) => setItem({ ...item, note: e.target.value })}
        />
      </label>
      <Actions title="保存" disabled={!item.name.trim()}>
        {exists && <Confirm action={() => save(true)}>删除{card.kind}</Confirm>}
      </Actions>
    </form>
  )
}

function History({ c, open, reset, notify }: Props) {
  const [current, select] = useState<Snapshot>()
  function manual() {
    editChapter(c.id, (old) => ({ ...old, history: checkpoint(old, true) }))
    notify('已保留当前版本')
  }
  function restore(s: Snapshot) {
    const text = asText(s.html)
    editChapter(c.id, (old) => ({
      ...old,
      history: checkpoint(old),
      html: s.html,
      title: s.title,
      text,
      count: size(text),
    }))
    reset()
    open(null)
    notify('已恢复章节，原稿已存入历史版本')
  }
  if (current)
    return (
      <>
        <button className="link" onClick={() => select(undefined)}>
          返回版本列表
        </button>
        <h3>{chapterLabel(current)}</h3>
        <div className="preview">{asText(current.html) || '（空白章节）'}</div>
        <div className="actions">
          <button className="primary" onClick={() => restore(current)}>
            <RotateCcw />
            恢复此版本
          </button>
        </div>
      </>
    )
  return (
    <>
      <p className="muted">
        保留最近 30 个不同的正文和标题快照。开始改稿和持续编辑每隔 5
        分钟时自动记录，恢复前会先保存当前稿件。
      </p>
      <button className="outline" onClick={manual}>
        <Save />
        保存当前版本
      </button>
      <div className="stack">
        {c.history.map((s, i) => (
          <button key={i} className="result" onClick={() => select(s)}>
            <div className="grow">
              <b>
                {new Date(s.at).toLocaleString('zh-CN')} · {s.manual ? '手动' : '自动'}
              </b>
              <small className="truncate">
                {chapterLabel(s)} · {fmt(size(asText(s.html)))} 字
              </small>
            </div>
            <ChevronRight />
          </button>
        ))}
      </div>
    </>
  )
}

function SearchBook({ b, jump }: Props) {
  const [query, search] = useState('')
  const term = query.trim().toLowerCase()
  const results = ordered(b).filter(
    (c) => c.title.toLowerCase().includes(term) || c.text.toLowerCase().includes(term),
  )
  return (
    <>
      <input
        type="search"
        data-first
        aria-label="搜索关键字"
        placeholder="搜索章节标题或正文…"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <p className="muted">{term ? '匹配到 ' + results.length + ' 个章节' : '全部章节'}</p>
      <div className="stack">
        {results.map((c) => {
          const pos = c.text.toLowerCase().indexOf(term)
          return (
            <button className="result" key={c.id} onClick={() => jump(c.id, term)}>
              <div className="grow">
                <b className="truncate">{chapterLabel(c)}</b>
                <small className="truncate">
                  {pos >= 0 && term ? (
                    <>
                      {pos > 10 ? '…' : ''}
                      {c.text.slice(Math.max(0, pos - 10), pos)}
                      <mark>{c.text.slice(pos, pos + term.length)}</mark>
                      {c.text.slice(pos + term.length, pos + term.length + 50)}
                    </>
                  ) : (
                    c.text.slice(0, 60) || '暂无正文'
                  )}
                </small>
              </div>
              <ChevronRight />
            </button>
          )
        })}
      </div>
    </>
  )
}

function Trash({ b, jump }: Props) {
  const deleted = b.chapters.filter((ch) => ch.deleted)
  return deleted.length ? (
    <div className="stack">
      {deleted.map((item) => (
        <div className="result" key={item.id}>
          <div className="grow">
            <b className="truncate">{chapterLabel(item)}</b>
            <small>{fmt(item.count)} 字</small>
          </div>
          <button
            className="link"
            onClick={() => {
              editChapter(item.id, (old) => ({ ...old, deleted: false }))
              jump(item.id)
            }}
          >
            恢复
          </button>
          <Confirm
            action={() =>
              editBook((old) => ({ ...old, chapters: old.chapters.filter((c) => c.id !== item.id) }))
            }
          >
            永久删除
          </Confirm>
        </div>
      ))}
    </div>
  ) : (
    <p className="muted">回收站为空。删除的章节可以在这里恢复。</p>
  )
}

function Manage(props: Props) {
  const { b, open, jump, pane, notify } = props
  const { library } = useLibrary()
  const close = () => open(null)
  const type = typeof pane === 'string' ? pane : pane.type
  const id = typeof pane === 'object' && 'id' in pane ? (pane.id ?? '') : ''
  const chapter = b.chapters.find((c) => c.id === id)
  const volume = b.volumes.find((v) => v.id === id)
  const book = library.books.find((b) => b.id === id)
  const [value, setValue] = useState(
    chapter?.title ?? volume?.title ?? book?.title ?? (type === 'goal' ? String(b.goal) : ''),
  )
  const [group, select] = useState(chapter?.volume ?? volume?.id ?? '')
  const [confirm, setConfirm] = useState('')
  const name = value.trim()
  const isChapter = type === 'addChapter' || type === 'chapter'
  const label = isChapter
    ? '章节名称'
    : type === 'book' || type === 'addBook'
      ? '作品名称'
      : type === 'goal'
        ? '每章目标字数'
        : '分卷名称'
  const save = () => {
    if (!name) return
    switch (type) {
      case 'addBook': {
        const book = newBook(name)
        addBook(book)
        jump(book.active)
        break
      }
      case 'book':
        change((s) => ({
          ...s,
          books: s.books.map((a) =>
            a.id === id ? { ...a, title: name, cover: a.cover && name === '长夜行舟' } : a,
          ),
        }))
        break
      case 'goal':
        editBook((old) => ({ ...old, goal: Number(name) }))
        break
      case 'addVolume': {
        const v = { title: name, id: uid() }
        editBook((old) => ({ ...old, volumes: [...old.volumes, v] }))
        open({ type: 'addChapter', id: v.id })
        return
      }
      case 'volume':
        editBook((old) => ({
          ...old,
          volumes: old.volumes.map((v) => (v.id === id ? { ...v, title: name } : v)),
        }))
        break
      case 'addChapter': {
        const newC = newChapter(group, name)
        editBook((old) => ({ ...old, chapters: [...old.chapters, newC] }))
        jump(newC.id)
        break
      }
      case 'chapter':
        editChapter(id, (old) => ({ ...old, history: checkpoint(old), title: name, volume: group }))
        break
    }
    close()
  }
  function removeChapter() {
    const next = ordered(b).find((c) => c.id !== id)!
    editChapter(id, (old) => ({ ...old, deleted: true }))
    if (id === b.active) jump(next.id)
    close()
    notify('章节已移入回收站')
  }
  const siblings = chapter ? ordered(b).filter((c) => c.volume === chapter.volume) : b.volumes
  const index = siblings.findIndex((v) => v.id === id)
  function move(direction: number) {
    const target = siblings[index + direction].id
    const swap = <T extends { id: string }>(items: T[]) => {
      const a = items.findIndex((i) => i.id === id),
        d = items.findIndex((i) => i.id === target)
      const list = [...items]
      ;[list[a], list[d]] = [list[d], list[a]]
      return list
    }
    editBook((old) =>
      chapter ? { ...old, chapters: swap(old.chapters) } : { ...old, volumes: swap(old.volumes) },
    )
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <label>
        {label}
        <input
          data-first
          type={type === 'goal' ? 'number' : 'text'}
          min={1}
          max={9999999}
          maxLength={150}
          required
          placeholder={type === 'addChapter' ? '例如  第三章  梦回江南' : ''}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
      </label>
      {isChapter && (
        <label>
          所在分卷
          <select value={group} onChange={(e) => select(e.target.value)}>
            {b.volumes.map((v) => (
              <option key={v.id} value={v.id}>
                {v.title}
              </option>
            ))}
          </select>
        </label>
      )}
      {type === 'goal' && (
        <p className="muted">应用于本书所有章节。按非空白字符统计，包含标点，不计标题。</p>
      )}
      {type === 'addBook' && (
        <p className="muted">将创建第一卷和空白的第一章。稿件保存在当前设备的浏览器中。</p>
      )}
      {(chapter || type === 'volume') && (
        <div className="row">
          <button type="button" className="outline" disabled={index <= 0} onClick={() => move(-1)}>
            <ArrowUp />
            上移
          </button>
          <button
            type="button"
            className="outline"
            disabled={index === siblings.length - 1}
            onClick={() => move(1)}
          >
            <ArrowDown />
            下移
          </button>
          {type === 'volume' && (
            <button type="button" className="link" onClick={() => open({ type: 'addChapter', id })}>
              在本卷新建章节
            </button>
          )}
        </div>
      )}
      {type === 'book' && library.books.length > 1 && (
        <details>
          <summary>删除作品</summary>
          <p className="muted">永久删除整部作品和历史版本。请输入「{book?.title}」确认。</p>
          <input
            value={confirm}
            aria-label="确认作品名称"
            onChange={(e) => setConfirm(e.target.value)}
          />
          <button
            type="button"
            className="danger"
            disabled={confirm !== book?.title}
            onClick={() => {
              change((s) => {
                const books = s.books.filter((a) => a.id !== id)
                return { ...s, books, active: s.active === id ? books[0].id : s.active }
              })
              open('shelf')
            }}
          >
            永久删除
          </button>
        </details>
      )}
      <Actions title={type.startsWith('add') ? '创建' : '保存'} disabled={!name}>
        {chapter &&
          (ordered(b).length > 1 ? (
            <button type="button" className="danger" onClick={removeChapter}>
              <Trash2 />
              移入回收站
            </button>
          ) : (
            <small>需保留一章</small>
          ))}
        {type === 'volume' && b.volumes.length > 1 && !b.chapters.some((c) => c.volume === id) && (
          <Confirm
            action={() => {
              editBook((old) => ({ ...old, volumes: old.volumes.filter((v) => v.id !== id) }))
              close()
            }}
          >
            删除空卷
          </Confirm>
        )}
      </Actions>
    </form>
  )
}

const relatedSites = [
  ['健身训练', 'https://ojbkxiongdei.github.io/core40/#home'],
  ['生活安全', 'https://ojbkxiongdei.github.io/safe-life/#top'],
  ['小说创作台（本站）', 'https://ojbkxiongdei.github.io/moyu-writer/'],
  ['AWS 与 SRE 实战教学与服务', 'https://ojbkxiongdei.github.io/cloudops-lab/'],
  ['安全漏洞', 'https://ojbkxiongdei.github.io/vulnscope/'],
]

const titles = {
  shelf: '我的书架',
  history: '历史版本',
  search: '全书搜索',
  trash: '回收站',
  settings: '写作设置',
  sites: '关联网站',
  goal: '章节目标',
  addBook: '新建作品',
  addChapter: '新建章节',
  addVolume: '新建分卷',
  chapter: '章节操作',
  volume: '分卷操作',
  book: '作品设置',
  card: '',
}
export function Dialogs(props: Props) {
  const { pane, open } = props
  const close = () => open(null)
  if (typeof pane === 'object' && pane.type === 'people')
    return <People b={props.b} jump={props.jump} close={close} id={pane.id} initial={pane.view} />
  const type = typeof pane === 'string' ? pane : pane.type
  const card = typeof pane === 'object' && pane.type === 'card' ? pane.card : null
  const title = card ? (card.name ? '编辑' : '添加') + card.kind : titles[type]
  return (
    <Dialog
      key={type}
      title={title}
      close={close}
      wide={type === 'history' || type === 'search' || card?.kind === '角色'}
    >
      {card?.kind === '角色' ? (
        <ProfileForm b={props.b} card={card} done={close} />
      ) : card ? (
        <CardEditor card={card} b={props.b} close={close} />
      ) : type === 'history' ? (
        <History {...props} />
      ) : type === 'search' ? (
        <SearchBook {...props} />
      ) : type === 'shelf' ? (
        <Shelf {...props} />
      ) : type === 'trash' ? (
        <Trash {...props} />
      ) : type === 'settings' ? (
        <Preferences />
      ) : type === 'sites' ? (
        <div className="siteList">
          {relatedSites.map(([label, url]) => (
            <a key={url} href={url} target="_blank" rel="noopener noreferrer">
              {label}
              <ExternalLink aria-hidden="true" />
            </a>
          ))}
        </div>
      ) : (
        <Manage {...props} />
      )}
    </Dialog>
  )
}
