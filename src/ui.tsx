import { useEffect, useRef, useState, type ReactNode, type ButtonHTMLAttributes } from 'react'
import { createPortal } from 'react-dom'
import { X, type LucideIcon } from 'lucide-react'
import type { Card } from './model'

import type { PeopleView } from './People'
export type Pane =
  | 'shelf'
  | 'settings'
  | 'sites'
  | 'search'
  | 'history'
  | 'goal'
  | 'trash'
  | 'addVolume'
  | 'addBook'
  | { type: 'people'; view: PeopleView; id?: string }
  | { type: 'chapter' | 'volume' | 'addChapter' | 'book'; id: string }
  | { type: 'card'; card: Card }
export type Open = (pane: Pane | null) => void
export type Jump = (id: string, keyword?: string) => void

export function IconButton({
  icon: Icon,
  label,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon; label: string }) {
  return (
    <button type="button" className={'icon ' + className} title={label} aria-label={label} {...props}>
      <Icon />
    </button>
  )
}
export function Dialog({
  title,
  children,
  close,
  wide = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    const field = dialog.querySelector<HTMLInputElement>('[data-first]')
    field?.focus()
    if (field?.type === 'text') field.select()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={wide ? 'wide' : ''}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="dialogBody">
        <div className="row dialogTitle">
          <h2>{title}</h2>
          <IconButton icon={X} label="关闭" onClick={close} />
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Menu({
  name,
  trigger,
  children,
  className = '',
  align = 'left',
}: {
  name: string
  trigger: ReactNode
  children: ReactNode
  className?: string
  align?: 'left' | 'right'
}) {
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [pos, position] = useState<{ left: number; top: number } | null>(null)
  useEffect(() => {
    if (!pos) return
    const hide = () => position(null)
    function outside(e: Event) {
      if (!menu.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node))
        hide()
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        hide()
        button.current?.focus()
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    window.addEventListener('resize', hide)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('resize', hide)
    }
  }, [pos])
  return (
    <>
      <button
        className={className}
        title={name}
        aria-label={name}
        aria-expanded={!!pos}
        ref={button}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          const r = button.current!.getBoundingClientRect()
          position(
            pos
              ? null
              : {
                  left: align === 'left' ? Math.min(r.left, innerWidth - 160) : Math.max(164, r.right),
                  top: r.bottom + 6,
                },
          )
          if (!pos)
            requestAnimationFrame(() =>
              menu.current?.querySelector('button')?.focus({ preventScroll: true }),
            )
        }}
      >
        {trigger}
      </button>
      {pos &&
        createPortal(
          <div
            className={'menu ' + align}
            ref={menu}
            style={pos}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => position(null)}
          >
            {children}
          </div>,
          document.body,
        )}
    </>
  )
}

export function Avatar({ card }: { card: Card }) {
  if (card.portrait) return <img className="avatar" alt="" src={card.portrait} draggable={false} />
  return (
    <span aria-hidden className={'avatar face' + card.avatar}>
      {card.avatar === undefined ? card.name.slice(0, 1) : null}
    </span>
  )
}
