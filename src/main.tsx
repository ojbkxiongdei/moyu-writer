import { createRoot } from 'react-dom/client'
import { useState, useRef, useEffect, useCallback } from 'react'
import {
  LibraryBig,
  LayoutGrid,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Moon,
  Sun,
  CircleCheck,
  Scan,
  Minimize,
  Download,
  ChevronDown,
  FileText,
  BookOpen,
  Archive,
  Menu as Burger,
  NotebookPen,
  Search,
  LoaderCircle,
} from 'lucide-react'
import { ordered, checkpoint, download, type Book } from './model'
import { start, useLibrary, editBook, editChapter, change } from './library'
import { IconButton, Menu, type Jump, type Pane } from './ui'
import { Directory, Reference } from './Panels'
import { Writer, prefs } from './Writer'
import { Dialogs } from './Dialogs'
import './styles.css'
import './people.css'

function Exports({ b }: { b: Book }) {
  return (
    <Menu
      name="导出"
      className="primary export"
      align="right"
      trigger={
        <>
          <Download />
          <span>导出</span>
          <ChevronDown />
        </>
      }
    >
      <button onClick={() => download(b, 'chapter')}>
        <FileText />
        本章 TXT
      </button>
      <button onClick={() => download(b, 'book')}>
        <BookOpen />
        全书 TXT
      </button>
      <button onClick={() => download(b, 'json')}>
        <Archive />
        整书备份 JSON
      </button>
    </Menu>
  )
}

function App() {
  const { library, status } = useLibrary()
  const { settings: s } = library
  const b = library.books.find((b) => b.id === library.active)!
  const chapters = ordered(b)
  const c = chapters.find((c) => c.id === b.active)!
  const v = b.volumes.find((v) => v.id === c.volume)!
  const [pane, open] = useState<Pane | null>(null)
  const [left, setLeft] = useState(true)
  const [right, setRight] = useState(true)
  const [focus, setFocus] = useState(false)
  const [drawer, slide] = useState<'left' | 'right' | null>(null)
  const [toast, message] = useState('')
  const [keyword, setKeyword] = useState<{ value: string }>()
  const [version, setVersion] = useState(0)
  const timer = useRef<number>(undefined)
  function notify(msg: string) {
    clearTimeout(timer.current)
    message(msg)
    timer.current = window.setTimeout(() => message(''), 2600)
  }
  const jump = useCallback<Jump>((id, word = '') => {
    editBook((old) => ({ ...old, active: id }))
    setKeyword(word ? { value: word } : undefined)
    slide(null)
    open(null)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = s.dark ? 'dark' : 'light'
    document.title = b.title + ' · 墨屿'
  }, [b.title, s.dark])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.isComposing || pane) return
      if (e.key === 'Escape') {
        if (drawer) slide(null)
        else if (focus) setFocus(false)
      }
      if (!e.metaKey && !e.ctrlKey) return
      if (e.key.toLowerCase() === 'k') {
        e.preventDefault()
        open('search')
      }
      if (e.key.toLowerCase() === 's') {
        e.preventDefault()
        editChapter(c.id, (old) => ({ ...old, history: checkpoint(old, true) }))
        notify('已保留当前版本')
      }
    }
    const resize = () => slide(null)
    document.addEventListener('keydown', key)
    window.addEventListener('orientationchange', resize)
    return () => {
      document.removeEventListener('keydown', key)
      window.removeEventListener('orientationchange', resize)
    }
  }, [pane, drawer, focus, c.id])
  const directory = left && !focus,
    reference = right && !focus
  const failed = status === 'conflict' || status === 'error'
  return (
    <div
      className={
        'app ' +
        (directory ? 'directoryOn ' : '') +
        (reference ? 'refOn ' : '') +
        (focus ? 'focus ' : '') +
        (drawer ? 'drawer-' + drawer : '')
      }
    >
      <header inert={!!drawer}>
        <div className="brand">
          <button className="logo" onClick={() => open('shelf')}>
            <img src="./quill.svg" alt="" />
            墨屿
          </button>
          {!focus && (
            <IconButton
              label={directory ? '收起目录' : '展开目录'}
              icon={directory ? PanelLeftClose : PanelLeftOpen}
              onClick={() => setLeft(!left)}
            />
          )}
        </div>
        <IconButton
          className="mobileOnly"
          icon={Burger}
          label="打开目录"
          onClick={() => slide('left')}
        />
        <div className="crumbs">
          <button onClick={() => open('shelf')}>
            <LibraryBig />
            我的书架
          </button>
          <ChevronRight />
          <button onClick={() => open('shelf')} className="truncate">
            {b.title}
          </button>
          <ChevronRight />
          <span className="truncate">{v.title}</span>
        </div>
        <button className="mobileOnly mobileBook truncate" onClick={() => open('shelf')}>
          {b.title}
        </button>
        <div className="grow" />
        {!failed && (
          <span className="saved" title="稿件自动保存在本机浏览器，换设备请先导出备份">
            {status === 'saved' ? <CircleCheck /> : <LoaderCircle />}
            {status === 'saved' ? '已保存至本地' : '正在保存…'}
          </span>
        )}
        <i />
        <button
          className="sitesButton"
          title="关联网站"
          aria-label="关联网站"
          aria-haspopup="dialog"
          onClick={() => open('sites')}
        >
          <LayoutGrid />
          <span>关联网站</span>
        </button>
        <IconButton
          icon={Search}
          className="mobileOnly"
          label="搜索全书"
          onClick={() => open('search')}
        />
        <IconButton
          icon={s.dark ? Sun : Moon}
          className="theme"
          label={s.dark ? '浅色模式' : '深色模式'}
          onClick={() => prefs({ dark: !s.dark })}
        />
        <IconButton icon={Settings} label="写作设置" onClick={() => open('settings')} />
        <button
          className="focusBtn"
          onClick={() => setFocus(!focus)}
          title={focus ? '退出专注 (Esc)' : '专注写作'}
          aria-label={focus ? '退出专注' : '专注写作'}
        >
          {focus ? <Minimize /> : <Scan />}
          <span>{focus ? '退出专注' : '专注'}</span>
        </button>
        <IconButton
          icon={NotebookPen}
          className="tabletOnly"
          label="打开创作助手"
          onClick={() => slide('right')}
        />
        <Exports b={b} />
      </header>
      {drawer && <button className="scrim" aria-label="关闭侧栏" onClick={() => slide(null)} />}
      <aside className="directory" aria-label="章节目录" inert={drawer === 'right'}>
        <Directory
          key={b.id}
          b={b}
          c={c}
          chapters={chapters}
          open={open}
          jump={jump}
          close={() => slide(null)}
        />
      </aside>
      <main inert={!!drawer}>
        {failed && (
          <div role="alert" className="alert">
            {status === 'conflict'
              ? '其他窗口已更改书架，当前改动未保存。请导出备份后刷新。'
              : '无法写入本地，请先导出备份。'}
            <button onClick={() => download(b, 'json')}>备份</button>
            {status === 'error' && <button onClick={() => change((s) => s)}>重试</button>}
          </div>
        )}
        <Writer
          key={c.id + version}
          chapter={c}
          chapters={chapters}
          settings={s}
          open={open}
          jump={jump}
          keyword={keyword}
          showRight={!right && !focus ? () => setRight(true) : undefined}
        />
      </main>
      <aside className="reference" aria-label="创作助手" inert={drawer === 'left'}>
        <Reference
          b={b}
          c={c}
          jump={jump}
          open={open}
          close={() => (drawer ? slide(null) : setRight(false))}
        />
      </aside>
      {pane && (
        <Dialogs
          b={b}
          c={c}
          open={open}
          jump={jump}
          pane={pane}
          notify={notify}
          reset={() => setVersion((old) => old + 1)}
        />
      )}
      {toast && (
        <div role="status" className="toast">
          <CircleCheck />
          {toast}
        </div>
      )}
    </div>
  )
}

const root = createRoot(document.getElementById('root')!)
start()
  .then(() => root.render(<App />))
  .catch(() =>
    root.render(
      <div className="fatal">
        <h2>无法打开本地书架</h2>
        <p>请允许浏览器使用网站存储后重试。为保护已有稿件，没有重置书架。</p>
        <button className="primary" onClick={() => location.reload()}>
          重新加载
        </button>
      </div>,
    ),
  )
