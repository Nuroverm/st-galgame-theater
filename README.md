# st-galgame-theater

> SillyTavern 纯正则驱动的「小剧场 × Galgame / Live2D」独立前端演出插件。  
> **零 MVU 依赖 · 零场景硬编码 · 三层解耦（`core/` + `ui/` + `adapters/`）· 宿主大屏 Portal 穿透**

---

## 核心特性

- **双形态无缝切换**：楼层内默认呈现纯净带头像对话流 + 底部 Play 键；点击播放穿透至 SillyTavern 宿主窗口顶层全屏 `iframe.srcdoc` 视觉小说舞台（本地 `file://` 自动降级同页浮层，跨域兜底楼层挂载）。
- **纯正则中文导演指令**：单条正则驱动站位、缩放、偏移、镜像翻转、倾斜、换装、单次弹性动画（跳一下/颤抖/点头等）与全舞台镜头特效（震动/闪白/拉近）。
- **确定性状态重演引擎**：支持任意点击「上一句」或「对话履历」跳转，状态永不错乱；Live2D 切换表情前自动归零基线并带并发加载锁。
- **四级媒体资产自动降级**：`Live2D (model3.json)` → `透明动态 WebM (*_alpha.webm)` → `表情差分 PNG` → `静态立绘 PNG` → `内置立牌兜底`。
- **Cache Storage 透明本地缓存**：自动拦截 `<img>/<video>` `src` 赋值并命中本地 Blob 缓存，二次播放秒开。
- **Web Audio 零资产合成音效**：无需外部音频文件，实时合成角色专属打字机音高、镜头震动/闪白音效与场景环境白噪音。
- **魔法棒设置中心与角色差分鉴赏室**：自动挂载至 SillyTavern 左下角魔法棒菜单（`#extensionsMenu → 小剧场与差分设置`），支持浏览所有角色的多服装/全表情差分（动态 WebM / 静态立绘 / 表情头像 + 透明棋盘格衬底），并实时调节打字机速度、自动播放间隔、默认自动播放、播完关闭、音效、预加载、Cache Storage 缓存与自定义图床基址。
- **编译期三道安全护栏**：自动拦截 JS 内的正则 `$` 元字符与字面量 `</script`，并用 Node `vm.Script` 在打包期完成语法验证。

---

## 目录结构

```text
st-galgame-theater/
├── core/
│   ├── theater-engine.js        # 通用纯正则演出内核
│   └── streaming-template.html  # 流式输出未闭合 <Theater> 防炸屏美化卡片
├── ui/
│   ├── theater-galgame.html     # 双形态 HTML 骨架
│   └── theater-galgame.css      # 语义化 CSS 皮肤（支持 themeTokens 覆写）
├── adapters/
│   ├── generic-adapter.js       # 零配置通用适配器
│   └── example-adapter.js       # 新角色卡适配器开发模板
├── scripts/
│   └── build-dist.mjs           # 一键构建与替换后语法自检脚本
├── dist/                        # 编译产物（含可直接打开的 preview.html）
└── build-frontend.mjs           # 可被其他角色卡 build_card.mjs 直接 import 的编译器
```

---

## 快速使用

### 1. 本地构建与预览
```bash
npm run build
```
构建完成后直接用浏览器打开 `dist/preview.html` 即可体验完整小剧场与全屏 Galgame 演出。

### 2. 在其他角色卡中接入
1. 复制 `adapters/example-adapter.js` 改为你自己的角色卡适配器（配置配色 `themeTokens`、背景关键词 `backdrops`、角色资源包 `presetCharacters` 与图床基址 `defaultAssetBaseUrl`）。
2. 在角色卡构建脚本中引入编译器：
```js
import { buildTheaterRegexHtml, readStreamingTemplateHtml } from '../st-galgame-theater/build-frontend.mjs';

const theaterHtml = buildTheaterRegexHtml({
  adapterPath: './前端/adapters/my-card-adapter.js',
  assetBaseUrl: 'https://testingcf.jsdelivr.net/gh/YOUR_USER/YOUR_ASSETS@main',
  remoteAssets: true,
});
```
3. 在 SillyTavern 中按顺序添加两条仅显示层生效（`markdownOnly: true`）的正则：
   - **流式防炸屏**：`/<Theater(?:\s+[^>]*)?>(?![\s\S]*<\/Theater>)([\s\S]*)$/gi` → 替换为 `dist/streaming-regex.html`
   - **正式演出**：`/<Theater[^>]*>([\s\S]*?)<\/Theater>/gi` → 替换为 `dist/theater-regex.html`（或自定义适配器编译产物）

### 3. 正文剧本写法
```text
<Theater>
{角色A(开心|左|靠近|跳一下)} 台词内容……
[L2D: 角色B | 右 | 翻转 | 歪头 | 服装=常服]
{角色B(严肃)} 独立指令与行内指令可自由混用……
[L2D: 镜头 | 震动]
[L2D: 全员 | 复位]
</Theater>
```
