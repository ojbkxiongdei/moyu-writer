import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const field = (page: Page, name: string) => page.getByLabel(name, { exact: true })
const saved = (page: Page) => expect(page.getByText('已保存至本地')).toBeVisible()
const chain = (page: Page) => page.locator('.studio nav').getByRole('button', { name: '关系链' }).click()

test.beforeEach(async ({ page }) => {
  await page.goto('./')
  await saved(page)
})

test('从空书创建人物，按别名定位正文，修改姓名并清除关联', async ({ page }) => {
  await btn(page, '我的书架').click()
  await btn(page, '新建作品').click()
  await field(page, '作品名称').fill('山下书局')
  await btn(page, '创建').click()
  await field(page, '章节正文').fill('一早，陈先生推开了门。')
  await btn(page, '人物库').click()
  await btn(page, '创建首位人物').click()
  await field(page, '姓名').fill('陈闻')
  await field(page, '别名').fill('老陈、陈先生')
  await field(page, '所属阵营').fill('书局')
  await page
    .locator('.profileForm input[type=file]')
    .setInputFiles(path.resolve('public/art/night.webp'))
  await expect(page.locator('.uploadFace img')).toBeVisible()
  await btn(page, '保存').click()
  await page.locator('.appearance').first().click()
  await expect.poll(() => page.evaluate(() => getSelection()?.toString())).toBe('陈先生')
  await btn(page, '人物库').click()
  await btn(page, '新增人物').click()
  await field(page, '姓名').fill('叶青')
  await btn(page, '保存').click()
  await chain(page)
  await expect(page.getByText('两人之间暂无关系链')).toBeVisible()
  await btn(page, '添加关系').click()
  await field(page, '关系名称').fill('学艺于')
  await btn(page, '单向关系').click()
  await field(page, '关系备注').fill('十五岁时入门')
  await btn(page, '保存关系').click()
  await expect(page.locator('.pathEdge')).toContainText('学艺于')
  await btn(page, '交换起终点').click()
  await expect(page.locator('.pathEdge [aria-label="向上"]')).toHaveCount(1)
  await btn(page, '人物档案').click()
  await field(page, '筛选标签或阵营').selectOption({ label: '书局' })
  await expect(page.locator('.personRows button')).toHaveCount(1)
  await btn(page, '编辑人物').click()
  await field(page, '姓名').fill('陈知闻')
  await btn(page, '保存').click()
  await saved(page)
  await page.reload()
  await btn(page, '人物库').click()
  await field(page, '搜索人物').fill('老陈')
  await expect(page.locator('.profileHero')).toContainText('陈知闻')
  await expect(page.locator('.profileHero img')).toBeVisible()
  await expect(page.locator('.personLinks')).toContainText('十五岁时入门')
  await btn(page, '编辑人物').click()
  await btn(page, '删除角色').click()
  await expect(page.locator('.removeWarning')).toContainText('1 条关系')
  await btn(page, '确认删除').click()
  await expect(page.locator('.personRows button')).toHaveCount(1)
  await btn(page, '关系图谱').click()
  await expect(page.locator('.graphCounts')).toContainText('0 条关系')
  await btn(page, '关闭人物库').click()
  await expect(field(page, '章节正文')).toHaveText('一早，陈先生推开了门。')
})

test('关系图可拖动、重新打开、重置、编辑和移除连线', async ({ page }) => {
  await btn(page, '关系图').click()
  const vertex = page.locator('.vertex').first()
  await expect(vertex).toBeVisible()
  const before = await vertex.getAttribute('style')
  const box = (await vertex.boundingBox())!
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 60, y + 32, { steps: 5 })
  await page.mouse.up()
  await expect(vertex).not.toHaveAttribute('style', before!)
  const after = await vertex.getAttribute('style')
  await saved(page)
  await page.reload()
  await btn(page, '关系图').click()
  await expect(vertex).toHaveAttribute('style', after!)
  await btn(page, '放大').click()
  await expect(page.locator('.graphTools')).toContainText('125%')
  await btn(page, '重置布局').click()
  await expect(vertex).toHaveAttribute('style', before!)
  await page.locator('.edgeLabel').first().click()
  await field(page, '关系名称').fill('故交')
  await btn(page, '保存关系').click()
  await expect(page.locator('.edgeLabel').first()).toContainText('故交')
  await page.locator('.edgeLabel').first().click()
  await btn(page, '删除关系').click()
  await btn(page, '确认删除').click()
  await expect(page.locator('.edgeLabel')).toHaveCount(3)
  await expect(page.locator('.vertex')).toHaveCount(4)
})

test('关系链在环路中求最短路径，单向关系可反向查找，重复关系不写入', async ({ page }) => {
  await btn(page, '关系链').click()
  await field(page, '起点人物').selectOption({ label: '阿梨' })
  await field(page, '终点人物').selectOption({ label: '顾长风' })
  await expect(page.locator('.pathPerson b')).toHaveText(['阿梨', '沈砚舟', '顾长风'])
  await expect(page.locator('.pathEdge b')).toHaveText(['青梅竹马', '照拂'])
  await btn(page, '添加关系').click()
  await btn(page, '盟友').click()
  await btn(page, '保存关系').click()
  await expect(page.locator('.pathPerson b')).toHaveText(['阿梨', '顾长风'])
  await btn(page, '添加关系').click()
  await btn(page, '盟友').click()
  await expect(btn(page, '保存关系')).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(page.locator('.studio')).toBeVisible()
  await expect(page.locator('.edgeForm')).toHaveCount(0)
})

async function backup(page: Page) {
  await btn(page, '导出').click()
  const done = page.waitForEvent('download')
  await btn(page, '整书备份 JSON').click()
  return JSON.parse(await readFile(await (await done).path(), 'utf8'))
}
async function loadBook(page: Page, data: unknown) {
  await btn(page, '我的书架').click()
  await page
    .locator('dialog input[type=file]')
    .setInputFiles({
      name: '书.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    })
}

test('整书备份重建人物引用，兼容无关系旧版本，拒绝无效引用', async ({ page }) => {
  const original = await backup(page)
  await loadBook(page, original)
  await expect(page.locator('.shelfItem')).toHaveCount(0)
  const copy = await backup(page)
  expect(copy.book.cards[0].id).not.toBe(original.book.cards[0].id)
  expect(copy.book.relations[0].from).toBe(copy.book.cards[0].id)
  expect(copy.book.relations[0].to).toBe(copy.book.cards[1].id)
  expect(copy.book.cards[0].aliases).toBe(original.book.cards[0].aliases)
  copy.book.relations[0].from = 'orphan'
  await loadBook(page, copy)
  await expect(page.getByRole('alert')).toContainText('无法导入')
  await btn(page, '关闭').click()
  delete original.book.relations
  original.book.cards = [
    { kind: '角色', id: 'legacy', name: '旧角色', note: '原始小传', tag: '作者设定' },
  ]
  await loadBook(page, original)
  await expect(page.getByText('旧角色')).toBeVisible()
  await btn(page, '人物库').click()
  await expect(page.locator('.biography')).toContainText('原始小传')
  await expect(page.locator('.personRows button')).toHaveCount(1)
})

test('手机打开人物库并查看图谱，列表可查询且页面不横向溢出', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 })
  await btn(page, '打开创作助手').click()
  await btn(page, '人物库').click()
  await field(page, '搜索人物').fill('苏姑娘')
  await expect(page.locator('.personRows button')).toHaveCount(1)
  await expect(page.locator('.profileHero')).toContainText('苏晚棠')
  await btn(page, '关系图谱').click()
  await expect(page.locator('.vertex')).toHaveCount(4)
  await page.locator('.vertex').last().click()
  await expect(field(page, '查看人物关系').locator('option:checked')).toHaveText('阿梨')
  await field(page, '只看直接关系').check()
  await expect(page.locator('.vertex')).toHaveCount(2)
  await expect(page.locator('.edgeLabel')).toHaveCount(1)
  await chain(page)
  await expect(page.locator('.chainPanel')).toBeVisible()
  for (const width of [320, 375, 430, 768, 1024]) {
    await page.setViewportSize({ width, height: 780 })
    await expect
      .poll(() => page.locator('.studioBody').evaluate((e) => e.scrollWidth - e.clientWidth))
      .toBe(0)
  }
})
