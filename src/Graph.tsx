import { useState, useRef, useMemo, useLayoutEffect } from 'react'
import { Minus, Plus, Scan, RotateCcw } from 'lucide-react'
import { Avatar, IconButton } from './ui'
import { displayNames } from './relationships'
import { editBook } from './library'
import type { Card, Relation } from './model'

type Point = { x: number; y: number }
type Props = {
  people: Card[]
  edges: Relation[]
  selected: string
  select: (id: string) => void
  edit: (edge: Relation) => void
}
const origin = { x: 0, y: 0 }

// 多个同端点的关系共用一条线，详细关系在选中人物的列表中分开管理。
function pairs(edges: Relation[]) {
  const groups = new Map<string, Relation[]>()
  for (const edge of edges) {
    const key = [edge.from, edge.to].sort().join(':')
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(edge)
  }
  return Array.from(groups.values())
}

function arrange(people: Card[], groups: Relation[][]) {
  const pos = new Map<string, Point>()
  const degrees = new Map<string, number>()
  for (const [e] of groups) {
    for (const id of [e.from, e.to]) degrees.set(id, (degrees.get(id) ?? 0) + 1)
  }
  const sorted = [...people].sort((a, b) => (degrees.get(b.id) ?? 0) - (degrees.get(a.id) ?? 0))
  if (sorted.length === 2) {
    pos.set(sorted[0].id, { x: -145, y: 0 })
    pos.set(sorted[1].id, { x: 145, y: 0 })
    return pos
  }
  pos.set(sorted[0].id, origin)
  for (let i = 1, ring = 1; i < sorted.length; ring++) {
    const n = Math.min(8 * ring, sorted.length - i)
    const radius = ring * (n < 6 ? 192 : 222)
    for (let j = 0; j < n; j++, i++) {
      const angle = (Math.PI * 2 * j) / n + (n === 3 ? -Math.PI / 3 : -Math.PI / 2 + Math.PI / n)
      pos.set(sorted[i].id, { x: radius * 1.23 * Math.cos(angle), y: radius * Math.sin(angle) })
    }
  }
  return pos
}

export function Graph({ people, edges, selected, select, edit }: Props) {
  const area = useRef<HTMLDivElement>(null)
  const [dimensions, resize] = useState({ w: 620, h: 500 })
  const [pan, setPan] = useState(origin)
  const [zoom, setZoom] = useState(1)
  const [moves, move] = useState<Map<string, Point>>(() => new Map())
  const drag = useRef<{ id?: string; start: Point; point: Point; pointer: number } | undefined>(
    undefined,
  )
  const moved = useRef(false)
  const groups = useMemo(() => pairs(edges), [edges])
  const base = useMemo(() => {
    const layout = arrange(people, groups)
    if (!people.some((c) => c.position)) return layout
    const placed = people.flatMap((c) => (c.position ? [c.position] : []))
    for (const person of people) {
      if (person.position) {
        layout.set(person.id, person.position)
        continue
      }
      const spot = { ...layout.get(person.id)! }
      while (placed.some((p) => Math.hypot(p.x - spot.x, p.y - spot.y) < 130)) spot.x += 160
      layout.set(person.id, spot)
      placed.push(spot)
    }
    return layout
  }, [people, groups])
  const names = displayNames(people)
  const at = (id: string) => moves.get(id) ?? base.get(id)!
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([e]) =>
      resize({ w: e.contentRect.width, h: e.contentRect.height }),
    )
    observer.observe(area.current!)
    return () => observer.disconnect()
  }, [])
  const points = Array.from(base.values())
  const minX = Math.min(...points.map((p) => p.x)),
    maxX = Math.max(...points.map((p) => p.x))
  const minY = Math.min(...points.map((p) => p.y)),
    maxY = Math.max(...points.map((p) => p.y))
  const fit = Math.min(
    1.25,
    dimensions.w / (maxX - minX + 164),
    (dimensions.h - 44) / (maxY - minY + 165),
  )
  const scale = Math.max(0.24, fit) * zoom
  const x = dimensions.w / 2 - ((maxX + minX) * scale) / 2 + pan.x
  const y = dimensions.h / 2 - 18 - ((maxY + minY) * scale) / 2 + pan.y
  function reset() {
    move(new Map())
    setZoom(1)
    setPan(origin)
    if (people.some((c) => c.position))
      editBook((old) => ({
        ...old,
        cards: old.cards.map((c) => (c.position ? { ...c, position: undefined } : c)),
      }))
  }
  function drop() {
    if (drag.current?.id && moved.current) {
      editBook((old) => ({
        ...old,
        cards: old.cards.map((c) => (c.kind === '角色' ? { ...c, position: at(c.id) } : c)),
      }))
      move(new Map())
    }
    drag.current = undefined
  }
  return (
    <div
      ref={area}
      className="network"
      role="group"
      aria-label="人物关系图"
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return
        moved.current = false
        const target = e.target as HTMLElement
        const hit = target.closest<HTMLElement>('[data-vertex]')
        if (!hit && target.closest('button')) return
        const id = hit?.dataset.vertex
        drag.current = {
          id,
          start: { x: e.clientX, y: e.clientY },
          point: id ? at(id) : pan,
          pointer: e.pointerId,
        }
        ;(hit ?? e.currentTarget).setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d || e.pointerId !== d.pointer) return
        const dx = e.clientX - d.start.x,
          dy = e.clientY - d.start.y
        if (!moved.current && Math.hypot(dx, dy) < 4) return
        moved.current = true
        if (d.id)
          move((old) =>
            new Map(old).set(d.id!, { x: d.point.x + dx / scale, y: d.point.y + dy / scale }),
          )
        else setPan({ x: d.point.x + dx, y: d.point.y + dy })
      }}
      onLostPointerCapture={() => (drag.current = undefined)}
      onPointerUp={drop}
      onPointerCancel={() => {
        move(new Map())
        drag.current = undefined
      }}
    >
      <div
        className="netLayer"
        style={{ transform: 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')' }}
      >
        <svg width="1" height="1" aria-hidden="true">
          <defs>
            {['active', 'quiet'].map((color) => (
              <marker
                key={color}
                id={'edge-' + color}
                viewBox="0 0 8 8"
                refX="8"
                refY="4"
                markerUnits="userSpaceOnUse"
                markerWidth="10"
                markerHeight="10"
                orient="auto-start-reverse"
              >
                <path d="M0 0L8 4L0 8Z" fill={'var(--' + color + ')'} />
              </marker>
            ))}
          </defs>
          {groups.map((group) => {
            const edge = group[0],
              a = at(edge.from),
              b = at(edge.to)
            const length = Math.hypot(a.x - b.x, a.y - b.y)
            if (length < 100) return null
            const dx = (b.x - a.x) / length,
              dy = (b.y - a.y) / length
            const hot = [edge.from, edge.to].includes(selected)
            const color = hot ? 'active' : 'quiet'
            const directed = group.every((l) => l.directed)
            const reverse = directed && group.some((l) => l.from === edge.to)
            return (
              <line
                key={edge.id}
                x1={a.x + dx * 45}
                y1={a.y + dy * 45}
                x2={b.x - dx * 45}
                y2={b.y - dy * 45}
                stroke={'var(--' + color + ')'}
                strokeWidth={hot ? 2.3 : 1.6}
                strokeDasharray={hot ? '' : '5 4'}
                markerEnd={directed ? 'url(#edge-' + color + ')' : undefined}
                markerStart={reverse ? 'url(#edge-' + color + ')' : undefined}
              />
            )
          })}
        </svg>
        {groups.map((group) => {
          const edge = group[0],
            a = at(edge.from),
            b = at(edge.to)
          return (
            <button
              key={edge.id}
              className={'edgeLabel ' + ([edge.from, edge.to].includes(selected) ? 'hot' : '')}
              style={{ left: (a.x + b.x) / 2, top: (a.y + b.y) / 2 }}
              aria-label={
                '编辑关系 ' + names.get(edge.from) + ' ' + edge.label + ' ' + names.get(edge.to)
              }
              title={group.map((e) => e.label).join('、')}
              onClick={() => edit(edge)}
            >
              <span className="truncate">{edge.label}</span>
              {group.length > 1 && ' +' + (group.length - 1)}
            </button>
          )
        })}
        {people.map((p) => (
          <button
            key={p.id}
            data-vertex={p.id}
            className="vertex"
            aria-pressed={p.id === selected}
            title={names.get(p.id)}
            onClick={(e) => {
              if (!moved.current || e.detail === 0) select(p.id)
            }}
            style={{ left: at(p.id).x, top: at(p.id).y }}
          >
            <Avatar card={p} />
            <b className="truncate">{names.get(p.id)}</b>
          </button>
        ))}
      </div>
      <div className="graphTools">
        <IconButton
          icon={Minus}
          label="缩小"
          disabled={zoom <= 0.5}
          onClick={() => setZoom(Math.max(0.5, zoom / 1.25))}
        />
        <span>{Math.round(zoom * 100)}%</span>
        <IconButton
          icon={Plus}
          label="放大"
          disabled={zoom >= 5}
          onClick={() => setZoom(Math.min(5, zoom * 1.25))}
        />
        <i />
        <IconButton
          icon={Scan}
          label="聚焦选中人物"
          onClick={() => {
            const p = at(selected)
            setPan({ x: ((maxX + minX) / 2 - p.x) * scale, y: ((maxY + minY) / 2 - p.y) * scale })
          }}
        />
        <IconButton icon={RotateCcw} label="重置布局" onClick={reset} />
      </div>
      <small className="netHint">可拖动头像与画布</small>
    </div>
  )
}
