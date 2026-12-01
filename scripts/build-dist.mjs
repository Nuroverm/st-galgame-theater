import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import {
  buildTheaterHtmlDoc,
  buildTheaterRegexHtml,
  readStreamingTemplateHtml,
} from '../build-frontend.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

fs.mkdirSync(DIST, { recursive: true });

// 1. 编译通用版正则替换产物（带 ```html 围栏，供 Tavern Helper 渲染）
const theaterRegexHtml = buildTheaterRegexHtml({
  adapterPath: path.join(ROOT, 'adapters/generic-adapter.js'),
  remoteAssets: true,
});
const streamingHtml = readStreamingTemplateHtml();

// 2. 生成可直接双击打开的本地演示预览页（使用示例适配器以便体验角色差分鉴赏室与魔法棒设置）
const rawDoc = buildTheaterHtmlDoc({
  adapterPath: path.join(ROOT, 'adapters/example-adapter.js'),
  remoteAssets: true,
});
const demoScript = [
  '{林舟(开心|左|进场)} 欢迎使用 st-galgame-theater 纯正则小剧场演出插件！',
  '[L2D: 顾沉 | 右 | 进场 | 歪头]',
  '{顾沉(严肃|靠近)} 零 MVU 依赖、零硬编码场景，只要一条正则就能在酒馆里跑起全屏视觉小说舞台。',
  '[L2D: 镜头 | 震动]',
  '{林舟(害羞|跳一下)} 点下方「播放本场剧场」，就能穿透到宿主顶层大屏体验打字机、履历回溯与合成音效！',
].join('\n');

const previewHtml = rawDoc.replace(
  '<textarea id="wsTheaterRaw" style="display:none">$1</textarea>',
  () => `<textarea id="wsTheaterRaw" style="display:none">${demoScript}</textarea>`
);

// 3. 验收：模拟真实正则替换并校验替换后内联 JS 语法
const sampleGreeting = `<Theater>\n${demoScript}\n</Theater>`;
const replaced = sampleGreeting.replace(/<Theater[^>]*>([\s\S]*?)<\/Theater>/gi, theaterRegexHtml);
const match = replaced.match(/<script[^>]*>([\s\S]*?)<\/script>/i);
if (!match) throw new Error('替换后缺少 <script> 块');
new vm.Script(match[1], { filename: 'dist_post_replace_check.js' });

const wandStandalone = fs.readFileSync(path.join(ROOT, 'core/wand-settings.js'), 'utf8').replace(/\r\n/g, '\n');
new vm.Script(wandStandalone, { filename: 'wand_settings_standalone.js' });

fs.writeFileSync(path.join(DIST, 'theater-regex.html'), theaterRegexHtml, 'utf8');
fs.writeFileSync(path.join(DIST, 'streaming-regex.html'), streamingHtml, 'utf8');
fs.writeFileSync(path.join(DIST, 'preview.html'), previewHtml, 'utf8');
fs.writeFileSync(path.join(DIST, 'wand-settings-standalone.js'), wandStandalone, 'utf8');

console.log('DIST_BUILD_OK');
console.log(' - dist/theater-regex.html          :', fs.statSync(path.join(DIST, 'theater-regex.html')).size, 'bytes');
console.log(' - dist/streaming-regex.html        :', fs.statSync(path.join(DIST, 'streaming-regex.html')).size, 'bytes');
console.log(' - dist/preview.html                :', fs.statSync(path.join(DIST, 'preview.html')).size, 'bytes');
console.log(' - dist/wand-settings-standalone.js :', fs.statSync(path.join(DIST, 'wand-settings-standalone.js')).size, 'bytes');
