const { test } = require('node:test');
const assert = require('node:assert');
const { createApp } = require('./helpers');

function seed(overrides) {
  return Object.assign({
    version: 1,
    settings: { theme: 'light', planMode: 'keep', lastResetDate: '2026-12-05' },
    dev: { projects: [], snippets: [] }
  }, overrides || {});
}

function project(id, name, status, milestones) {
  return { id: id, name: name, status: status || 'active', milestones: milestones || [] };
}

test('新建项目后自动选中并显示详情', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('dev');

  app.click(app.$('[data-action="open-project"]'));
  assert.ok(app.$('#project-name'), '应弹出新建项目窗口');
  app.$('#project-name').value = '生活记录应用';
  app.click(app.$('[data-role="ok"]'));

  assert.equal(app.DB.state.dev.projects.length, 1);
  assert.equal(app.DB.state.dev.projects[0].name, '生活记录应用');
  assert.ok(app.$('.project-item.active'), '新项目应为选中状态');
  assert.ok(app.$('#view').textContent.includes('生活记录应用'));
});

test('空项目名不会创建', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('dev');

  app.click(app.$('[data-action="open-project"]'));
  app.$('#project-name').value = '  ';
  app.click(app.$('[data-role="ok"]'));
  assert.equal(app.DB.state.dev.projects.length, 0);
  assert.ok(app.$('#modal-root .modal'));
});

test('添加里程碑并勾选后进度自动计算', (t) => {
  const app = createApp({ seed: seed({ dev: { projects: [project('p1', '项目A')], snippets: [] } }) });
  t.after(() => app.close());
  app.Router.go('dev');

  app.click(app.$('[data-action="open-milestone"]'));
  app.$('#milestone-title').value = '完成 PRD';
  app.click(app.$('[data-role="ok"]'));

  app.click(app.$('[data-action="open-milestone"]'));
  app.$('#milestone-title').value = '搭建骨架';
  app.click(app.$('[data-role="ok"]'));

  assert.equal(app.DB.state.dev.projects[0].milestones.length, 2);
  assert.ok(app.$('#view').textContent.includes('0 / 2'));

  const cb = app.$('[data-action="toggle-milestone"]');
  cb.checked = true;
  cb.dispatchEvent(new app.window.Event('change', { bubbles: true }));

  assert.equal(app.DB.state.dev.projects[0].milestones[0].done, true);
  assert.ok(app.$('#view').textContent.includes('50%'));
});

test('切换项目状态', (t) => {
  const app = createApp({ seed: seed({ dev: { projects: [project('p1', '项目A')], snippets: [] } }) });
  t.after(() => app.close());
  app.Router.go('dev');

  const sel = app.$('[data-action="project-status"]');
  sel.value = 'paused';
  sel.dispatchEvent(new app.window.Event('change', { bubbles: true }));

  assert.equal(app.DB.state.dev.projects[0].status, 'paused');
  assert.equal(app.DB.state.dev.projects[0].name, '项目A');
});

test('删除项目需确认', async (t) => {
  const app = createApp({ seed: seed({ dev: { projects: [project('p1', '项目A')], snippets: [] } }) });
  t.after(() => app.close());
  app.Router.go('dev');

  app.UI.confirm = () => Promise.resolve(false);
  app.click(app.$('[data-action="del-project"]'));
  await app.flush();
  assert.equal(app.DB.state.dev.projects.length, 1);

  app.UI.confirm = () => Promise.resolve(true);
  app.click(app.$('[data-action="del-project"]'));
  await app.flush();
  assert.equal(app.DB.state.dev.projects.length, 0);
});

test('新增代码片段、展开与复制', async (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('dev');

  app.click(app.$('[data-action="open-snippet"]'));
  const title = app.$('#snippet-title');
  assert.ok(title, '应打开新增片段弹窗');

  title.value = '防抖函数';
  app.$('#snippet-lang').value = 'JavaScript';
  app.$('#snippet-code').value = 'function debounce() {}';
  app.click(app.$('[data-role="ok"]'));

  assert.equal(app.DB.state.dev.snippets.length, 1);
  assert.equal(app.DB.state.dev.snippets[0].language, 'JavaScript');
  assert.ok(app.$('.snippet-card'), '应渲染片段卡片');

  app.click(app.$('[data-action="toggle-snippet"]'));
  assert.ok(app.$('.snippet-card').classList.contains('expanded'));

  let copied = '';
  Object.defineProperty(app.window.navigator, 'clipboard', {
    configurable: true,
    value: { writeText: (text) => { copied = text; return Promise.resolve(); } }
  });
  app.click(app.$('[data-action="copy-snippet"]'));
  await app.flush();
  assert.equal(copied, 'function debounce() {}');
});

test('新增片段缺少内容时不保存', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('dev');

  app.click(app.$('[data-action="open-snippet"]'));
  app.$('#snippet-title').value = '只有标题';
  app.click(app.$('[data-role="ok"]'));

  assert.equal(app.DB.state.dev.snippets.length, 0);
});

test('删除代码片段需确认', async (t) => {
  const app = createApp({
    seed: seed({
      dev: {
        projects: [],
        snippets: [{
          id: 's1', title: '片段A', language: 'Python', code: 'print(1)',
          createdAt: '2026-12-05T08:00:00.000Z'
        }]
      }
    })
  });
  t.after(() => app.close());
  app.Router.go('dev');

  app.UI.confirm = () => Promise.resolve(true);
  app.click(app.$('[data-action="del-snippet"]'));
  await app.flush();
  assert.equal(app.DB.state.dev.snippets.length, 0);
});