(function () {
  'use strict';

  // 通用纯正则小剧场适配器（独立运行，零外部状态依赖）
  window.__THEATER_ADAPTER__ = {
    id: 'generic',
    storageKey: 'st_theater_gal_config_v1',
    globalVarKey: 'st_theater_media_config_v1',
    syncEvent: 'st:theater-media-updated',
    themeTokens: {
      '--sz-blue': '#2563eb',
      '--sz-blue-light': '#3b82f6',
      '--sz-blue-soft': '#eff6ff',
      '--qq-blue': '#0ea5e9',
      '--wood': '#64748b',
      '--wood-bg': '#f8fafc',
      '--tea': '#d97706',
      '--leaf': '#059669',
      '--purple': '#7c3aed',
      '--danger': '#e11d48',
      '--ink': '#0f172a',
      '--muted': '#64748b',
      '--line': '#e2e8f0',
      '--card': '#ffffff'
    },
    avatarColors: {},
    circleTags: {},
    presetCharacters: {}
  };
})();
