import { useState, useRef, useEffect, useMemo } from 'react'
import {
  UsersRound,
  Network,
  Route,
  Plus,
  Search,
  X,
  PenLine,
  ArrowRight,
  ArrowLeft,
  ArrowLeftRight,
  ChevronRight,
  UserRoundPlus,
  BookOpen,
  Link2,
  UserRound,
  Filter,
} from 'lucide-react'
import { Avatar, Dialog, IconButton, type Jump } from './ui'
import { chapterLabel, uid, ordered, type Card, type Book, type Relation } from './model'
import { useLibrary } from './library'
import { mentions, related, displayNames, shortestChain, newPerson } from './relationships'
import { PersonSelect, ProfileForm, RelationForm } from './Forms'
import { Graph } from './Graph'
import { TurnaroundSection } from './Turnaround'

const views = [
  ['人物档案', UsersRound],
  ['关系图谱', Network],
  ['关系链', Route],
] as const
export type PeopleView = (typeof views)[number][0]

type Props = { b: Book; initial: PeopleView; id?: string; close: () => void; jump: Jump }
type Edit = { person: Card } | { edge: Relation }
export function People({ b, initial, id, close, jump }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const detail = useRef<HTMLDivElement>(null)
  const { status } = useLibrary()
  const people = useMemo(() => b.cards.filter((c) => c.kind === '角色'), [b.cards])
  const names = displayNames(people)
  const byId = new Map(people.map((c) => [c.id, c]))
  const [view, setView] = useState(initial)
  const [directOnly, setDirectOnly] = useState(false)
  const [selected, select] = useState(id ?? people[0]?.id)
  const person = byId.get(selected) ?? people[0]
  const [target, setTarget] = useState(
    people
      .slice()
      .reverse()
      .find((c) => c.id !== person?.id)?.id,
  )
  const end =
    people.find((c) => c.id === target && c.id !== person?.id) ?? people.find((c) => c.id !== person?.id)
  const [editor, edit] = useState<Edit>()
  const [search, query] = useState('')
  const [filter, tag] = useState('')
  const edges = b.relations
  const links = person ? related(edges, person.id) : []
  const neighbors = new Set([person?.id, ...links.flatMap((edge) => [edge.from, edge.to])])
  const graphPeople = directOnly ? people.filter((p) => neighbors.has(p.id)) : people
  const graphEdges = directOnly ? links : edges
  const path = view === '关系链' && person && end ? shortestChain(edges, person.id, end.id) : []
  const hits = useMemo(
    () => (person && view === '人物档案' ? mentions(person, ordered(b)) : []),
    [b, person, view],
  )
  const filters = Array.from(
    new Set(people.flatMap((c) => [c.tag, c.faction]).filter((s): s is string => !!s)),
  )
  function filtered(value: string, group: string) {
    const term = value.trim().toLowerCase()
    return people.filter(
      (c) =>
        (!group || c.tag === group || c.faction === group) &&
        [c.name, c.aliases, c.tag, c.identity, c.faction, c.note, c.traits, c.motive].some((s) =>
          s?.toLowerCase().includes(term),
        ),
    )
  }
  const roster = filtered(search, filter)
  useEffect(() => {
    const d = dialog.current!
    d.showModal()
    return () => d.close()
  }, [])
  useEffect(() => {
    detail.current?.scrollTo(0, 0)
  }, [person?.id, view])
  function profile(id: string) {
    select(id)
    query('')
    tag('')
    setView('人物档案')
  }
  function addLink() {
    const to =
      view === '关系链'
        ? end
        : (people.find((c) => c.id !== person.id && !links.some((e) => [e.from, e.to].includes(c.id))) ??
          end)
    if (to)
      edit({ edge: { id: uid(), from: person.id, to: to.id, label: '', note: '', directed: false } })
  }
  function changeList(value: string, group: string) {
    query(value)
    tag(group)
    const next = filtered(value, group)
    if (!next.some((c) => c.id === selected) && next.length) select(next[0].id)
  }
  const linkList = person && (
    <section className="personLinks">
      <div className="sectionHeading">
        <Link2 />
        <h3>人物关系</h3>
        <span>{links.length}</span>
        <div className="grow" />
        {people.length > 1 && (
          <button className="link" onClick={addLink}>
            <Plus />
            添加关系
          </button>
        )}
      </div>
      {!links.length && (
        <p className="muted">
          {people.length < 2 ? '再添加一位人物，就能建立关系。' : '还没有与此人物关联的关系。'}
        </p>
      )}
      {links.map((edge) => {
        const key = edge.to === person.id ? edge.from : edge.to
        const other = byId.get(key)!
        const Direction = edge.directed
          ? edge.from === person.id
            ? ArrowRight
            : ArrowLeft
          : ArrowLeftRight
        return (
          <div key={edge.id} className="linkRow">
            <button className="grow" onClick={() => (view === '关系图谱' ? select(key) : profile(key))}>
              <Avatar card={other} />
              <span className="grow">
                <span className="lineName">
                  <b className="truncate">{names.get(key)}</b>
                  <span className="relationBadge" title={edge.label}>
                    <Direction
                      aria-label={
                        edge.directed ? (edge.from === person.id ? '指向对方' : '指向当前人物') : '双向'
                      }
                    />
                    <span className="truncate">{edge.label}</span>
                  </span>
                </span>
                {edge.note && <small>{edge.note}</small>}
              </span>
            </button>
            <IconButton
              label={'编辑与' + names.get(key) + '的关系'}
              icon={PenLine}
              onClick={() => edit({ edge })}
            />
          </div>
        )
      })}
    </section>
  )
  const personButton = (id: string) => (
    <button className="pathPerson" onClick={() => profile(id)}>
      <Avatar card={byId.get(id)!} />
      <b className="truncate">{names.get(id)}</b>
      <small className="truncate">{byId.get(id)?.identity || byId.get(id)?.tag}</small>
      <ChevronRight />
    </button>
  )
  const create = () => edit({ person: newPerson() })
  return (
    <dialog
      aria-label="人物库"
      className="studio"
      ref={dialog}
      onCancel={(e) => {
        if (e.target === dialog.current) close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="studioBody">
        <div className="studioTop">
          <div className="row studioName">
            <UsersRound />
            <h2>人物库</h2>
            <i />
            <span className="truncate">{b.title}</span>
          </div>
          <nav aria-label="人物工具">
            {views.map(([name, Icon]) => (
              <button
                key={name}
                onClick={() => {
                  setView(name)
                  query('')
                  tag('')
                }}
                aria-pressed={name === view}
              >
                <Icon />
                {name}
              </button>
            ))}
          </nav>
          <div className="row studioActions">
            <button className="primary" onClick={create}>
              <UserRoundPlus />
              新增人物
            </button>
            <IconButton icon={X} label="关闭人物库" onClick={close} />
          </div>
        </div>
        {['error', 'conflict'].includes(status) && (
          <div className="alert" role="alert">
            保存失败，请关闭人物库并导出备份。
          </div>
        )}
        {!person ? (
          <div className="peopleEmpty">
            <UsersRound />
            <h2>先为故事添加人物</h2>
            <p>填写姓名即可建档，添加第二位人物后就能建立关系。</p>
            <button className="primary" onClick={create}>
              <Plus />
              创建首位人物
            </button>
          </div>
        ) : view === '人物档案' ? (
          <div className="peopleGrid">
            <div className="roster">
              <div className="searchPeople">
                <Search />
                <input
                  type="search"
                  aria-label="搜索人物"
                  value={search}
                  onChange={(e) => changeList(e.target.value, filter)}
                  placeholder="姓名、别名、身份…"
                />
              </div>
              <div className="rosterHead">
                <span>{roster.length} 位人物</span>
                <label className="row">
                  <Filter />
                  <select
                    aria-label="筛选标签或阵营"
                    value={filter}
                    onChange={(e) => changeList(search, e.target.value)}
                  >
                    <option value="">全部</option>
                    {filters.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="personRows">
                {roster.map((c) => (
                  <button key={c.id} aria-pressed={c.id === person.id} onClick={() => select(c.id)}>
                    <Avatar card={c} />
                    <span className="grow">
                      <b className="truncate">{names.get(c.id)}</b>
                      <small className="truncate">
                        {[c.tag, c.faction || c.identity].filter(Boolean).join(' · ') || '未分组'}
                      </small>
                    </span>
                    <ChevronRight />
                  </button>
                ))}
              </div>
            </div>
            {!roster.length ? (
              <div className="peopleEmpty">
                <Search />
                <p>没有匹配的人物</p>
                <button className="link" onClick={() => changeList('', '')}>
                  清除筛选
                </button>
              </div>
            ) : (
              <div className="sheet" ref={detail}>
                <div className="profileHero">
                  <Avatar card={person} />
                  <div className="grow">
                    <div className="lineName">
                      <h2>{names.get(person.id)}</h2>
                      {person.tag && <span className="tag tag2 truncate">{person.tag}</span>}
                    </div>
                    <p>
                      {[
                        person.age ? (/^\d+$/.test(person.age) ? person.age + ' 岁' : person.age) : '',
                        person.identity,
                        person.faction,
                      ]
                        .filter(Boolean)
                        .join('  ·  ')}
                    </p>
                    {person.aliases && <p>别名　{person.aliases}</p>}
                  </div>
                  <button className="outline" aria-label="编辑人物" onClick={() => edit({ person })}>
                    <PenLine />
                    <span>编辑</span>
                  </button>
                </div>
                <TurnaroundSection card={person} key={person.id} />
                <section className="biography">
                  <div className="sectionHeading">
                    <UserRound />
                    <h3>人物小传</h3>
                  </div>
                  <p>{person.note || '尚未填写小传'}</p>
                  {person.traits && (
                    <p>
                      <b>性格特征</b>
                      {person.traits}
                    </p>
                  )}
                  {person.motive && (
                    <p>
                      <b>动机与目标</b>
                      {person.motive}
                    </p>
                  )}
                </section>
                {linkList}
                <section className="appearances">
                  <div className="sectionHeading">
                    <BookOpen />
                    <h3>提及章节</h3>
                    <span>{hits.length}</span>
                  </div>
                  <small>按姓名和别名匹配正文，点击跳转到该章首次提及处。</small>
                  {hits.map(({ chapter, word, start }) => (
                    <button
                      className="appearance"
                      key={chapter.id}
                      onClick={() => jump(chapter.id, word)}
                    >
                      <span className="grow">
                        <b className="truncate">{chapterLabel(chapter)}</b>
                        <small className="truncate">
                          {start > 10 ? '…' : ''}
                          {chapter.text.slice(Math.max(0, start - 10), start)}
                          <mark>{word}</mark>
                          {chapter.text.slice(start + word.length, start + word.length + 40)}
                        </small>
                      </span>
                      <ChevronRight />
                    </button>
                  ))}
                </section>
              </div>
            )}
          </div>
        ) : view === '关系图谱' ? (
          <div className="graphView">
            <Graph
              key={directOnly ? person.id : 'all'}
              people={graphPeople}
              selected={person.id}
              edges={graphEdges}
              select={select}
              edit={(edge) => edit({ edge })}
            />
            <div className="graphInfo" ref={detail}>
              <div className="graphCounts">
                {graphPeople.length} 位人物 · {graphEdges.length} 条关系
                <label className="row">
                  <input
                    type="checkbox"
                    checked={directOnly}
                    onChange={(e) => setDirectOnly(e.target.checked)}
                  />
                  只看直接关系
                </label>
              </div>
              <div className="graphFocus">
                <Avatar card={person} />
                <PersonSelect people={people} id={person.id} label="查看人物关系" onChange={select} />
              </div>
              <button className="link" onClick={() => profile(person.id)}>
                查看人物档案
                <ChevronRight />
              </button>
              {linkList}
            </div>
          </div>
        ) : !end ? (
          <div className="peopleEmpty">
            <Route />
            <h3>关系链需要至少两位人物</h3>
            <button className="outline" onClick={create}>
              <Plus />
              添加人物
            </button>
          </div>
        ) : (
          <div className="chainScroll">
            <div className="chainPanel">
              <div className="row pair">
                <PersonSelect
                  label="起点人物"
                  people={people}
                  id={person.id}
                  onChange={(value) => {
                    if (value === end.id) setTarget(person.id)
                    select(value)
                  }}
                />
                <IconButton
                  icon={ArrowLeftRight}
                  label="交换起终点"
                  onClick={() => {
                    setTarget(person.id)
                    select(end.id)
                  }}
                />
                <PersonSelect
                  label="终点人物"
                  people={people}
                  exclude={person.id}
                  id={end.id}
                  onChange={setTarget}
                />
              </div>
              {path.length ? (
                <>
                  <div className="row chainIntro">
                    <h3>最短关系链 · {path.length} 段</h3>
                    <button className="link" onClick={addLink}>
                      <Plus />
                      添加关系
                    </button>
                  </div>
                  <small>沿双方的联系查找，箭头保留设定方向。点击关系可编辑。</small>
                  <div className="chainRoute">
                    {personButton(person.id)}
                    {path.map(({ edge, from, to }) => {
                      const Direction = edge.directed
                        ? edge.from === from
                          ? ArrowRight
                          : ArrowLeft
                        : ArrowLeftRight
                      return (
                        <div key={edge.id}>
                          <button className="pathEdge" onClick={() => edit({ edge })}>
                            <Direction
                              aria-label={
                                edge.directed ? (edge.from === from ? '向下' : '向上') : '双向'
                              }
                            />
                            <b>{edge.label}</b>
                            <span>{edge.note}</span>
                            <PenLine />
                          </button>
                          {personButton(to)}
                        </div>
                      )
                    })}
                  </div>
                </>
              ) : (
                <div className="peopleEmpty">
                  <Route />
                  <h3>两人之间暂无关系链</h3>
                  <button className="primary" onClick={addLink}>
                    <Plus />
                    添加关系
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
        {editor &&
          ('person' in editor ? (
            <Dialog
              title={editor.person.name ? '编辑人物' : '新增人物'}
              close={() => edit(undefined)}
              wide
            >
              <ProfileForm
                b={b}
                card={editor.person}
                done={(next) => {
                  edit(undefined)
                  query('')
                  tag('')
                  if (next) select(next)
                }}
              />
            </Dialog>
          ) : (
            <Dialog
              title={edges.some((l) => l.id === editor.edge.id) ? '编辑关系' : '添加关系'}
              close={() => edit(undefined)}
            >
              <RelationForm
                b={b}
                edge={editor.edge}
                people={people}
                done={(from) => {
                  edit(undefined)
                  if (from && view !== '关系链') select(from)
                }}
              />
            </Dialog>
          ))}
      </div>
    </dialog>
  )
}
