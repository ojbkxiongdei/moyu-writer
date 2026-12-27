import { memo, useState, useEffect, useRef, type Ref } from 'react'
import {
  PanelRightClose,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  Search,
  FolderPlus,
  Plus,
  Folder,
  FileText,
  Ellipsis,
  NotebookPen,
  PenLine,
  Target,
  Settings2,
  Users,
  Network,
  Route,
  ContactRound,
  Trash2,
  LibraryBig,
  BookMarked,
  ScrollText,
  Lightbulb,
  X,
} from 'lucide-react'
import { chapterLabel, fmt, ordered, tabs, uid, type Book, type Chapter } from './model'
import { editBook, editChapter } from './library'
import { Avatar, IconButton, type Open, type Jump } from './ui'

type Props = { b: Book; c: Chapter; open: Open; close: () => void }
const ChapterRow = memo(function ChapterRow({
  item,
  current,
  open,
  jump,
}: {
  item: Chapter
  current: Ref<HTMLButtonElement>
  open: Open
  jump: Jump
}) {
  return (
    <div className={'treeRow chapter ' + (current ? 'selected' : '')}>
      <button
        ref={current}
        className="grow"
        aria-current={current ? 'page' : undefined}
        title={chapterLabel(item) + ' · ' + fmt(item.count) + ' 字'}
        onClick={() => jump(item.id)}
      >
        {current ? <PenLine /> : <FileText />}
        <span className="truncate">{chapterLabel(item)}</span>
      </button>
      <IconButton
        icon={Ellipsis}
        label={chapterLabel(item) + ' 操作'}
        onClick={() => open({ type: 'chapter', id: item.id })}
      />
    </div>
  )
})
export function Directory({
  b,
  c,
  chapters,
  open,
  jump,
  close,
}: Props & { chapters: Chapter[]; jump: Jump }) {
  const [hidden, hide] = useState<string[]>([])
  const active = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    hide((list) => list.filter((id) => id !== c.volume))
    const id = requestAnimationFrame(() => active.current?.scrollIntoView({ block: 'nearest' }))
    return () => cancelAnimationFrame(id)
  }, [c.id, c.volume])
  const pct = Math.min(100, Math.round((c.count * 100) / b.goal))
  return (
    <>
      <div className="mobileTop">
        <button onClick={() => open('shelf')}>
          <LibraryBig />
          我的书架
        </button>
        <IconButton label="关闭目录" icon={X} onClick={close} />
      </div>
      <button className="bookInfo" onClick={() => open('shelf')} aria-label="切换作品">
        <Cover b={b} />
        <div className="grow">
          <h2 className="truncate">{b.title}</h2>
          <div className="stats">
            共 {chapters.length} 章 <span>·</span> {fmt(chapters.reduce((sum, c) => sum + c.count, 0))}{' '}
            字
          </div>
        </div>
        <ChevronsUpDown />
      </button>
      <div className="dirHeader">
        <h3 className="grow">章节目录</h3>
        <IconButton label="全书搜索" icon={Search} onClick={() => open('search')} />
        <IconButton label="新建分卷" icon={FolderPlus} onClick={() => open('addVolume')} />
        <IconButton
          label="新建章节"
          icon={Plus}
          className="new"
          onClick={() => open({ type: 'addChapter', id: c.volume })}
        />
      </div>
      <div className="tree">
        {b.volumes.map((v) => {
          const collapsed = hidden.includes(v.id)
          const list = chapters.filter((x) => x.volume === v.id)
          return (
            <section key={v.id}>
              <div className="treeRow volume">
                <button
                  className="grow"
                  aria-expanded={!collapsed}
                  onClick={() =>
                    hide(collapsed ? hidden.filter((id) => id !== v.id) : [...hidden, v.id])
                  }
                >
                  {collapsed ? <ChevronRight /> : <ChevronDown />}
                  <Folder />
                  <span className="truncate">{v.title}</span>
                </button>
                <IconButton
                  icon={Ellipsis}
                  label={v.title + ' 操作'}
                  onClick={() => open({ type: 'volume', id: v.id })}
                />
              </div>
              {!collapsed &&
                list.map((item) => (
                  <ChapterRow
                    key={item.id}
                    item={item}
                    current={c.id === item.id ? active : null}
                    jump={jump}
                    open={open}
                  />
                ))}
              {!collapsed && !list.length && (
                <button className="emptyAdd" onClick={() => open({ type: 'addChapter', id: v.id })}>
                  <Plus />
                  添加章节
                </button>
              )}
            </section>
          )
        })}
        <button className="trash" onClick={() => open('trash')}>
          <Trash2 />
          回收站
        </button>
      </div>
      <button className="goal" onClick={() => open('goal')} aria-label="设置章节目标">
        <span className="row">
          <Target />
          <b>本章目标</b>
          <div className="grow" />
          <Settings2 />
        </span>
        <span className="row goalText">
          <strong>{fmt(c.count)}</strong> / {fmt(b.goal)} 字 <div className="grow" />
          <em>{pct}%</em>
        </span>
        <span className="bar">
          <span style={{ width: pct + '%' }} />
        </span>
      </button>
    </>
  )
}

export function Cover({ b }: { b: Book }) {
  return b.cover ? (
    <img className="cover" alt="" src="./art/night.webp" />
  ) : (
    <span aria-hidden className="cover custom">
      {b.title.slice(0, 5)}
    </span>
  )
}

const tabIcons = [Users, ScrollText, BookMarked, Lightbulb]
export function Reference({ b, c, close, open, jump }: Props & { jump: Jump }) {
  const [tab, setTab] = useState<(typeof tabs)[number]>('角色')
  return (
    <>
      <div className="referenceTitle">
        <NotebookPen />
        <h3 className="grow">创作助手</h3>
        <IconButton label="收起创作助手" icon={PanelRightClose} onClick={close} />
      </div>
      <div className="tabs">
        {tabs.map((name, i) => {
          const Icon = tabIcons[i]
          return (
            <button key={name} onClick={() => setTab(name)} aria-pressed={tab === name}>
              <Icon />
              {name}
            </button>
          )
        })}
      </div>
      <div className="refBody">
        {tab === '角色' && (
          <div className="peopleBar">
            <button onClick={() => open({ type: 'people', view: '人物档案' })}>
              <ContactRound />
              人物库
            </button>
            <button onClick={() => open({ type: 'people', view: '关系图谱' })}>
              <Network />
              关系图
            </button>
            <button onClick={() => open({ type: 'people', view: '关系链' })}>
              <Route />
              关系链
            </button>
          </div>
        )}
        {tab === '章纲' ? (
          <>
            <label>
              本章大纲
              <textarea
                placeholder="记下本章的情节、转折和伏笔…"
                value={c.outline}
                onChange={(e) => editChapter(c.id, (old) => ({ ...old, outline: e.target.value }))}
              />
            </label>
            <label>
              全书大纲
              <textarea
                placeholder="故事的起点和终点是什么？"
                value={b.outline}
                onChange={(e) => editBook((old) => ({ ...old, outline: e.target.value }))}
              />
            </label>
            <h3>章纲总览</h3>
            {ordered(b).map((item) => (
              <button key={item.id} onClick={() => jump(item.id)} className="card">
                <strong className={'truncate ' + (c.id === item.id ? 'accent' : '')}>
                  {chapterLabel(item)}
                </strong>
                <span className="note">{item.outline || '尚未填写'}</span>
              </button>
            ))}
          </>
        ) : (
          <>
            {b.cards
              .filter((card) => card.kind === tab)
              .map((card) => (
                <button
                  key={card.id}
                  className="card"
                  onClick={() =>
                    open(
                      card.kind === '角色'
                        ? { type: 'people', view: '人物档案', id: card.id }
                        : { type: 'card', card },
                    )
                  }
                >
                  <span className="cardHead">
                    {tab === '角色' && <Avatar card={card} />}
                    <b className="truncate">{card.name}</b>
                    {card.tag && (
                      <span
                        className={
                          'tag truncate tag' + (card.tag === '男主' ? 0 : card.tag === '女主' ? 1 : 2)
                        }
                      >
                        {card.tag}
                      </span>
                    )}
                    {tab === '角色' ? <ChevronRight /> : <PenLine />}
                  </span>
                  {card.note && <span className="note">{card.note}</span>}
                </button>
              ))}
            <button
              className="dashed"
              onClick={() =>
                open({ type: 'card', card: { id: uid(), kind: tab, name: '', tag: '', note: '' } })
              }
            >
              <Plus />
              添加{tab}
            </button>
          </>
        )}
      </div>
    </>
  )
}
