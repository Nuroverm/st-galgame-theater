(function () {
  'use strict';

  /**
   * 魔法棒设置界面 & 角色差分鉴赏室（独立模块，零正则 $ 元字符）
   * - 在 SillyTavern 宿主窗口的魔法棒菜单 (#extensionsMenu) 自动注册入口
   * - 支持查看所有角色的多服装 / 全表情差分（动态 WebM / 静态立绘 PNG / 头像 WebP）
   * - 支持实时调整播放设置（打字机速度、自动播放间隔、默认自动播放、播完关闭、音效、本地缓存、图床基址）
   */

  function getHostWin() {
    let win = window;
    for (let i = 0; i < 12; i += 1) {
      try {
        const p = win.parent;
        if (!p || p === win) break;
        void p.document.documentElement;
        win = p;
      } catch (_) {
        break;
      }
    }
    return win;
  }

  const EMO_LIST = [
    { key: 'breath', label: '默认 / 呼吸' },
    { key: 'happy', label: '开心 / 笑' },
    { key: 'shy', label: '害羞 / 脸红' },
    { key: 'serious', label: '严肃 / 沉着' },
    { key: 'surprised', label: '惊讶 / 愣住' },
    { key: 'sweat', label: '汗颜 / 尴尬' }
  ];

  const PREF_KEY = 'ws_theater_prefs_v1';
  const SOUND_KEY = 'ws_theater_sound_muted_v1';
  const WAND_ITEM_ID = 'st-theater-wand-item';
  const MODAL_HOST_ID = 'st-theater-wand-settings-host';
  const FALLBACK_BTN_ID = 'st-theater-wand-fallback-btn';

  function escHtml(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function loadPrefs() {
    const base = {
      autoClose: true,
      localCache: true,
      typeSpeedMs: 36,
      autoDelayMs: 1650,
      defaultAutoPlay: false,
      preloadBeforePlay: true
    };
    try {
      const raw = localStorage.getItem(PREF_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (typeof p.autoClose === 'boolean') base.autoClose = p.autoClose;
        if (typeof p.localCache === 'boolean') base.localCache = p.localCache;
        if (typeof p.defaultAutoPlay === 'boolean') base.defaultAutoPlay = p.defaultAutoPlay;
        if (typeof p.preloadBeforePlay === 'boolean') base.preloadBeforePlay = p.preloadBeforePlay;
        if (Number.isFinite(Number(p.typeSpeedMs))) base.typeSpeedMs = Math.max(10, Math.min(120, Math.round(Number(p.typeSpeedMs))));
        if (Number.isFinite(Number(p.autoDelayMs))) base.autoDelayMs = Math.max(500, Math.min(6000, Math.round(Number(p.autoDelayMs))));
      }
    } catch (_) {}
    return base;
  }

  function savePrefs(prefs) {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
    } catch (_) {}
  }

  function isSoundMuted() {
    try { return localStorage.getItem(SOUND_KEY) === '1'; } catch (_) { return false; }
  }

  function setSoundMuted(muted) {
    try { localStorage.setItem(SOUND_KEY, muted ? '1' : '0'); } catch (_) {}
  }

  function getAdapter(hw) {
    return window.__THEATER_ADAPTER__ || hw.__ST_THEATER_LAST_ADAPTER__ || {
      id: 'generic',
      storageKey: 'st_theater_gal_config_v1',
      syncEvent: 'st:theater-media-updated',
      defaultAssetBaseUrl: '',
      avatarColors: {},
      circleTags: {},
      presetCharacters: {}
    };
  }

  function loadMediaConfig(adapter) {
    const key = adapter.storageKey || 'st_theater_gal_config_v1';
    try {
      const raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw) || {};
    } catch (_) {}
    return {};
  }

  function saveMediaConfig(adapter, cfg) {
    const key = adapter.storageKey || 'st_theater_gal_config_v1';
    try {
      localStorage.setItem(key, JSON.stringify(cfg || {}));
    } catch (_) {}
  }

  function emitSync(hw, adapter) {
    const evName = adapter.syncEvent || 'st:theater-media-updated';
    try {
      if (typeof hw.eventEmit === 'function') hw.eventEmit(evName);
      hw.dispatchEvent(new hw.CustomEvent(evName));
    } catch (_) {}
    try {
      window.dispatchEvent(new CustomEvent(evName));
    } catch (_) {}
  }

  function resolveUrl(rawUrl, base) {
    const s = String(rawUrl || '').trim();
    if (!s) return '';
    if (/^(https?:|data:|blob:|\/)/i.test(s)) return s;
    const cleanBase = String(base || '').trim().replace(/\/+$/, '');
    if (!cleanBase) return s;
    return cleanBase + '/' + s.replace(/^\/+/, '');
  }

  const MODAL_CSS = [
    ':host { all: initial; position: fixed; inset: 0; z-index: 2147483500; font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei UI", sans-serif; color: #f3f5f8; }',
    '*, *::before, *::after { box-sizing: border-box; }',
    '.backdrop { position: fixed; inset: 0; background: rgba(6, 10, 18, 0.72); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); display: flex; align-items: center; justify-content: center; padding: 16px; }',
    '.dialog { width: min(980px, 96vw); max-height: 88vh; display: flex; flex-direction: column; background: #141923; border: 1px solid rgba(255,255,255,0.14); border-radius: 14px; box-shadow: 0 24px 64px rgba(0,0,0,0.65); overflow: hidden; }',
    '.head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 18px; background: linear-gradient(180deg, #1b2230, #151a24); border-bottom: 1px solid rgba(255,255,255,0.1); }',
    '.title { font-size: 15px; font-weight: 700; display: flex; align-items: center; gap: 8px; letter-spacing: 0.4px; }',
    '.tabs { display: flex; gap: 4px; background: rgba(0,0,0,0.28); padding: 3px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.08); }',
    '.tab { cursor: pointer; border: none; background: transparent; color: #9aa7bd; padding: 6px 12px; border-radius: 6px; font-size: 12.5px; font-weight: 600; transition: all 0.16s ease; }',
    '.tab:hover { color: #eef2f7; }',
    '.tab.active { background: #2563eb; color: #fff; box-shadow: 0 2px 10px rgba(37,99,235,0.4); }',
    '.close-btn { cursor: pointer; width: 30px; height: 30px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.14); background: transparent; color: #aeb9cc; font-size: 16px; display: inline-flex; align-items: center; justify-content: center; }',
    '.close-btn:hover { background: rgba(225,29,72,0.22); border-color: #e11d48; color: #fff; }',
    '.body { flex: 1; overflow: auto; padding: 16px 18px; }',
    '.diff-layout { display: grid; grid-template-columns: 210px minmax(0, 1fr); gap: 16px; align-items: start; }',
    '.char-list { display: flex; flex-direction: column; gap: 6px; max-height: 62vh; overflow: auto; padding-right: 4px; }',
    '.char-btn { cursor: pointer; width: 100%; text-align: left; padding: 9px 11px; border-radius: 9px; border: 1px solid rgba(255,255,255,0.08); background: rgba(255,255,255,0.03); color: #dce3ee; display: flex; align-items: center; justify-content: space-between; gap: 8px; transition: all 0.15s ease; }',
    '.char-btn:hover { background: rgba(255,255,255,0.07); }',
    '.char-btn.active { background: rgba(37,99,235,0.22); border-color: rgba(59,130,246,0.65); color: #fff; }',
    '.char-dot { width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0; }',
    '.char-tag { font-size: 10.5px; color: #8c9ab2; }',
    '.stage-panel { display: flex; flex-direction: column; gap: 12px; }',
    '.toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }',
    '.pill-group { display: flex; flex-wrap: wrap; gap: 6px; }',
    '.pill { cursor: pointer; padding: 5px 10px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.12); background: rgba(255,255,255,0.04); color: #c4cedf; font-size: 11.5px; font-weight: 600; transition: all 0.14s ease; }',
    '.pill:hover { border-color: rgba(255,255,255,0.3); color: #fff; }',
    '.pill.active { background: #2563eb; border-color: #3b82f6; color: #fff; }',
    '.preview-box { position: relative; min-height: 300px; max-height: 380px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.1); display: flex; align-items: center; justify-content: center; overflow: hidden; padding: 14px; }',
    '.bg-dark { background: radial-gradient(circle at center, #222a3a 0%, #10141d 100%); }',
    '.bg-checker { background-color: #1f2430; background-image: linear-gradient(45deg, #2a3142 25%, transparent 25%), linear-gradient(-45deg, #2a3142 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #2a3142 75%), linear-gradient(-45deg, transparent 75%, #2a3142 75%); background-size: 20px 20px; background-position: 0 0, 0 10px, 10px -10px, -10px 0px; }',
    '.bg-warm { background: radial-gradient(circle at center, #33271e 0%, #17120e 100%); }',
    '.preview-media { max-width: 100%; max-height: 340px; object-fit: contain; border-radius: 8px; }',
    '.preview-empty { text-align: center; color: #8c9ab2; font-size: 12.5px; line-height: 1.7; max-width: 420px; }',
    '.preview-url { margin-top: 6px; font-family: Consolas, monospace; font-size: 11px; color: #64748b; word-break: break-all; }',
    '.emo-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 8px; }',
    '.emo-card { cursor: pointer; padding: 8px 10px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.1); background: rgba(255,255,255,0.03); color: #d8e0ec; font-size: 12px; text-align: center; transition: all 0.14s ease; }',
    '.emo-card:hover { background: rgba(255,255,255,0.08); }',
    '.emo-card.active { background: rgba(37,99,235,0.24); border-color: #3b82f6; color: #fff; font-weight: 700; }',
    '.settings-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 14px; }',
    '.card { background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.1); border-radius: 10px; padding: 14px 16px; display: flex; flex-direction: column; gap: 12px; }',
    '.card-title { font-size: 13.5px; font-weight: 700; color: #e8eef7; padding-bottom: 8px; border-bottom: 1px solid rgba(255,255,255,0.08); }',
    '.row { display: flex; align-items: center; justify-content: space-between; gap: 12px; font-size: 12.5px; color: #cfd8e6; }',
    '.row-sub { font-size: 11px; color: #8391a8; margin-top: 2px; }',
    '.range-wrap { display: flex; flex-direction: column; gap: 6px; }',
    'input[type="range"] { width: 100%; accent-color: #3b82f6; cursor: pointer; }',
    'input[type="text"] { width: 100%; padding: 8px 10px; border-radius: 7px; border: 1px solid rgba(255,255,255,0.14); background: #0e121a; color: #f3f5f8; font-size: 12.5px; outline: none; }',
    'input[type="text"]:focus { border-color: #3b82f6; }',
    '.switch { position: relative; width: 40px; height: 22px; flex-shrink: 0; }',
    '.switch input { opacity: 0; width: 0; height: 0; }',
    '.slider { position: absolute; inset: 0; cursor: pointer; background: #334155; border-radius: 999px; transition: 0.2s; }',
    '.slider::before { content: ""; position: absolute; width: 16px; height: 16px; left: 3px; top: 3px; background: #fff; border-radius: 50%; transition: 0.2s; }',
    '.switch input:checked + .slider { background: #2563eb; }',
    '.switch input:checked + .slider::before { transform: translateX(18px); }',
    '.btn { cursor: pointer; padding: 7px 14px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.14); background: rgba(255,255,255,0.06); color: #edf2f8; font-size: 12px; font-weight: 600; transition: all 0.15s ease; }',
    '.btn:hover { background: rgba(255,255,255,0.12); }',
    '.btn-primary { background: #2563eb; border-color: #3b82f6; color: #fff; }',
    '.btn-primary:hover { background: #1d4ed8; }',
    '.btn-danger { background: rgba(225,29,72,0.18); border-color: rgba(225,29,72,0.5); color: #fecdd3; }',
    '.btn-danger:hover { background: rgba(225,29,72,0.32); }',
    '.toast { padding: 8px 12px; border-radius: 8px; background: rgba(16,185,129,0.16); border: 1px solid rgba(16,185,129,0.45); color: #a7f3d0; font-size: 12px; }',
    '@media (max-width: 720px) { .diff-layout { grid-template-columns: 1fr; } .char-list { flex-direction: row; overflow-x: auto; max-height: none; } .char-btn { width: auto; white-space: nowrap; } }'
  ].join('\n');

  function openSettingsModal() {
    const hw = getHostWin();
    const hd = hw.document;
    if (!hd || !hd.body) return;

    const existing = hd.getElementById(MODAL_HOST_ID);
    if (existing) existing.remove();

    const host = hd.createElement('div');
    host.id = MODAL_HOST_ID;
    const shadow = host.attachShadow({ mode: 'open' });
    hd.body.appendChild(host);

    const adapter = getAdapter(hw);
    const mediaCfg = loadMediaConfig(adapter);
    const presets = adapter.presetCharacters || {};
    const charNames = Array.from(new Set(
      Object.keys(presets).concat(Object.keys(mediaCfg.characters || {}))
    ));

    const ui = {
      tab: 'diffs', // diffs | playback | assets
      charName: charNames[0] || '',
      outfitKey: '默认服装',
      emoKey: 'breath',
      mediaMode: 'video', // video | sprite | avatar
      bgMode: 'dark', // dark | checker | warm
      prefs: loadPrefs(),
      muted: isSoundMuted(),
      assetBase: mediaCfg.assetBaseUrl || adapter.defaultAssetBaseUrl || '',
      toast: ''
    };

    function getPack(charName, outfitKey) {
      const p = presets[charName] || {};
      if (outfitKey && outfitKey !== '默认服装' && p.outfits && p.outfits[outfitKey]) {
        return p.outfits[outfitKey];
      }
      return p;
    }

    function resolvePreviewCandidate() {
      const pack = getPack(ui.charName, ui.outfitKey);
      const base = ui.assetBase || adapter.defaultAssetBaseUrl || '';
      let raw = '';
      if (ui.mediaMode === 'video') {
        raw = (pack.emotionVideos && pack.emotionVideos[ui.emoKey]) || pack.dynamicVideo || '';
      } else if (ui.mediaMode === 'sprite') {
        raw = (pack.emotionSprites && pack.emotionSprites[ui.emoKey]) || pack.sprite || '';
      } else {
        raw = (pack.emotionAvatars && pack.emotionAvatars[ui.emoKey]) || pack.avatar || '';
      }
      return { raw: raw, url: resolveUrl(raw, base) };
    }

    function closeModal() {
      host.remove();
    }

    function renderDiffsTab() {
      if (!charNames.length) {
        return '<div class="card"><div class="preview-empty">当前适配器尚未配置 presetCharacters 角色差分包。<br/>你可以在 adapters/*.js 中配置角色立绘、动态 WebM 与多服装差分后再次打开查看。</div></div>';
      }
      const curPreset = presets[ui.charName] || {};
      const outfitKeys = ['默认服装'].concat(Object.keys(curPreset.outfits || {}));
      if (!outfitKeys.includes(ui.outfitKey)) ui.outfitKey = '默认服装';

      const charListHtml = charNames.map(function (name) {
        const color = (adapter.avatarColors && adapter.avatarColors[name]) || (presets[name] && presets[name].color) || '#3b82f6';
        const tag = (adapter.circleTags && adapter.circleTags[name]) || '';
        return '<button type="button" class="char-btn ' + (ui.charName === name ? 'active' : '') + '" data-char="' + escHtml(name) + '">' +
          '<span style="display:inline-flex;align-items:center;gap:8px;"><span class="char-dot" style="background:' + escHtml(color) + '"></span><span>' + escHtml(name) + '</span></span>' +
          (tag ? '<span class="char-tag">' + escHtml(tag) + '</span>' : '') +
          '</button>';
      }).join('');

      const outfitPills = outfitKeys.map(function (k) {
        return '<button type="button" class="pill ' + (ui.outfitKey === k ? 'active' : '') + '" data-outfit="' + escHtml(k) + '">' + escHtml(k) + '</button>';
      }).join('');

      const modePills = [
        { k: 'video', l: '动态 WebM' },
        { k: 'sprite', l: '静态立绘' },
        { k: 'avatar', l: '表情头像' }
      ].map(function (m) {
        return '<button type="button" class="pill ' + (ui.mediaMode === m.k ? 'active' : '') + '" data-mode="' + m.k + '">' + m.l + '</button>';
      }).join('');

      const bgPills = [
        { k: 'dark', l: '深色' },
        { k: 'checker', l: '透明格' },
        { k: 'warm', l: '暖调' }
      ].map(function (b) {
        return '<button type="button" class="pill ' + (ui.bgMode === b.k ? 'active' : '') + '" data-bg="' + b.k + '">' + b.l + '</button>';
      }).join('');

      const cand = resolvePreviewCandidate();
      let mediaHtml = '';
      if (!cand.url) {
        mediaHtml = '<div class="preview-empty">该角色「' + escHtml(ui.outfitKey) + ' · ' + escHtml(ui.emoKey) + '」暂未配置此类型资源。<br/>可切换上方「动态 WebM / 静态立绘 / 表情头像」查看其他可用差分。</div>';
      } else if (ui.mediaMode === 'video' && /\.webm(\?|$)/i.test(cand.url)) {
        mediaHtml = '<video class="preview-media" src="' + escHtml(cand.url) + '" autoplay loop muted playsinline id="diffMediaEl"></video>';
      } else {
        mediaHtml = '<img class="preview-media" src="' + escHtml(cand.url) + '" alt="' + escHtml(ui.charName) + '" id="diffMediaEl" />';
      }

      const emoGridHtml = EMO_LIST.map(function (e) {
        return '<button type="button" class="emo-card ' + (ui.emoKey === e.key ? 'active' : '') + '" data-emo="' + e.key + '">' + escHtml(e.label) + '</button>';
      }).join('');

      return '<div class="diff-layout">' +
        '<div class="char-list">' + charListHtml + '</div>' +
        '<div class="stage-panel">' +
          '<div class="toolbar">' +
            '<div class="pill-group">' + outfitPills + '</div>' +
            '<div class="pill-group">' + modePills + '</div>' +
          '</div>' +
          '<div class="preview-box bg-' + ui.bgMode + '" id="diffPreviewBox">' + mediaHtml + '</div>' +
          '<div class="toolbar">' +
            '<span style="font-size:11.5px;color:#8c9ab2;">当前路径：<span style="font-family:Consolas,monospace;color:#cbd5e1;">' + escHtml(cand.raw || '未配置') + '</span></span>' +
            '<div class="pill-group">' + bgPills + '</div>' +
          '</div>' +
          '<div class="emo-grid">' + emoGridHtml + '</div>' +
        '</div>' +
      '</div>';
    }

    function renderPlaybackTab() {
      const p = ui.prefs;
      return '<div class="settings-grid">' +
        '<div class="card">' +
          '<div class="card-title">打字机与自动播放节奏</div>' +
          '<div class="range-wrap">' +
            '<div class="row"><span>打字机出字速度</span><strong>' + p.typeSpeedMs + ' ms/字</strong></div>' +
            '<input type="range" min="10" max="100" step="2" value="' + p.typeSpeedMs + '" data-pref="typeSpeedMs" />' +
            '<div class="row-sub">数值越小越快（默认 36ms；标点停顿自动按比例缩放）</div>' +
          '</div>' +
          '<div class="range-wrap">' +
            '<div class="row"><span>自动播放停顿间隔</span><strong>' + p.autoDelayMs + ' ms</strong></div>' +
            '<input type="range" min="600" max="4500" step="100" value="' + p.autoDelayMs + '" data-pref="autoDelayMs" />' +
            '<div class="row-sub">开启自动播放后，每句打完字等待进入下一句的毫秒数</div>' +
          '</div>' +
          '<div class="row"><div><div>默认开启自动播放</div><div class="row-sub">进入全屏舞台时自动开始连播</div></div><label class="switch"><input type="checkbox" data-pref="defaultAutoPlay" ' + (p.defaultAutoPlay ? 'checked' : '') + ' /><span class="slider"></span></label></div>' +
          '<div class="row"><div><div>播完自动关闭舞台</div><div class="row-sub">最后一句结束 2.2 秒后自动返回聊天气泡</div></div><label class="switch"><input type="checkbox" data-pref="autoClose" ' + (p.autoClose ? 'checked' : '') + ' /><span class="slider"></span></label></div>' +
        '</div>' +
        '<div class="card">' +
          '<div class="card-title">音效与缓存性能</div>' +
          '<div class="row"><div><div>剧场合成音效与白噪音</div><div class="row-sub">Web Audio 打字机音高、镜头震动音与场景底噪</div></div><label class="switch"><input type="checkbox" data-pref="soundOn" ' + (!ui.muted ? 'checked' : '') + ' /><span class="slider"></span></label></div>' +
          '<div class="row"><div><div>进场前预加载立绘背景</div><div class="row-sub">先缓存本场资产再开播，避免演出中途闪白</div></div><label class="switch"><input type="checkbox" data-pref="preloadBeforePlay" ' + (p.preloadBeforePlay ? 'checked' : '') + ' /><span class="slider"></span></label></div>' +
          '<div class="row"><div><div>本地持久化缓存（Cache Storage）</div><div class="row-sub">将远端动态立绘与背景缓存在浏览器本地，二次秒开</div></div><label class="switch"><input type="checkbox" data-pref="localCache" ' + (p.localCache ? 'checked' : '') + ' /><span class="slider"></span></label></div>' +
          '<div style="display:flex;gap:8px;margin-top:4px;">' +
            '<button type="button" class="btn btn-danger" data-action="clear-cache">清空本地缓存</button>' +
            '<button type="button" class="btn" data-action="reset-prefs">恢复默认节奏</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    }

    function renderAssetsTab() {
      return '<div class="card">' +
        '<div class="card-title">图床与适配器信息</div>' +
        '<div class="row-sub">当前适配器 ID：<strong>' + escHtml(adapter.id || 'generic') + '</strong> ｜ 已注册角色：<strong>' + charNames.length + '</strong> ｜ 背景池：<strong>' + ((adapter.backdrops && adapter.backdrops.length) || 0) + '</strong></div>' +
        '<div style="display:flex;flex-direction:column;gap:6px;margin-top:4px;">' +
          '<label style="font-size:12px;color:#cfd8e6;">自定义静态资源基址（assetBaseUrl，留空则使用适配器默认值）</label>' +
          '<input type="text" id="inpAssetBase" value="' + escHtml(ui.assetBase) + '" placeholder="例如：https://testingcf.jsdelivr.net/gh/Nuroverm/..." />' +
        '</div>' +
        '<div style="display:flex;gap:8px;margin-top:6px;">' +
          '<button type="button" class="btn btn-primary" data-action="save-base">保存并热更新所有小剧场</button>' +
          '<button type="button" class="btn" data-action="reset-base">恢复适配器默认基址</button>' +
        '</div>' +
      '</div>';
    }

    function render() {
      const content = ui.tab === 'diffs' ? renderDiffsTab() : (ui.tab === 'playback' ? renderPlaybackTab() : renderAssetsTab());
      shadow.innerHTML =
        '<style>' + MODAL_CSS + '</style>' +
        '<div class="backdrop" data-action="backdrop">' +
          '<div class="dialog" role="dialog" aria-label="小剧场与差分设置">' +
            '<div class="head">' +
              '<div class="title"><span>✨</span><span>小剧场与差分设置</span></div>' +
              '<div class="tabs">' +
                '<button type="button" class="tab ' + (ui.tab === 'diffs' ? 'active' : '') + '" data-tab="diffs">角色差分鉴赏</button>' +
                '<button type="button" class="tab ' + (ui.tab === 'playback' ? 'active' : '') + '" data-tab="playback">播放与音效设置</button>' +
                '<button type="button" class="tab ' + (ui.tab === 'assets' ? 'active' : '') + '" data-tab="assets">资产与高级</button>' +
              '</div>' +
              '<button type="button" class="close-btn" data-action="close" title="关闭">×</button>' +
            '</div>' +
            '<div class="body">' +
              (ui.toast ? '<div class="toast" style="margin-bottom:12px;">' + escHtml(ui.toast) + '</div>' : '') +
              content +
            '</div>' +
          '</div>' +
        '</div>';

      // 处理媒体加载失败时的友好兜底提示
      const mediaEl = shadow.getElementById('diffMediaEl');
      if (mediaEl) {
        mediaEl.addEventListener('error', function () {
          const box = shadow.getElementById('diffPreviewBox');
          const cand = resolvePreviewCandidate();
          if (box) {
            box.innerHTML = '<div class="preview-empty">资源未能加载（可能尚未上传至图床或该服装无此表情差分）。<div class="preview-url">' + escHtml(cand.url) + '</div></div>';
          }
        });
      }

      shadow.querySelector('[data-action="close"]')?.addEventListener('click', closeModal);
      shadow.querySelector('[data-action="backdrop"]')?.addEventListener('click', function (e) {
        if (e.target === e.currentTarget) closeModal();
      });
      shadow.querySelectorAll('[data-tab]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          ui.tab = btn.getAttribute('data-tab') || 'diffs';
          ui.toast = '';
          render();
        });
      });
      shadow.querySelectorAll('[data-char]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          ui.charName = btn.getAttribute('data-char') || '';
          ui.outfitKey = '默认服装';
          render();
        });
      });
      shadow.querySelectorAll('[data-outfit]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          ui.outfitKey = btn.getAttribute('data-outfit') || '默认服装';
          render();
        });
      });
      shadow.querySelectorAll('[data-mode]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          ui.mediaMode = btn.getAttribute('data-mode') || 'video';
          render();
        });
      });
      shadow.querySelectorAll('[data-bg]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          ui.bgMode = btn.getAttribute('data-bg') || 'dark';
          render();
        });
      });
      shadow.querySelectorAll('[data-emo]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          ui.emoKey = btn.getAttribute('data-emo') || 'breath';
          render();
        });
      });

      shadow.querySelectorAll('[data-pref]').forEach(function (el) {
        el.addEventListener('change', function () {
          const key = el.getAttribute('data-pref');
          if (key === 'soundOn') {
            ui.muted = !el.checked;
            setSoundMuted(ui.muted);
          } else if (el.type === 'checkbox') {
            ui.prefs[key] = !!el.checked;
            savePrefs(ui.prefs);
          } else {
            ui.prefs[key] = Number(el.value);
            savePrefs(ui.prefs);
          }
          emitSync(hw, adapter);
          ui.toast = '播放设置已实时保存并同步至所有小剧场。';
          render();
        });
      });

      shadow.querySelector('[data-action="clear-cache"]')?.addEventListener('click', function () {
        try { if (typeof caches !== 'undefined') caches.delete('ws-theater-assets-v1'); } catch (_) {}
        emitSync(hw, adapter);
        ui.toast = '已清空本地 Cache Storage 缓存。';
        render();
      });
      shadow.querySelector('[data-action="reset-prefs"]')?.addEventListener('click', function () {
        ui.prefs = { autoClose: true, localCache: true, typeSpeedMs: 36, autoDelayMs: 1650, defaultAutoPlay: false, preloadBeforePlay: true };
        savePrefs(ui.prefs);
        ui.muted = false;
        setSoundMuted(false);
        emitSync(hw, adapter);
        ui.toast = '已恢复默认播放节奏与音效设置。';
        render();
      });
      shadow.querySelector('[data-action="save-base"]')?.addEventListener('click', function () {
        const inp = shadow.getElementById('inpAssetBase');
        const nextBase = inp ? inp.value.trim().replace(/\/+$/, '') : '';
        ui.assetBase = nextBase;
        const cfg = loadMediaConfig(adapter);
        cfg.assetBaseUrl = nextBase;
        saveMediaConfig(adapter, cfg);
        emitSync(hw, adapter);
        ui.toast = '资产基址已保存并同步生效。';
        render();
      });
      shadow.querySelector('[data-action="reset-base"]')?.addEventListener('click', function () {
        ui.assetBase = adapter.defaultAssetBaseUrl || '';
        const cfg = loadMediaConfig(adapter);
        delete cfg.assetBaseUrl;
        saveMediaConfig(adapter, cfg);
        emitSync(hw, adapter);
        ui.toast = '已恢复适配器默认资产基址。';
        render();
      });
    }

    render();
  }

  function mountWandEntry() {
    const hw = getHostWin();
    const hd = hw.document;
    if (!hd || !hd.body) return;

    // 记录最新适配器，供顶层魔法棒随时打开查看当前卡的差分
    if (window.__THEATER_ADAPTER__) {
      hw.__ST_THEATER_LAST_ADAPTER__ = window.__THEATER_ADAPTER__;
    }
    hw.__ST_THEATER_WAND_OPEN__ = openSettingsModal;

    function injectIntoExtensionsMenu() {
      const menu = hd.getElementById('extensionsMenu') || hd.querySelector('#extensionsMenu');
      if (!menu) return false;
      if (hd.getElementById(WAND_ITEM_ID)) return true;

      const item = hd.createElement('div');
      item.id = WAND_ITEM_ID;
      item.className = 'list-group-item flex-container flexGap5 interactable';
      item.setAttribute('tabindex', '0');
      item.innerHTML =
        '<i class="fa-solid fa-masks-theater extensionsMenuExtensionButton"></i>' +
        '<span>小剧场与差分设置</span>';
      item.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        try { menu.style.display = 'none'; } catch (_) {}
        if (typeof hw.__ST_THEATER_WAND_OPEN__ === 'function') hw.__ST_THEATER_WAND_OPEN__();
      });
      menu.appendChild(item);
      return true;
    }

    // 绑定小剧场按钮旁边的快捷设置按钮（楼层双保险）
    const inlineGearBtn = document.getElementById('wandSettingsQuickBtn');
    if (inlineGearBtn && !inlineGearBtn.__stWandBound) {
      inlineGearBtn.__stWandBound = true;
      inlineGearBtn.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        openSettingsModal();
      });
    }

    injectIntoExtensionsMenu();

    // 独立预览页无酒馆输入框时，右上角挂载模拟魔法棒入口
    const isStandalonePreview = hw === window && !hd.getElementById('send_form') && !hd.getElementById('extensionsMenuButton');
    if (isStandalonePreview) {
      if (!hd.getElementById(FALLBACK_BTN_ID)) {
        const btn = hd.createElement('button');
        btn.id = FALLBACK_BTN_ID;
        btn.type = 'button';
        btn.textContent = '✨ 魔法棒 · 小剧场与差分设置';
        btn.style.cssText =
          'position:fixed;top:14px;right:16px;z-index:2147482000;cursor:pointer;padding:8px 14px;' +
          'border-radius:999px;border:1px solid rgba(59,130,246,0.55);background:rgba(20,25,35,0.92);' +
          'color:#eef2f7;font-size:12.5px;font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,0.35);';
        btn.addEventListener('click', function () {
          if (typeof hw.__ST_THEATER_WAND_OPEN__ === 'function') hw.__ST_THEATER_WAND_OPEN__();
        });
        hd.body.appendChild(btn);
      }
      return;
    }

    // 每次点击魔法棒按钮时补注（防止酒馆动态清空/重建 #extensionsMenu）
    if (!hw.__ST_THEATER_WAND_CLICK_HOOK__) {
      hw.__ST_THEATER_WAND_CLICK_HOOK__ = true;
      hd.addEventListener('click', function (ev) {
        const t = ev && ev.target;
        if (t && t.closest && t.closest('#extensionsMenuButton')) {
          setTimeout(injectIntoExtensionsMenu, 0);
          setTimeout(injectIntoExtensionsMenu, 60);
        }
      }, true);
    }

    // 宿主延迟渲染 #extensionsMenu 时监听挂载（单例守护）
    if (!hw.__ST_THEATER_WAND_OBSERVER__) {
      const obs = new hw.MutationObserver(function () {
        injectIntoExtensionsMenu();
      });
      obs.observe(hd.body, { childList: true, subtree: true });
      hw.__ST_THEATER_WAND_OBSERVER__ = obs;
    }
  }

  mountWandEntry();
})();
