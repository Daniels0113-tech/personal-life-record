const { test } = require('node:test');
const assert = require('node:assert');
const { createApp } = require('./helpers');

test('9 个模块均可正常渲染', (t) => {
  const app = createApp();
  t.after(() => app.close());

  const modules = ['home', 'plan', 'media', 'dev', 'consulting', 'fitness', 'diet', 'games', 'settings'];
  const titles = new Set();
  modules.forEach((key) => {
    app.Router.go(key);
    const title = app.$('#page-title').textContent;
    assert.ok(title.length > 0, key + ' 应有标题');
    assert.ok(app.$('#view').innerHTML.length > 0, key + ' 应有内容');
    titles.add(title);
  });
  assert.equal(titles.size, 9, '9 个模块标题应各不相同');
});

test('刷新后停留在当前模块', (t) => {
  const app = createApp({ hash: '/games' });
  t.after(() => app.close());
  assert.equal(app.$('#page-title').textContent, '游戏娱乐');
});

test('模块数据变化后首页摘要同步更新', (t) => {
  const app = createApp();
  t.after(() => app.close());

  app.Router.go('consulting');
  app.click(app.$('[data-action="open-consult"]'));
  app.$('#consult-client').value = '王女士';
  app.$('#consult-issue').value = '预算规划';
  app.click(app.$('[data-role="ok"]'));

  app.Router.go('media');
  app.click(app.$('[data-action="open-idea"]'));
  app.$('#idea-title').value = '新选题';
  app.$('#idea-platform').value = '公众号';
  app.click(app.$('[data-role="ok"]'));

  app.Router.go('games');
  app.click(app.$('[data-action="open-wish"]'));
  app.$('#wish-name').value = '新游戏';
  app.click(app.$('[data-role="ok"]'));
  app.click(app.$('[data-action="start-playing"]'));

  app.Router.go('home');
  const text = app.$('#view').textContent.replace(/\s+/g, ' ');
  assert.ok(text.includes('待处理 1'), '咨询摘要应同步');
  assert.ok(text.includes('待写 1'), '自媒体摘要应同步');
  assert.ok(text.includes('新游戏'), '游戏摘要应同步');
});

test('待办数据在今日计划与首页保持一致', (t) => {
  const app = createApp();
  t.after(() => app.close());

  app.Router.go('plan');
  app.click(app.$('[data-action="open-add"]'));
  app.$('#task-text').value = '跨模块任务';
  app.click(app.$('[data-role="ok"]'));

  app.Router.go('home');
  assert.ok(app.$('#view').textContent.includes('跨模块任务'));
  assert.equal(app.$('#home-percent').textContent, '0%');

  const cb = app.$('[data-action="toggle-task"]');
  cb.checked = true;
  cb.dispatchEvent(new app.window.Event('change', { bubbles: true }));
  assert.equal(app.$('#home-percent').textContent, '100%');
});

test('数据刷新后仍保留（模拟关闭重开）', (t) => {
  const app = createApp();
  t.after(() => app.close());

  app.DB.state.tasks.push({
    id: 't1', text: '持久化任务', priority: 'high', done: false, createdAt: new Date().toISOString()
  });
  app.DB.state.games.playing.push({ id: 'g1', name: '持久化游戏', progress: 25 });
  app.DB.save();

  const raw = app.window.localStorage.getItem('life-record-data-v1');
  const app2 = createApp({ seed: raw });
  t.after(() => app2.close());

  assert.equal(app2.DB.state.tasks[0].text, '持久化任务');
  app2.Router.go('games');
  assert.ok(app2.$('#view').textContent.includes('持久化游戏'));
});