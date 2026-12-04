/* 测试环境：用 jsdom 加载真实前端脚本 */
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const ROOT = path.resolve(__dirname, '..');

const SCRIPTS = [
  'js/utils.js',
  'js/store.js',
  'js/ui.js',
  'js/router.js',
  'js/modules/home.js',
  'js/modules/plan.js',
  'js/modules/media.js',
  'js/modules/dev.js',
  'js/modules/consulting.js',
  'js/modules/fitness.js',
  'js/modules/diet.js',
  'js/modules/games.js',
  'js/modules/settings.js',
  'js/app.js'
];

const HTML = `<!DOCTYPE html>
<html lang="zh-CN" data-theme="light">
<head><title>测试</title></head>
<body>
  <div class="layout">
    <aside class="sidebar"><nav class="nav" id="nav"></nav></aside>
    <main class="main">
      <header class="topbar">
        <div><h1 id="page-title"></h1><p id="page-subtitle"></p></div>
        <div id="today"></div>
      </header>
      <section id="view"></section>
    </main>
  </div>
  <div id="modal-root"></div>
  <div id="toast-root"></div>
</body>
</html>`;

function createApp(options = {}) {
  const url = 'http://localhost/' + (options.hash ? '#' + options.hash : '');
  const dom = new JSDOM(HTML, {
    url,
    runScripts: 'outside-only',
    pretendToBeVisual: true
  });
  const window = dom.window;

  window.localStorage.clear();
  if (options.seed !== undefined) {
    const value = typeof options.seed === 'string' ? options.seed : JSON.stringify(options.seed);
    window.localStorage.setItem('life-record-data-v1', value);
  }

  SCRIPTS.forEach((file) => {
    window.eval(fs.readFileSync(path.join(ROOT, file), 'utf8'));
  });

  window.App.init();

  return {
    dom,
    window,
    document: window.document,
    App: window.App,
    DB: window.DB,
    U: window.U,
    UI: window.UI,
    Router: window.Router,
    $: (sel) => window.document.querySelector(sel),
    $$: (sel) => Array.from(window.document.querySelectorAll(sel)),
    click: (el) => {
      el.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true }));
    },
    pressEnter: (el) => {
      el.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    },
    flush: () => new Promise((resolve) => window.setTimeout(resolve, 0)),
    close: () => window.close()
  };
}

module.exports = { createApp, ROOT, SCRIPTS };