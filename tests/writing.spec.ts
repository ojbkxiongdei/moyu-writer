import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const title = (page: Page) => page.getByLabel('章节标题')
const text = (page: Page) => page.getByRole('textbox', { name: '章节正文' })
const field = (page: Page, name: string) => page.getByRole('dialog').getByLabel(name)
const saved = async (page: Page) => expect(page.getByText('已保存至本地')).toBeVisible()

test.beforeEach(async ({ page }) => {
  await page.goto('./')
  await expect(title(page)).toHaveValue(/雨夜来客/)
})
test('新书、跨卷写作、字数和重开', async ({ page }) => {
  await btn(page, '我的书架').click()
  await btn(page, '新建作品').click()
  await field(page, '作品名称').fill('雾港')
  await btn(page, '创建').click()
  await expect(text(page)).toHaveText('')
  await text(page).fill('天 亮了。🌙')
  await expect(page.locator('.count')).toHaveText('本章 5 字')
  await btn(page, '新建分卷').click()
  await field(page, '分卷名称').fill('第二卷')
  await btn(page, '创建').click()
  await field(page, '章节名称').fill('第二章 港口')
  await btn(page, '创建').click()
  await text(page).fill('我是正文')
  await btn(page, '章纲').click()
  await page.getByLabel('本章大纲').fill('港口有一艘红船')
  await saved(page)
  await page.reload()
  await expect(title(page)).toHaveValue('第二章 港口')
  await expect(text(page)).toHaveText('我是正文')
  await btn(page, '章纲').click()
  await expect(page.getByLabel('本章大纲')).toHaveValue('港口有一艘红船')
  await btn(page, '上一章').click()
  await expect(text(page)).toHaveText('天 亮了。🌙')
})

test('快照恢复、删除章节与回收站', async ({ page }) => {
  await text(page).fill('新的稿子')
  await btn(page, '历史版本').click()
  await page.locator('.result').first().click()
  await btn(page, '恢复此版本').click()
  await expect(text(page)).toContainText('起初只是零星')
  await btn(page, '章节操作').click()
  await btn(page, '移入回收站').click()
  await expect(title(page)).toHaveValue(/江上初雪/)
  await btn(page, '回收站').click()
  await btn(page, '恢复').click()
  await expect(text(page)).toContainText('起初只是零星')
  await btn(page, '历史版本').click()
  await page.locator('.result').first().click()
  await expect(page.locator('.preview')).toHaveText('新的稿子')
})

test('角色、笔记、检索与选区定位', async ({ page }) => {
  await btn(page, '添加角色').click()
  await field(page, '姓名').fill('闻江')
  await field(page, '人物小传').fill('来自苏州')
  await btn(page, '头像 3').click()
  await btn(page, '保存').click()
  await expect(page.getByText('来自苏州')).toBeVisible()
  await btn(page, '笔记').click()
  await btn(page, '添加笔记').click()
  await field(page, '标题').fill('待定伏笔')
  await btn(page, '保存').click()
  await btn(page, '全书搜索').click()
  await field(page, '搜索关键字').fill('木箱')
  await page.locator('.result').first().click()
  await expect(title(page)).toHaveValue(/江上初雪/)
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe('木箱')
  await saved(page)
  await page.reload()
  await expect(page.getByText('闻江')).toBeVisible()
  await btn(page, '笔记').click()
  await expect(page.getByText('待定伏笔')).toBeVisible()
})

test('格式、撤销、专注与排版偏好', async ({ page }) => {
  await text(page).fill('落雨')
  await text(page).press('ControlOrMeta+a')
  await btn(page, '加粗').click()
  await expect(page.locator('.tiptap strong')).toHaveText('落雨')
  await btn(page, '撤销').click()
  await expect(page.locator('.tiptap strong')).toHaveCount(0)
  await btn(page, '重做').click()
  await btn(page, '字号').click()
  await btn(page, '22 px').click()
  await btn(page, '专注写作').click()
  await expect(page.locator('.reference')).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(page.locator('.reference')).toBeVisible()
  await btn(page, '深色模式').click()
  await saved(page)
  await page.reload()
  await expect(page.locator('.tiptap strong')).toHaveText('落雨')
  await expect(text(page)).toHaveCSS('font-size', '22px')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
})

test('备份往返、TXT 分卷、坏文件保护', async ({ page }) => {
  const exportFile = async (name: string) => {
    await btn(page, '导出').click()
    const done = page.waitForEvent('download')
    await btn(page, name).click()
    const dl = await done
    return {
      name: dl.suggestedFilename(),
      buffer: await readFile(await dl.path()),
      mimeType: 'application/octet-stream',
    }
  }
  const txt = await exportFile('全书 TXT')
  expect(txt.buffer.toString()).toContain('渡口有埋伏')
  const json = await exportFile('整书备份 JSON')
  await text(page).fill('独立稿件')
  await btn(page, '我的书架').click()
  await page.locator('input[type=file]').setInputFiles({ ...json, buffer: Buffer.from('{}') })
  await expect(page.getByRole('alert')).toContainText('无法导入')
  await page.locator('input[type=file]').setInputFiles(json)
  await expect(text(page)).toContainText('渡口有埋伏')
  await expect(page.locator('.card')).toHaveCount(4)
  await btn(page, '我的书架').click()
  await expect(page.locator('.shelfItem')).toHaveCount(2)
  await page.locator('input[type=file]').setInputFiles(txt)
  await expect(title(page)).toHaveValue(/江上初雪/)
  await expect(page.locator('.volume')).toHaveCount(2)
  await expect(page.locator('.chapter')).toHaveCount(10)
})

test('多标签页冲突保留两份正文', async ({ page, context }) => {
  await saved(page)
  const other = await context.newPage()
  await other.goto('./')
  await saved(other)
  await text(page).fill('原窗口稿件')
  await saved(page)
  await text(other).fill('另一个窗口')
  await expect(other.getByRole('alert')).toContainText('未保存')
  await expect(text(other)).toHaveText('另一个窗口')
  await page.reload()
  await expect(text(page)).toHaveText('原窗口稿件')
})

test('手机抽屉与展开排版', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 })
  await btn(page, '打开目录').click()
  await page.locator('.chapter .grow').first().click()
  await expect(title(page)).toHaveValue(/江上初雪/)
  await btn(page, '打开创作助手').click()
  await btn(page, '设定').click()
  await expect(page.getByText('渡字玉佩', { exact: true })).toBeVisible()
  await btn(page, '收起创作助手').click()
  await btn(page, '更多排版').click()
  await expect(btn(page, '下划线')).toBeVisible()
  await text(page).fill('移动端写作')
  await expect(page.locator('footer')).toContainText('5 字')
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
})

test('目标、收起面板和切换分卷', async ({ page }) => {
  await btn(page, '设置章节目标').click()
  await field(page, '每章目标字数').fill('4000')
  await btn(page, '保存').click()
  await expect(page.locator('.goal')).toContainText('4,000')
  await btn(page, '收起目录').click()
  await expect(page.locator('.directory')).toBeHidden()
  await btn(page, '展开目录').click()
  await btn(page, '收起创作助手').click()
  await btn(page, '展开创作助手').click()
  await btn(page, '章节操作').click()
  await field(page, '所在分卷').selectOption({ index: 1 })
  await btn(page, '保存').click()
  await expect(page.locator('.crumbs')).toContainText('风入长安')
})

test('长篇导入、末章跳转与本地写作', async ({ page }) => {
  const manuscript = Array.from(
    { length: 400 },
    (_, i) => '第' + (i + 1) + '章 长篇\n' + '云起山林。'.repeat(500),
  ).join('\n')
  await btn(page, '我的书架').click()
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: '长篇.txt', mimeType: 'text/plain', buffer: Buffer.from(manuscript) })
  await expect(page.locator('.stats')).toContainText('1,000,000 字')
  await btn(page, '全书搜索').click()
  await field(page, '搜索关键字').fill('第400章')
  await page.locator('.result').first().click()
  await expect(title(page)).toHaveValue('第400章 长篇')
  await page.context().setOffline(true)
  await text(page).press('ControlOrMeta+End')
  await page.keyboard.insertText('大结局')
  await saved(page)
  await expect(page.locator('.stats')).toContainText('1,000,003 字')
  await page.context().setOffline(false)
  await page.reload()
  await expect(text(page)).toContainText('大结局')
})

test('排版工具适应窄屏，整页无横向溢出', async ({ page }) => {
  for (const width of [320, 375, 430, 768, 1024, 1100, 1280, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    const sizes = await page.evaluate(() =>
      [document.documentElement, document.querySelector('.toolScroll')!].map(
        (e) => e.scrollWidth - e.clientWidth,
      ),
    )
    expect(sizes, width + 'px').toEqual([0, 0])
  }
})
