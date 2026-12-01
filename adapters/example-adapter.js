(function () {
  'use strict';

  /**
   * 构造单套服装的多表情媒体包（所有路径均相对于 defaultAssetBaseUrl）
   * 引擎按以下优先级自动降级：
   *   Live2D -> emotionVideos (透明 WebM) -> emotionSprites (差分 PNG) -> sprite (基础 PNG) -> 立牌兜底
   */
  function makeOutfitPack(fileId, outfitKey) {
    const prefix = 'outfits/' + fileId + '_' + outfitKey + '_';
    const emotions = ['breath', 'happy', 'shy', 'serious', 'surprised', 'sweat'];
    const emotionAvatars = {};
    const emotionVideos = {};
    const emotionSprites = {};
    emotions.forEach(function (emo) {
      emotionAvatars[emo] = 'avatars/' + fileId + '_' + outfitKey + '_' + emo + '.webp';
      emotionVideos[emo] = prefix + emo + '_alpha.webm';
      emotionSprites[emo] = prefix + emo + '.png';
    });
    return {
      avatar: emotionAvatars.breath,
      emotionAvatars: emotionAvatars,
      sprite: emotionSprites.breath,
      emotionSprites: emotionSprites,
      dynamicVideo: emotionVideos.breath,
      emotionVideos: emotionVideos
    };
  }

  function makeCharPreset(fileId, color, outfits) {
    return {
      color: color,
      avatar: 'avatars/' + fileId + '_default_breath.webp',
      sprite: 'sprites/' + fileId + '.png',
      dynamicVideo: 'dynamic_idle/' + fileId + '_breath_alpha.webm',
      emotionVideos: {
        breath: 'dynamic_idle/' + fileId + '_breath_alpha.webm'
      },
      outfits: outfits || {},
      scale: 1.0,
      offsetX: 0,
      offsetY: 0
    };
  }

  // 新角色卡专属适配器：仅替换以下配置即可零改引擎复用整套小剧场 × Galgame/Live2D 插件
  window.__THEATER_ADAPTER__ = {
    id: 'my-card-id',
    storageKey: 'my_card_theater_gal_config_v1',
    globalVarKey: 'my_card_media_config_v1',
    syncEvent: 'mycard:media-config-updated',
    // 线上图床 / GitHub Pages / testingcf.jsdelivr.net 基址（本地预览可在 preview.html 覆写）
    defaultAssetBaseUrl: 'https://testingcf.jsdelivr.net/gh/YOUR_USER/YOUR_REPO@main/assets',
    defaultBackdrop: 'backgrounds/bg_default.jpg',
    // 根据剧本关键词自动切换舞台背景
    backdrops: [
      { id: 'bg_night', file: 'backgrounds/bg_night.jpg', keywords: ['深夜', '夜色', '马灯', '铁道'] },
      { id: 'bg_day', file: 'backgrounds/bg_day.jpg', keywords: ['清晨', '上午', '营地', '渡口'] }
    ],
    // 主题 CSS 变量（会自动注入 :root 覆盖默认皮肤）
    themeTokens: {
      '--sz-blue': '#d8742f',
      '--sz-blue-light': '#f0a448',
      '--sz-blue-soft': '#241a13',
      '--wood': '#b8915c',
      '--wood-bg': '#19130f',
      '--danger': '#c4463d',
      '--ink': '#ede1cf',
      '--muted': '#9c8b76',
      '--line': '#3b2e23',
      '--card': '#1f1712'
    },
    avatarColors: {
      主角: '#d8742f',
      核心角色A: '#c4463d'
    },
    circleTags: {
      主角: '起事者',
      核心角色A: '宿敌 / 旧友'
    },
    presetCharacters: {
      核心角色A: makeCharPreset('01_charA', '#c4463d', {
        常服: makeOutfitPack('01_charA', '常服'),
        军装: makeOutfitPack('01_charA', '军装')
      })
    }
  };
})();
