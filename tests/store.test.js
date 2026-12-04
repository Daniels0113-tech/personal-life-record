const { test } = require('node:test');
const assert = require('node:assert');
const { createApp } = require('./helpers');

const KEY = 'life-record-data-v1';

test('首次打开生成完整默认数据结构', (t) => {
  const app = createApp();
  t.after(() => app.close());
  const s = app.DB.state;
  assert.equal(s.version, 1);
  assert.deepEqual(s.tasks, []);
  assert.deepEqual(s.memos, []);
  assert.deepEqual(s.media.ideas, []);
  assert.deepEqual(s.dev.projects, []);
  assert.deepEqual(s.consulting, []);
  assert.deepEqual(s.fitness.weeklyPlan.mon, []);
  assert.deepEqual(s.diet.daily, []);
  assert.deepEqual(s.games.wishlist, []);
  assert.equal(s.settings.theme, 'light');
  assert.equal(s.settings.planMode, 'keep');
  assert.ok(app.window.localStorage.getItem(KEY), '默认数据应写入 localStorage');
});

test('数据保存后重新打开仍然存在', (t) => {
  const app = createApp();
  t.after(() => app.close());
  app.DB.state.tasks.push({
    id: 'task-1', text: '写周报', priority: 'high', done: false, createdAt: app.U.nowISO()
  });
  app.DB.state.memos.push({ id: 'memo-1', text: '买牛奶', createdAt: app.U.nowISO() });
  app.DB.save();

  const raw = app.window.localStorage.getItem(KEY);
  const app2 = createApp({ seed: raw });
  t.after(() => app2.close());

  assert.equal(app2.DB.state.tasks.length, 1);
  assert.equal(app2.DB.state.tasks[0].text, '写周报');
  assert.equal(app2.DB.state.memos.length, 1);
});

test('每日重置模式跨天首次打开清空待办', (t) => {
  const seed = {
    version: 1,
    settings: { planMode: 'reset', lastResetDate: '2020-01-01' },
    tasks: [
      { id: 'a', text: '旧任务A', priority: 'medium', done: false, createdAt: '2020-01-01T00:00:00.000Z' },
      { id: 'b', text: '旧任务B', priority: 'low', done: true, createdAt: '2020-01-01T00:00:00.000Z' }
    ]
  };
  const app = createApp({ seed });
  t.after(() => app.close());
  assert.equal(app.DB.state.tasks.length, 0);
  assert.equal(app.DB.state.settings.lastResetDate, app.U.todayStr());
});

test('跨天保留模式不清空待办', (t) => {
  const seed = {
    version: 1,
    settings: { planMode: 'keep', lastResetDate: '2020-01-01' },
    tasks: [{ id: 'a', text: '保留任务', priority: 'medium', done: false, createdAt: '2020-01-01T00:00:00.000Z' }]
  };
  const app = createApp({ seed });
  t.after(() => app.close());
  assert.equal(app.DB.state.tasks.length, 1);
});

test('数据校验拒绝非法结构', (t) => {
  const app = createApp();
  t.after(() => app.close());

  assert.equal(app.DB.validate(null).ok, false);
  assert.equal(app.DB.validate({ version: 2 }).ok, false);
  assert.equal(app.DB.validate({ version: 1 }).ok, false);

  const broken = JSON.parse(JSON.stringify(app.DB.state));
  delete broken.games;
  const result = app.DB.validate(broken);
  assert.equal(result.ok, false);
  assert.match(result.message, /games/);
});

test('导出内容可被重新导入且数据一致', (t) => {
  const app = createApp();
  t.after(() => app.close());

  app.DB.state.tasks.push({
    id: 't1', text: '导出任务', priority: 'high', done: true, createdAt: app.U.nowISO()
  });
  app.DB.state.games.playing.push({ id: 'g1', name: '塞尔达', progress: 40 });
  app.DB.save();

  const text = app.DB.serialize();
  const parsed = JSON.parse(text);
  assert.equal(parsed.version, 1);
  assert.ok(parsed.exportedAt, '导出内容应带导出时间');

  const imported = app.DB.parseImport(text);
  assert.equal(imported.ok, true);
  assert.equal(imported.data.tasks.length, 1);
  assert.equal(imported.data.games.playing[0].progress, 40);

  const app2 = createApp();
  t.after(() => app2.close());
  app2.DB.applyImport(imported.data);
  const app3 = createApp({ seed: app2.window.localStorage.getItem(KEY) });
  t.after(() => app3.close());
  assert.equal(app3.DB.state.tasks[0].text, '导出任务');
});

test('导入拒绝损坏文件', (t) => {
  const app = createApp();
  t.after(() => app.close());

  const badJson = app.DB.parseImport('{ not json');
  assert.equal(badJson.ok, false);
  assert.match(badJson.message, /JSON/);

  const badVersion = app.DB.parseImport(JSON.stringify({ version: 9 }));
  assert.equal(badVersion.ok, false);
  assert.match(badVersion.message, /版本/);
});

test('清空数据恢复默认状态', (t) => {
  const app = createApp();
  t.after(() => app.close());
  app.DB.state.tasks.push({ id: 'x', text: 'x', priority: 'low', done: false, createdAt: app.U.nowISO() });
  app.DB.save();

  app.DB.reset();
  assert.equal(app.DB.state.tasks.length, 0);
  assert.equal(app.DB.state.version, 1);
});

test('stats 正确统计各模块条数', (t) => {
  const app = createApp();
  t.after(() => app.close());
  app.DB.state.tasks.push(
    { id: '1', text: 'a', priority: 'low', done: false, createdAt: app.U.nowISO() },
    { id: '2', text: 'b', priority: 'low', done: false, createdAt: app.U.nowISO() }
  );
  app.DB.state.memos.push({ id: '3', text: 'm', createdAt: app.U.nowISO() });
  app.DB.save();

  const stats = app.DB.stats();
  assert.equal(stats.total, 3);
  const tasksRow = stats.detail.find((d) => d.label === '今日待办');
  assert.equal(tasksRow.count, 2);
  assert.ok(stats.lastSavedAt, '应记录最近保存时间');
});