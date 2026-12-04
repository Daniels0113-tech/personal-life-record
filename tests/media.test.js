const { test } = require('node:test');
const assert = require('node:assert');
const { createApp } = require('./helpers');

function seed(overrides) {
  return Object.assign({
    version: 1,
    settings: { theme: 'light', planMode: 'keep', lastResetDate: '2026-12-05' },
    media: { ideas: [], publishPlan: [] }
  }, overrides || {});
}

function idea(id, title, status) {
  return { id: id, title: title, platform: 'B站', status: status || 'todo', createdAt: '2026-12-05T08:00:00.000Z' };
}

test('新增选题默认进入待写状态', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('media');

  app.click(app.$('[data-action="open-idea"]'));
  assert.ok(app.$('#idea-title'), '应弹出新增选题窗口');
  app.$('#idea-title').value = '如何做时间管理';
  app.$('#idea-platform').value = 'B站';
  app.click(app.$('[data-role="ok"]'));

  assert.equal(app.DB.state.media.ideas.length, 1);
  assert.equal(app.DB.state.media.ideas[0].status, 'todo');
  assert.equal(app.DB.state.media.ideas[0].title, '如何做时间管理');
  assert.ok(app.$('#view').textContent.includes('如何做时间管理'));

  const raw = app.window.localStorage.getItem('life-record-data-v1');
  const app2 = createApp({ seed: raw });
  t.after(() => app2.close());
  assert.equal(app2.DB.state.media.ideas.length, 1);
});

test('选题从待写流转到草稿再到已发', (t) => {
  const app = createApp({ seed: seed({ media: { ideas: [idea('i1', '选题A', 'todo')], publishPlan: [] } }) });
  t.after(() => app.close());
  app.Router.go('media');

  app.click(app.$('[data-action="advance"]'));
  assert.equal(app.DB.state.media.ideas[0].status, 'draft');
  assert.ok(app.$('[data-action="advance"]').textContent.includes('标记已发'));

  app.click(app.$('[data-action="advance"]'));
  assert.equal(app.DB.state.media.ideas[0].status, 'published');
  assert.equal(app.$('[data-action="advance"]'), null);
  assert.ok(app.$('#view').textContent.includes('已发'));
});

test('删除选题需确认', async (t) => {
  const app = createApp({ seed: seed({ media: { ideas: [idea('i1', '选题A')], publishPlan: [] } }) });
  t.after(() => app.close());
  app.Router.go('media');

  app.UI.confirm = () => Promise.resolve(false);
  app.click(app.$('[data-action="del-idea"]'));
  await app.flush();
  assert.equal(app.DB.state.media.ideas.length, 1);

  app.UI.confirm = () => Promise.resolve(true);
  app.click(app.$('[data-action="del-idea"]'));
  await app.flush();
  assert.equal(app.DB.state.media.ideas.length, 0);
});

test('空标题不会新增选题', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('media');

  app.click(app.$('[data-action="open-idea"]'));
  app.$('#idea-title').value = '   ';
  app.click(app.$('[data-role="ok"]'));
  assert.equal(app.DB.state.media.ideas.length, 0);
  assert.ok(app.$('#modal-root .modal'), '校验失败时弹窗保持打开');
});

test('发文计划按日期排序并可切换已发状态', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('media');

  app.click(app.$('[data-action="open-plan"]'));
  app.$('#plan-date').value = '2026-12-10';
  app.$('#plan-platform').value = '公众号';
  app.$('#plan-title').value = '后发布';
  app.click(app.$('[data-role="ok"]'));

  app.click(app.$('[data-action="open-plan"]'));
  app.$('#plan-date').value = '2026-12-01';
  app.$('#plan-platform').value = 'B站';
  app.$('#plan-title').value = '先发布';
  app.click(app.$('[data-role="ok"]'));

  assert.equal(app.DB.state.media.publishPlan.length, 2);
  const titles = app.$$('.list-item').map((el) => el.textContent);
  assert.ok(titles[0].includes('先发布'));
  assert.ok(titles[1].includes('后发布'));

  app.click(app.$('[data-action="toggle-plan"]'));
  const toggled = app.DB.state.media.publishPlan.find((p) => p.title === '先发布');
  assert.equal(toggled.status, 'published');
  assert.ok(app.$('#view').textContent.includes('已发'));
});

test('发文计划缺少标题时拒绝新增', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('media');

  app.click(app.$('[data-action="open-plan"]'));
  app.$('#plan-title').value = '   ';
  app.click(app.$('[data-role="ok"]'));
  assert.equal(app.DB.state.media.publishPlan.length, 0);
});

test('删除发文计划需确认', async (t) => {
  const app = createApp({
    seed: seed({
      media: {
        ideas: [],
        publishPlan: [{ id: 'p1', date: '2026-12-10', platform: 'B站', title: '计划A', status: 'pending' }]
      }
    })
  });
  t.after(() => app.close());
  app.Router.go('media');

  app.UI.confirm = () => Promise.resolve(true);
  app.click(app.$('[data-action="del-plan"]'));
  await app.flush();
  assert.equal(app.DB.state.media.publishPlan.length, 0);
});