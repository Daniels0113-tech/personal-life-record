const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { createApp, ROOT, SCRIPTS } = require('./helpers');

const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

test('前端代码不发起任何网络请求', () => {
  const forbidden = [/\bfetch\s*\(/, /XMLHttpRequest/, /WebSocket/, /sendBeacon/];
  SCRIPTS.forEach((file) => {
    const src = read(file);
    forbidden.forEach((re) => {
      assert.ok(!re.test(src), file + ' 不应包含网络请求 API：' + re);
    });
  });
});

test('index.html 不引用外部资源且使用经典脚本', () => {
  const html = read('index.html');
  assert.ok(!/https?:\/\//.test(html), '不应引用外部 URL');
  assert.ok(!/type="module"/.test(html), 'file:// 下不能使用 ES Module');
  assert.equal((html.match(/<script src="js\/modules\//g) || []).length, 9, '应引入 9 个模块脚本');
  ['css/base.css', 'css/components.css', 'css/modules.css'].forEach((css) => {
    assert.ok(html.includes(css), '缺少样式文件：' + css);
  });
});

test('所有模块都包含危险操作确认逻辑', () => {
  ['home', 'plan', 'media', 'dev', 'consulting', 'fitness', 'diet', 'games', 'settings']
    .forEach((m) => {
      const src = read('js/modules/' + m + '.js');
      assert.ok(src.includes('UI.confirm('), m + ' 模块应包含二次确认');
    });
});

test('深色主题下所有模块可正常渲染', (t) => {
  const app = createApp({
    seed: {
      version: 1,
      settings: { theme: 'dark', planMode: 'keep', lastResetDate: '2026-12-05' }
    }
  });
  t.after(() => app.close());

  ['home', 'plan', 'media', 'dev', 'consulting', 'fitness', 'diet', 'games', 'settings']
    .forEach((key) => {
      app.Router.go(key);
      assert.ok(app.$('#view').innerHTML.length > 0, key + ' 在深色主题下应渲染内容');
    });
  assert.equal(app.document.documentElement.getAttribute('data-theme'), 'dark');
});

test('所有用户输入渲染前都做 HTML 转义', () => {
  const app = createApp();
  app.Router.go('plan');
  app.click(app.$('[data-action="open-add"]'));
  app.$('#task-text').value = '<img src=x onerror=alert(1)>';
  app.click(app.$('[data-role="ok"]'));

  const text = app.$('.task-text').textContent;
  assert.equal(text, '<img src=x onerror=alert(1)>');
  assert.equal(app.$$('#view img').length, 0, '不应注入真实 HTML 元素');
  app.close();
});