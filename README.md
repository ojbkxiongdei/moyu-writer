# 墨屿 · 小说创作

[打开写作台](https://ojbkxiongdei.github.io/moyu-writer/)　·　[四款开源平台调研与用户痛点](docs/research.md)　·　[示例小说插画](docs/artwork.md)

一款面向中文长篇作者的浏览器写作工具。正文居中，左边按卷章浏览，右边随时查阅人物、章纲、设定和笔记。手机可从顶部打开目录与创作助手。

![墨屿桌面写作台](docs/workspace.webp)

## 开始写作

1. 打开「我的书架」→「新建作品」，输入书名。如果已有 UTF-8 的 TXT 稿件，可以直接导入。初次访问看到的《长夜行舟》是可编辑的示例。
2. 点击章名修改标题，点击下方正文开始写作。目录上方的加号创建章节，文件夹加号创建分卷。卷名或章名旁的更多按钮可以调整顺序。
3. 在右边添加角色，记录故事设定，或打开「章纲」填写本章和全书大纲。按 ⌘ / Ctrl + K 搜索当前作品。
4. 点击左下角的目标卡调整每章目标。字数包含标点、排除空白与标题。字体、字号、缩进和行距是本机阅读偏好。
5. 准备大改前按 ⌘ / Ctrl + S 保留章节快照，可从底部「历史版本」预览和恢复。误删章节可以从目录底部的回收站还原。

## 保存和迁移

**请定期通过「导出」→「整书备份 JSON」保存独立副本。** 稿件仅写入当前浏览器的 IndexedDB。应用没有登录、云同步或稿件上传接口。清除网站数据、删除浏览器配置、结束隐私浏览或更换设备都可能使本地书架无法访问。请妥善保管导出的明文文件。

- **TXT** 可下载本章或全书纯文本。导入时按独立成行的「第一卷」「第12章」等常用标题识别结构，自定义标题可能需要手动整理。
- **JSON** 保留单部作品的章节格式、资料、目标、快照和回收站。换设备后从「我的书架」→「导入作品」打开文件，会生成单独的作品副本。
- **多窗口** 如果另一窗口已更新书架，旧窗口会暂停写入并提示冲突。先导出当前改动的作品，再刷新并按需导回。没有自动合并功能。
- **断网** 已加载页面可以继续本地编辑。首次打开或重新加载请保持联网。当前版本不提供多人协作和直接发布到小说网站的功能。

## 本地开发

使用 Node.js 22.12 以上的兼容版本、npm 和 Chrome。项目采用 React、TypeScript、Vite、TipTap 和 IndexedDB。

```sh
rtk proxy npm ci
rtk proxy npm run dev
rtk proxy npm test
rtk proxy npm run build
rtk proxy npm run preview
```

如本地没有 RTK，直接运行各行的 npm 命令即可。测试使用 Playwright 启动独立 Chrome 上下文，默认连接本机 5187 端口。设置 `MOYU_URL` 可对已发布的站点进行同样的测试。测试数据只写入临时浏览器上下文。

## GitHub Pages

`main` 保留源码与调研材料，`gh-pages` 根目录发布 `dist/` 的内容和 `.nojekyll`。Vite 使用相对资源路径。更新时先构建、验证，再将产物提交到发布分支。Pages 配置见 [GitHub 官方指南](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。
