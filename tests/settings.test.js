const { test } = require('node:test');
const assert = require('node:assert');
const { createApp } = require('./helpers');

function seed(overrides) {
  return Object.assign({
    version: 1,
    settings: { theme: 'light', planMode: 'keep', lastResetDate: '2026-12-05' },
    tasks: [{ id: 't1', text: '原有任务', priority: 'medium', done: false, createdAt: '2026-12-05T08:00:00.000Z' }],
    memos: [{ id: 'm1', text: '原有备忘', createdAt: '2026-12-05T08:00:00.000Z' }]
  }, overrides || {});
}

test('导出备份生成日期命名的 JSON 文件', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('settings');

  app.window.URL.createObjectURL = () => 'blob:mock';
  app.window.URL.revokeObjectURL = () => {};
  let downloaded = null;
  app.window.HTMLAnchorElement.prototype.click = function () {
    downloaded = this.download;
  };

  app.click(app.$('[data-action="export"]'));

  assert.match(downloaded, /^life-backup-\d{4}-\d{2}-\d{2}\.json$/);
  assert.ok(app.$('#toast-root').textContent.includes('已导出'));
});

test('切换深浅主题并持久化', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('settings');

  app.click(app.$('[data-action="theme"][data-theme="dark"]'));
  assert.equal(app.DB.state.settings.theme, 'dark');
  assert.equal(app.document.documentElement.getAttribute('data-theme'), 'dark');

  const raw = app.window.localStorage.getItem('life-record-data-v1');
  const app2 = createApp({ seed: raw });
  t.after(() => app2.close());
  assert.equal(app2.document.documentElement.getAttribute('data-theme'), 'dark');

  app.click(app.$('[data-action="theme"][data-theme="light"]'));
  assert.equal(app.document.documentElement.getAttribute('data-theme'), 'light');
});

test('清空数据需二次确认：取消则保留', async (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('settings');

  app.UI.confirm = () => Promise.resolve(false);
  app.click(app.$('[data-action="clear"]'));
  await app.flush();

  assert.equal(app.DB.state.tasks.length, 1);
});

test('清空数据需二次确认：确认后恢复默认', async (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('settings');

  app.UI.confirm = () => Promise.resolve(true);
  app.click(app.$('[data-action="clear"]'));
  await app.flush();

  assert.equal(app.DB.state.tasks.length, 0);
  assert.equal(app.DB.state.memos.length, 0);
});

test('清空确认弹层要求输入指定文字', async (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('settings');

  const promise = app.UI.confirm({ title: '清空', requireText: '清空', danger: true });
  await app.flush();

  const ok = app.$('[data-role="ok"]');
  assert.equal(ok.disabled, true, '未输入确认文字前按钮不可用');

  const input = app.$('[data-role="confirm-text"]');
  input.value = '清空';
  input.dispatchEvent(new app.window.Event('input', { bubbles: true }));
  assert.equal(ok.disabled, false);

  app.click(ok);
  assert.equal(await promise, true);
});

test('导入备份覆盖现有数据并应用主题', async (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('settings');

  const backup = app.DB.defaults();
  backup.settings.theme = 'dark';
  backup.tasks.push({
    id: 'new', text: '导入的任务', priority: 'high', done: true,
    createdAt: '2026-12-05T08:00:00.000Z'
  });
  backup.consulting.push({
    id: 'c1', client: '客户X', issue: '问题X', status: 'pending',
    createdAt: '2026-12-05T08:00:00.000Z', updatedAt: '2026-12-05T08:00:00.000Z', records: []
  });
  const text = JSON.stringify(Object.assign({}, backup, { exportedAt: '2026-12-05T09:00:00.000Z' }));

  app.UI.confirm = () => Promise.resolve(true);
  const ok = await app.App.modules.settings.importText(text);
  await app.flush();

  assert.equal(ok, true);
  assert.equal(app.DB.state.tasks.length, 1);
  assert.equal(app.DB.state.tasks[0].text, '导入的任务');
  assert.equal(app.DB.state.consulting.length, 1);
  assert.equal(app.document.documentElement.getAttribute('data-theme'), 'dark');
});

test('导入损坏文件不破坏原数据', async (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('settings');

  const ok = await app.App.modules.settings.importText('{ not json');
  assert.equal(ok, false);
  assert.equal(app.DB.state.tasks.length, 1);
  assert.equal(app.DB.state.tasks[0].text, '原有任务');
});

test('导入结构不完整的数据被拒绝', async (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('settings');

  app.UI.confirm = () => Promise.resolve(true);
  const ok = await app.App.modules.settings.importText(JSON.stringify({ version: 1, tasks: [] }));
  assert.equal(ok, false);
  assert.equal(app.DB.state.tasks.length, 1);
});

test('设置页显示数据条数与最近保存时间', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('settings');

  const text = app.$('#view').textContent;
  assert.ok(text.includes('数据总条数'));
  assert.ok(text.includes('最近保存'));
  assert.ok(text.includes('本地存储'));
});