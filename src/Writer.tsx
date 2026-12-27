import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import TextAlign from '@tiptap/extension-text-align'
import Placeholder from '@tiptap/extension-placeholder'
import {
  Undo2,
  Redo2,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  ChevronDown,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  List,
  RemoveFormatting,
  ListIndentIncrease,
  History,
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  PenLine,
  Check,
  PanelRightOpen,
  SlidersHorizontal,
} from 'lucide-react'
import { editChapter, change } from './library'
import { updateDraft, fontNames, fmt, size, type Preferences, type Chapter } from './model'
import { IconButton, Menu, type Open, type Jump } from './ui'

export function prefs(update: Partial<Preferences>) {
  change((s) => ({ ...s, settings: { ...s.settings, ...update } }))
}

function Toolbar({
  editor,
  settings: s,
  showRight,
}: {
  editor: Editor
  settings: Preferences
  showRight?: () => void
}) {
  const [more, setMore] = useState(false)
  const marks = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      list: e.isActive('bulletList'),
      undo: e.can().undo(),
      redo: e.can().redo(),
      align: e.getAttributes('paragraph').textAlign,
    }),
  })
  const aligns = [
    ['left', AlignLeft, '左对齐'],
    ['center', AlignCenter, '居中'],
    ['right', AlignRight, '右对齐'],
    ['justify', AlignJustify, '两端对齐'],
  ] as const
  const Current = aligns.find((a) => a[0] === marks.align)?.[1] ?? AlignLeft
  return (
    <div
      className="tools"
      onMouseDown={(e) => {
        if ((e.target as HTMLElement).closest('button')) e.preventDefault()
      }}
    >
      <div className={'toolScroll ' + (more ? 'expanded' : '')}>
        <IconButton
          label="撤销"
          icon={Undo2}
          disabled={!marks.undo}
          onClick={() => editor.chain().focus().undo().run()}
        />
        <IconButton
          label="重做"
          icon={Redo2}
          disabled={!marks.redo}
          onClick={() => editor.chain().focus().redo().run()}
        />
        <i />
        <Menu
          name="正文字体"
          trigger={
            <>
              {s.font}
              <ChevronDown />
            </>
          }
        >
          {fontNames.map((f) => (
            <button key={f} onClick={() => prefs({ font: f })}>
              {f}
              {f === s.font && <Check />}
            </button>
          ))}
        </Menu>
        <Menu
          name="字号"
          trigger={
            <>
              {s.fontSize}
              <ChevronDown />
            </>
          }
        >
          {[14, 16, 17, 18, 19, 20, 22, 24, 26, 28].map((f) => (
            <button key={f} onClick={() => prefs({ fontSize: f })}>
              {f} px{f === s.fontSize && <Check />}
            </button>
          ))}
        </Menu>
        <i />
        <IconButton
          label="加粗"
          icon={Bold}
          aria-pressed={marks.bold}
          onClick={() => editor.chain().focus().toggleBold().run()}
        />
        <IconButton
          label="斜体"
          icon={Italic}
          aria-pressed={marks.italic}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        />
        <IconButton
          className="moreTools"
          label="更多排版"
          icon={SlidersHorizontal}
          aria-expanded={more}
          onClick={() => setMore(!more)}
        />
        <div className="extra">
          <IconButton
            label="下划线"
            icon={Underline}
            aria-pressed={marks.underline}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
          />
          <IconButton
            label="删除线"
            icon={Strikethrough}
            aria-pressed={marks.strike}
            onClick={() => editor.chain().focus().toggleStrike().run()}
          />
          <i />
          <Menu
            name="段落对齐"
            trigger={
              <>
                <Current />
                <ChevronDown />
              </>
            }
          >
            {aligns.map(([v, Icon, label]) => (
              <button key={v} onClick={() => editor.chain().focus().setTextAlign(v).run()}>
                <Icon />
                {label}
              </button>
            ))}
          </Menu>
          <Menu
            name="行距"
            trigger={
              <>
                <span className="spacingIcon" />
                <ChevronDown />
              </>
            }
          >
            {[1.5, 1.8, 2, 2.2, 2.5].map((f) => (
              <button key={f} onClick={() => prefs({ spacing: f })}>
                {f} 倍{f === s.spacing && <Check />}
              </button>
            ))}
          </Menu>
          <IconButton
            label="首行缩进"
            icon={ListIndentIncrease}
            aria-pressed={s.indent}
            onClick={() => prefs({ indent: !s.indent })}
          />
          <IconButton
            label="项目列表"
            icon={List}
            aria-pressed={marks.list}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          />
          <i />
          <IconButton
            label="清除格式"
            icon={RemoveFormatting}
            onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
          />
        </div>
      </div>
      {showRight && <IconButton label="展开创作助手" icon={PanelRightOpen} onClick={showRight} />}
    </div>
  )
}

type WriterProps = {
  chapter: Chapter
  settings: Preferences
  chapters: Chapter[]
  open: Open
  jump: Jump
  showRight?: () => void
  keyword?: { value: string }
}
export function Writer({
  chapter: c,
  settings: s,
  chapters,
  open,
  jump,
  showRight,
  keyword,
}: WriterProps) {
  const first = useRef(true)
  function draft(change: Partial<Chapter>) {
    editChapter(c.id, (old) => updateDraft(old, change, first.current))
    first.current = false
  }
  const editor = useEditor({
    content: c.html,
    extensions: [
      StarterKit.configure({
        code: false,
        codeBlock: false,
        link: false,
        horizontalRule: false,
        heading: false,
      }),
      Placeholder.configure({ placeholder: '在这里开始写作…' }),
      TextAlign.configure({ types: ['paragraph'] }),
    ],
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-label': '章节正文',
        'aria-multiline': 'true',
        spellcheck: 'false',
        lang: 'zh-CN',
      },
    },
    onUpdate({ editor }) {
      const text = editor.getText({ blockSeparator: '\n' })
      draft({ html: editor.getHTML(), text, count: size(text) })
    },
  })
  useEffect(() => {
    if (!keyword?.value) return
    const value = keyword.value.toLowerCase()
    let found = false
    editor.state.doc.descendants((node, pos) => {
      if (!node.isTextblock || found) return
      const start = node.textContent.toLowerCase().indexOf(value)
      if (start < 0) return
      found = true
      const from = pos + 1 + start
      editor
        .chain()
        .focus()
        .setTextSelection({ from, to: from + value.length })
        .scrollIntoView()
        .run()
    })
  }, [editor, keyword])
  const index = chapters.findIndex((a) => a.id === c.id)
  return (
    <>
      <Toolbar editor={editor} settings={s} showRight={showRight} />
      <div className="paperScroll">
        <article
          className={'textPage ' + (s.indent ? 'indent' : '')}
          data-font={s.font}
          style={
            {
              '--fontSize': s.fontSize + 'px',
              '--leading': s.spacing,
              maxWidth: s.width,
            } as CSSProperties
          }
        >
          <div className="titleLine">
            <input
              aria-label="章节标题"
              value={c.title}
              placeholder="输入章节标题"
              maxLength={150}
              onChange={(e) => draft({ title: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) editor.commands.focus('start')
              }}
            />
            <IconButton
              label="章节操作"
              icon={Ellipsis}
              onClick={() => open({ type: 'chapter', id: c.id })}
            />
          </div>
          <EditorContent editor={editor} />
        </article>
      </div>
      <footer>
        <span className="count" title="按非空白字符统计，含标点">
          <PenLine />
          本章 {fmt(c.count)} 字
        </span>
        <i />
        <button onClick={() => open('history')}>
          <History />
          历史版本
        </button>
        <div className="grow" />
        <button aria-label="上一章" disabled={!index} onClick={() => jump(chapters[index - 1].id)}>
          <ChevronLeft />
          <span>上一章</span>
        </button>
        <button
          aria-label="下一章"
          disabled={index === chapters.length - 1}
          onClick={() => jump(chapters[index + 1].id)}
        >
          <span>下一章</span>
          <ChevronRight />
        </button>
      </footer>
    </>
  )
}
