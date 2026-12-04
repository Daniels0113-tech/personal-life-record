const { test } = require('node:test');
const assert = require('node:assert');
const { createApp } = require('./helpers');

test('导航渲染 9 个模块与 5 个分组', (t) => {
  const app = createApp();
  t.after(() => app.close());
  assert.equal(app.$$('.nav-item').length, 9);
  assert.equal(app.$$('.nav-group').length, 5);
  const labels = app.$$('.nav-item').map((el) => el.textContent.trim());
  ['首页总览', '今日计划', '自媒体', '开发工作', '咨询工作',
    '健身计划', '饮食计划', '游戏娱乐', '数据与设置'].forEach((label) => {
    assert.ok(labels.includes(label), '缺少导航项：' + label);
  });
});

test('默认进入首页总览', (t) => {
  const app = createApp();
  t.after(() => app.close());
  assert.equal(app.$('#page-title').textContent, '首页总览');
  assert.ok(app.$('#today').textContent.length > 0, '应显示今日日期');
});

test('点击导航切换模块并更新 hash', (t) => {
  const app = createApp();
  t.after(() => app.close());

  const mediaBtn = app.$$('.nav-item').find((el) => el.textContent.includes('自媒体'));
  app.click(mediaBtn);

  assert.equal(app.$('#page-title').textContent, '自媒体');
  assert.equal(app.window.location.hash, '#/media');
  const active = app.$('.nav-item.active');
  assert.ok(active && active.textContent.includes('自媒体'));
});

test('Router.go 可切换任意模块', (t) => {
  const app = createApp();
  t.after(() => app.close());

  app.Router.go('dev');
  assert.equal(app.$('#page-title').textContent, '开发工作');

  app.Router.go('settings');
  assert.equal(app.$('#page-title').textContent, '数据与设置');
});

test('未知路由回退到首页', (t) => {
  const app = createApp({ hash: '/not-exist' });
  t.after(() => app.close());
  assert.equal(app.$('#page-title').textContent, '首页总览');
});

test('主题从数据中恢复', (t) => {
  const seed = { version: 1, settings: { theme: 'dark', planMode: 'keep', lastResetDate: '2026-12-05' } };
  const app = createApp({ seed });
  t.after(() => app.close());
  assert.equal(app.document.documentElement.getAttribute('data-theme'), 'dark');
});