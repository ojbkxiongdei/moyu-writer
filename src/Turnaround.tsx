import { useRef, useState } from 'react'
import { ImagePlus, Images, Maximize2, PenLine, Plus, X } from 'lucide-react'
import { imageTypes, photo } from './images'
import { editBook } from './library'
import type { Card, Turnaround } from './model'
import { Dialog, IconButton } from './ui'

const angles = ['front', 'side', 'back'] as const
const labels = { sheet: '三视图整图', front: '正面', side: '侧面', back: '背面' }
type View = keyof Turnaround
type FieldsProps = {
  value?: Turnaround
  change: (next?: Turnaround) => void
  busy: boolean
  working: (busy: boolean) => void
}

export function TurnaroundFields({ value, change, busy, working }: FieldsProps) {
  const input = useRef<HTMLInputElement>(null)
  const target = useRef<View>('sheet')
  const [error, setError] = useState('')

  function update(view: View, url?: string) {
    const next = { ...value }
    if (url) next[view] = url
    else delete next[view]
    change(Object.keys(next).length ? next : undefined)
    setError('')
  }

  function slot(view: View) {
    const url = value?.[view]
    const label = labels[view]
    return (
      <div className="viewSlot" key={view}>
        <button
          type="button"
          aria-label={(url ? '更换' : '上传') + label}
          disabled={busy}
          onClick={() => {
            target.current = view
            input.current?.click()
          }}
        >
          {url ? <img src={url} alt={label} /> : <ImagePlus />}
          <span>
            {url ? '更换' : view === 'sheet' ? '上传' : ''}
            {label}
          </span>
        </button>
        {url && (
          <IconButton icon={X} label={'移除' + label} disabled={busy} onClick={() => update(view)} />
        )}
      </div>
    )
  }

  return (
    <div className="viewFields">
      <input
        hidden
        type="file"
        ref={input}
        aria-label="三视图图片"
        accept={imageTypes}
        disabled={busy}
        onChange={async (e) => {
          const file = e.target.files?.[0]
          if (!file) return
          e.target.value = ''
          setError('')
          working(true)
          try {
            update(target.current, await photo(file, 'turnaround'))
          } catch {
            setError('无法读取图片，请选择 10 MB 以内的 PNG、JPG 或 WebP 图片。')
          } finally {
            working(false)
          }
        }}
      />
      {slot('sheet')}
      <p>也可以按角度分别上传</p>
      <div className="viewAngles">{angles.map(slot)}</div>
      {error ? (
        <p role="alert">{error}</p>
      ) : (
        <p role="status">{busy ? '正在处理图片…' : '支持 PNG、JPG、WebP，每张不超过 10 MB。'}</p>
      )}
    </div>
  )
}

function ViewEditor({ card, close }: { card: Card; close: () => void }) {
  const [value, change] = useState(card.turnaround)
  const [busy, working] = useState(false)
  function save() {
    editBook((book) => ({
      ...book,
      cards: book.cards.map((c) => (c.id === card.id ? { ...c, turnaround: value } : c)),
    }))
    close()
  }
  return (
    <Dialog title="人物三视图" close={close} wide>
      <TurnaroundFields value={value} change={change} busy={busy} working={working} />
      <div className="actions">
        <div className="grow" />
        <button onClick={close}>取消</button>
        <button className="primary" disabled={busy || value === card.turnaround} onClick={save}>
          保存三视图
        </button>
      </div>
    </Dialog>
  )
}

export function TurnaroundSection({ card }: { card: Card }) {
  const [editing, edit] = useState(false)
  const [preview, show] = useState<View>()
  const [zoom, setZoom] = useState(false)
  const views = card.turnaround
  function tile(view: View) {
    const url = views?.[view]
    if (!url) return null
    return (
      <button
        key={view}
        className="viewTile"
        aria-label={'查看' + labels[view]}
        onClick={() => {
          setZoom(false)
          show(view)
        }}
      >
        <img src={url} alt={card.name + ' · ' + labels[view]} />
        <span>
          {labels[view]}
          <Maximize2 />
        </span>
      </button>
    )
  }
  return (
    <section className="turnaround">
      <div className="sectionHeading">
        <Images />
        <h3>人物三视图</h3>
        <div className="grow" />
        <button className="link" onClick={() => edit(true)}>
          {views ? <PenLine /> : <Plus />}
          {views ? '管理三视图' : '添加三视图'}
        </button>
      </div>
      {tile('sheet')}
      {angles.some((key) => views?.[key]) && <div className="viewAngles">{angles.map(tile)}</div>}
      {editing && <ViewEditor card={card} close={() => edit(false)} />}
      {preview && (
        <Dialog title={card.name + ' · ' + labels[preview]} close={() => show(undefined)}>
          <div className="viewZoom">
            <button
              aria-label={zoom ? '适应窗口' : '查看实际尺寸'}
              aria-pressed={zoom}
              onClick={() => setZoom(!zoom)}
            >
              <img src={views?.[preview]} alt={labels[preview]} />
            </button>
          </div>
          <p className="viewHint">{zoom ? '滚动查看细节，点击图片还原' : '点击图片查看实际尺寸'}</p>
        </Dialog>
      )}
    </section>
  )
}
