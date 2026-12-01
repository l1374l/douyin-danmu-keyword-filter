// ==UserScript==
// @name         抖音弹幕关键词屏蔽
// @namespace    local.douyin.danmu-keyword-filter
// @version      1.2.1
// @homepageURL  https://github.com/liuye1374/douyin-danmu-keyword-filter
// @updateURL    https://raw.githubusercontent.com/liuye1374/douyin-danmu-keyword-filter/main/douyin-danmu-keyword-filter.user.js
// @downloadURL  https://raw.githubusercontent.com/liuye1374/douyin-danmu-keyword-filter/main/douyin-danmu-keyword-filter.user.js
// @description  按关键词、整条内容或重复内容隐藏抖音网页版视频中的弹幕。
// @match        https://www.douyin.com/*
// @match        https://douyin.com/*
// @run-at       document-start
// @noframes
// @grant        GM_addStyle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_addValueChangeListener
// @grant        GM_registerMenuCommand
// ==/UserScript==

(() => {
  'use strict';

  const settingsKey = 'danmu-keyword-settings';
  const itemSelector = '[data-danmu-id]';
  // 《抖音优化》用 .basePlayerContainer .danmu 定位视频弹幕层。
  const playerSelector = '.basePlayerContainer, .danmu, #sliderVideo, [data-e2e="feed-active-video"]';
  const excludedSelector = '[data-e2e="danmaku-container"], [data-e2e="feed-live"], [data-e2e="living-container"], #DanmakuLayout';
  const hiddenAttribute = 'data-dy-danmu-keyword-hidden';
  const hiddenSelector = `[${hiddenAttribute}]`;
  const candidateSelector = `${itemSelector}, ${hiddenSelector}`;
  const settingsId = 'dy-danmu-keyword-settings';

  // 保留弹幕元素的尺寸与动画，让播放器照常管理弹幕轨道。
  const filterStyle = GM_addStyle(`
    ${hiddenSelector}, ${hiddenSelector} * {
      visibility: hidden !important;
      pointer-events: none !important;
    }
  `);

  let settings;
  let keywords = [];
  let exactMatches = new Set();
  let repeatMatches = [];

  const observer = new MutationObserver((records) => {
    const items = new Set();
    for (const { target, addedNodes } of records) {
      const element = target.nodeType === Node.ELEMENT_NODE ? target : target.parentElement;
      const item = element?.closest(candidateSelector);
      if (item) items.add(item);

      for (const node of addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE || !node.isConnected) continue;
        if (node.matches(candidateSelector)) items.add(node);
        for (const child of node.querySelectorAll(candidateSelector)) items.add(child);
      }
    }
    for (const item of items) {
      if (item.isConnected) updateItem(item);
    }
  });

  function normalize(text) {
    return text.normalize('NFKC').toLowerCase();
  }

  function parseRules(text, separator = /[\n\r]/u) {
    return new Set(text.split(separator).map((rule) => normalize(rule).trim()).filter(Boolean));
  }

  function updateItem(item) {
    let blocked = false;
    if (item.matches(itemSelector) && item.closest(playerSelector) && !item.closest(excludedSelector)) {
      const text = normalize((item.querySelector('.danMuText') ?? item).textContent);
      const fullText = text.trim();
      blocked = exactMatches.has(fullText)
        || keywords.some((keyword) => text.includes(keyword))
        || repeatMatches.some((rule) => fullText.startsWith(rule)
          && fullText.length % rule.length === 0
          && fullText === rule.repeat(fullText.length / rule.length));
    }
    item.toggleAttribute(hiddenAttribute, blocked);
  }

  function applySettings(value) {
    settings = {
      enabled: value?.enabled !== false,
      keywords: typeof value?.keywords === 'string' ? value.keywords : '',
      exactMatches: typeof value?.exactMatches === 'string' ? value.exactMatches : '',
      repeatMatches: typeof value?.repeatMatches === 'string' ? value.repeatMatches : '',
    };
    keywords = settings.enabled ? [...parseRules(settings.keywords, /[\n\r,，、;；]/u)] : [];
    exactMatches = settings.enabled ? parseRules(settings.exactMatches) : new Set();
    repeatMatches = settings.enabled ? [...parseRules(settings.repeatMatches)] : [];

    observer.disconnect();
    const hasRules = keywords.length > 0 || exactMatches.size > 0 || repeatMatches.length > 0;
    filterStyle.media = hasRules ? 'all' : 'not all';
    if (!hasRules) {
      document.querySelectorAll(hiddenSelector).forEach((item) => item.removeAttribute(hiddenAttribute));
      return;
    }

    document.querySelectorAll(candidateSelector).forEach(updateItem);
    observer.observe(document, {
      subtree: true,
      childList: true,
      characterData: true,
      attributeFilter: ['data-danmu-id'],
    });
  }

  function openSettings() {
    if (document.getElementById(settingsId)) return;

    const host = document.createElement('div');
    host.id = settingsId;
    const shadow = host.attachShadow({ mode: 'open' });
    const style = new CSSStyleSheet();
    style.replaceSync(`
      dialog {
        box-sizing: border-box; width: min(400px, calc(100vw - 32px)); padding: 22px;
        border: 1px solid #d1d5db; border-radius: 12px; color-scheme: light dark;
        background: Canvas; color: CanvasText; font: 15px/1.45 system-ui, sans-serif;
        box-shadow: 0 12px 36px #0004;
      }
      dialog::backdrop { background: #0007; }
      h2 { margin: 0 0 14px; font-size: 19px; }
      label { display: block; margin: 10px 0 6px; }
      input { margin: 0 6px 0 0; }
      textarea {
        box-sizing: border-box; width: 100%; min-height: 5em; resize: vertical;
        padding: 8px; border: 1px solid #8c939e; border-radius: 6px; font: inherit;
      }
      footer { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; }
      button {
        padding: 6px 14px; border: 1px solid #8c939e; border-radius: 6px;
        background: ButtonFace; color: ButtonText; font: inherit; cursor: pointer;
      }
      button[type="submit"] { background: #2454cd; color: #fff; border-color: #2454cd; }
    `);
    shadow.adoptedStyleSheets = [style];

    const dialog = document.createElement('dialog');
    dialog.setAttribute('aria-labelledby', 'title');
    const form = document.createElement('form');
    const title = document.createElement('h2');
    title.id = 'title';
    title.textContent = '弹幕关键词屏蔽';

    const toggleLabel = document.createElement('label');
    const enabled = document.createElement('input');
    enabled.type = 'checkbox';
    enabled.checked = settings.enabled;
    toggleLabel.append(enabled, '启用关键词屏蔽');

    const keywordsLabel = document.createElement('label');
    keywordsLabel.htmlFor = 'keywords';
    keywordsLabel.textContent = '包含关键词（每行一个，可用逗号分隔）';
    const input = document.createElement('textarea');
    input.id = 'keywords';
    input.autofocus = true;
    input.spellcheck = false;
    input.value = settings.keywords;

    const exactLabel = document.createElement('label');
    exactLabel.htmlFor = 'exact-matches';
    exactLabel.textContent = '精准屏蔽（整条弹幕匹配，每行一条）';
    const exactInput = document.createElement('textarea');
    exactInput.id = 'exact-matches';
    exactInput.spellcheck = false;
    exactInput.value = settings.exactMatches;

    const repeatLabel = document.createElement('label');
    repeatLabel.htmlFor = 'repeat-matches';
    repeatLabel.textContent = '重复屏蔽（每行一项，整条由该项连续出现一次或多次组成）';
    const repeatInput = document.createElement('textarea');
    repeatInput.id = 'repeat-matches';
    repeatInput.spellcheck = false;
    repeatInput.placeholder = '接\n？';
    repeatInput.value = settings.repeatMatches;

    const actions = document.createElement('footer');
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = '取消';
    const save = document.createElement('button');
    save.type = 'submit';
    save.textContent = '保存';
    actions.append(cancel, save);

    form.append(title, toggleLabel, keywordsLabel, input, exactLabel, exactInput, repeatLabel, repeatInput, actions);
    dialog.append(form);
    shadow.append(dialog);
    (document.body ?? document.documentElement).append(host);

    cancel.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => host.remove(), { once: true });
    dialog.addEventListener('keydown', (event) => event.stopPropagation());
    dialog.addEventListener('keyup', (event) => event.stopPropagation());
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const value = {
        enabled: enabled.checked,
        keywords: input.value,
        exactMatches: exactInput.value,
        repeatMatches: repeatInput.value,
      };
      GM_setValue(settingsKey, value);
      applySettings(value);
      dialog.close();
    });
    dialog.showModal();
  }

  applySettings(GM_getValue(settingsKey));
  GM_addValueChangeListener(settingsKey, (_key, _oldValue, value, remote) => {
    if (remote) applySettings(value);
  });
  GM_registerMenuCommand('设置弹幕屏蔽关键词', openSettings);
})();
