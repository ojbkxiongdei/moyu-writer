import { useState, useRef } from 'react'
import { ArrowRight, ArrowLeftRight, ImagePlus, Trash2 } from 'lucide-react'
import { type Book, type Card, type Relation } from './model'
import { editBook } from './library'
import { Avatar } from './ui'
import { related, displayNames } from './relationships'

function Remove({ label, warning, remove }: { label: string; warning: string; remove: () => void }) {
  const [armed, set] = useState(false)
  return armed ? (
    <div className="removeWarning">
      <span>{warning}</span>
      <div className="row">
        <button type="button" onClick={() => set(false)}>
          取消
        </button>
        <button type="button" className="danger" onClick={remove}>
          确认删除
        </button>
      </div>
    </div>
  ) : (
    <button type="button" className="danger" onClick={() => set(true)}>
      <Trash2 />
      {label}
    </button>
  )
}

async function photo(file: File) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024)
    throw Error()
  const image = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 192
  const side = Math.min(image.width, image.height)
  canvas
    .getContext('2d')!
    .drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 192, 192)
  image.close()
  return canvas.toDataURL('image/jpeg', 0.84)
}

export function ProfileForm({ card, b, done }: { card: Card; b: Book; done: (id?: string) => void }) {
  const [person, set] = useState(card)
  const [busy, working] = useState(false)
  const [failed, fail] = useState(false)
  const upload = useRef<HTMLInputElement>(null)
  const existing = b.cards.some((c) => c.id === card.id)
  const count = related(b.relations, card.id).length

  function save() {
    const next = {
      ...person,
      name: person.name.trim(),
      tag: person.tag.trim(),
      faction: person.faction?.trim(),
    }
    if (!next.name || busy) return
    editBook((old) => ({
      ...old,
      cards: existing ? old.cards.map((a) => (a.id === card.id ? next : a)) : [...old.cards, next],
    }))
    done(card.id)
  }
  function remove() {
    editBook((old) => ({
      ...old,
      cards: old.cards.filter((a) => a.id !== card.id),
      relations: old.relations.filter((l) => l.from !== card.id && l.to !== card.id),
    }))
    done()
  }
  return (
    <form
      className="profileForm"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <div className="portraits">
        {[undefined, 0, 1, 2, 3].map((avatar, i) => (
          <button
            key={i}
            type="button"
            aria-label={i ? '头像 ' + i : '使用首字'}
            aria-pressed={!person.portrait && person.avatar === avatar}
            onClick={() => set({ ...person, avatar, portrait: undefined })}
            disabled={busy}
          >
            <Avatar card={{ ...person, name: person.name || '名', avatar, portrait: undefined }} />
          </button>
        ))}
        <button
          type="button"
          className="uploadFace"
          aria-label="上传头像"
          title="上传头像"
          aria-pressed={!!person.portrait}
          onClick={() => upload.current?.click()}
          disabled={busy}
        >
          {person.portrait ? <Avatar card={person} /> : <ImagePlus />}
        </button>
        <input
          hidden
          ref={upload}
          type="file"
          aria-label="头像图片"
          accept="image/png,image/jpeg,image/webp"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            if (!file) return
            e.target.value = ''
            working(true)
            fail(false)
            try {
              const portrait = await photo(file)
              set((old) => ({ ...old, portrait, avatar: undefined }))
            } catch {
              fail(true)
            } finally {
              working(false)
            }
          }}
        />
      </div>
      {failed && <p role="alert">请使用 10 MB 以内的 PNG、JPG 或 WebP 图片。</p>}
      <div className="personFields">
        {(
          [
            ['name', '姓名', '必填', 100],
            ['tag', '标签', '如 主角、配角', 18],
            ['aliases', '别名', '多个称呼用顿号分隔', 180],
            ['age', '年龄', '如 22 岁', 20],
            ['identity', '身份', '职业、称号或身份', 80],
            ['faction', '所属阵营', '家族、门派或组织', 60],
            ['traits', '性格特征', '性格、习惯与弱点', 160],
            ['motive', '动机与目标', '最想得到什么？', 180],
          ] as const
        ).map(([key, label, placeholder, limit]) => (
          <label key={key}>
            {label}
            <input
              type="text"
              data-first={key === 'name' ? '' : undefined}
              placeholder={placeholder}
              required={key === 'name'}
              maxLength={limit}
              value={person[key] ?? ''}
              onChange={(e) => set({ ...person, [key]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <label>
        人物小传
        <textarea
          rows={4}
          value={person.note}
          onChange={(e) => set({ ...person, note: e.target.value })}
          placeholder="记录外貌、经历、秘密和成长轨迹…"
        />
      </label>
      <div className="actions">
        {existing && (
          <Remove
            label="删除角色"
            warning={
              count ? '同时删除相关的 ' + count + ' 条关系，正文保留。' : '删除此角色，正文保留。'
            }
            remove={remove}
          />
        )}
        <div className="grow" />
        <button className="primary" disabled={!person.name.trim() || busy}>
          保存
        </button>
      </div>
    </form>
  )
}

export function PersonSelect({
  people,
  id,
  onChange,
  label,
  exclude,
}: {
  people: Card[]
  id: string
  onChange: (v: string) => void
  label: string
  exclude?: string
}) {
  const names = displayNames(people)
  return (
    <select value={id} aria-label={label} onChange={(e) => onChange(e.target.value)} required>
      {people
        .filter((c) => c.id !== exclude)
        .map((c) => (
          <option key={c.id} value={c.id}>
            {names.get(c.id)}
          </option>
        ))}
    </select>
  )
}

export function RelationForm({
  people,
  b,
  edge,
  done,
}: {
  people: Card[]
  b: Book
  edge: Relation
  done: (from?: string) => void
}) {
  const [item, set] = useState(edge)
  const existing = b.relations.some((l) => l.id === edge.id)
  const same = b.relations.some(
    (l) =>
      l.id !== edge.id &&
      l.label === item.label.trim() &&
      l.directed === item.directed &&
      ((l.from === item.from && l.to === item.to) ||
        (!l.directed && l.from === item.to && l.to === item.from)),
  )
  const invalid = !item.label.trim() || item.from === item.to || same
  function save() {
    if (invalid) return
    const next = { ...item, label: item.label.trim() }
    editBook((old) => ({
      ...old,
      relations: existing
        ? old.relations.map((l) => (l.id === edge.id ? next : l))
        : [...old.relations, next],
    }))
    done(next.from)
  }
  function remove() {
    editBook((old) => ({ ...old, relations: old.relations.filter((l) => l.id !== edge.id) }))
    done()
  }
  return (
    <form
      className="edgeForm"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <div className="row pair">
        <PersonSelect
          label="起点人物"
          people={people}
          id={item.from}
          onChange={(from) => set({ ...item, from, to: from === item.to ? item.from : item.to })}
        />
        <button
          type="button"
          aria-label="交换人物"
          title="交换人物"
          onClick={() => set({ ...item, from: item.to, to: item.from })}
        >
          {item.directed ? <ArrowRight /> : <ArrowLeftRight />}
        </button>
        <PersonSelect
          label="终点人物"
          people={people}
          id={item.to}
          exclude={item.from}
          onChange={(to) => set({ ...item, to })}
        />
      </div>
      <div className="edgeDirection">
        <button
          type="button"
          aria-pressed={!item.directed}
          onClick={() => set({ ...item, directed: false })}
        >
          <ArrowLeftRight />
          双向关系
        </button>
        <button
          type="button"
          aria-pressed={item.directed}
          onClick={() => set({ ...item, directed: true })}
        >
          <ArrowRight />
          单向关系
        </button>
      </div>
      <label>
        关系名称
        <input
          data-first
          type="text"
          placeholder="如 师徒、盟友、暗恋"
          required
          maxLength={30}
          value={item.label}
          onChange={(e) => set({ ...item, label: e.target.value })}
        />
      </label>
      <div className="presets">
        {['亲人', '挚友', '恋人', '师徒', '盟友', '宿敌', '暗恋', '追随'].map((s) => (
          <button
            type="button"
            key={s}
            onClick={() => set({ ...item, label: s, directed: ['暗恋', '追随'].includes(s) })}
          >
            {s}
          </button>
        ))}
      </div>
      <label>
        关系备注
        <textarea
          rows={4}
          placeholder="初识、转折、隐情或当前关系…"
          value={item.note}
          onChange={(e) => set({ ...item, note: e.target.value })}
        />
      </label>
      {same && <p role="alert">这两个人物已有相同关系。</p>}
      <div className="actions">
        {existing && (
          <Remove label="删除关系" warning="仅移除这条关系，保留双方人物。" remove={remove} />
        )}
        <div className="grow" />
        <button className="primary" disabled={invalid}>
          保存关系
        </button>
      </div>
    </form>
  )
}
