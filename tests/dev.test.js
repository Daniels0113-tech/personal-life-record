const { test } = require('node:test');
const assert = require('node:assert');
const { createApp } = require('./helpers');

function seed(overrides) {
  return Object.assign({
    version: 1,
    settings: { theme: 'light', planMode: 'keep', lastResetDate: '2026-12-05' },
    dev: { projects: [], workItems: [], logs: [] }
  }, overrides || {});
}

function project(id, name, status, milestones) {
  return { id: id, name: name, status: status || 'active', milestones: milestones || [] };
}

function workItem(id, title, type, status) {
  return {
    id: id,
    title: title,
    type: type || 'feature',
    description: '',
    status: status || 'todo',
    createdAt: '2026-12-05T08:00:00.000Z'
  };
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
  const app = createApp({ seed: seed({ dev: { projects: [project('p1', '项目A')], workItems: [], logs: [] } }) });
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
  const app = createApp({ seed: seed({ dev: { projects: [project('p1', '项目A')], workItems: [], logs: [] } }) });
  t.after(() => app.close());
  app.Router.go('dev');

  const sel = app.$('[data-action="project-status"]');
  sel.value = 'paused';
  sel.dispatchEvent(new app.window.Event('change', { bubbles: true }));

  assert.equal(app.DB.state.dev.projects[0].status, 'paused');
  assert.equal(app.DB.state.dev.projects[0].name, '项目A');
});

test('删除项目需确认', async (t) => {
  const app = createApp({ seed: seed({ dev: { projects: [project('p1', '项目A')], workItems: [], logs: [] } }) });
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

test('新增工作项默认为功能类型并渲染卡片', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('dev');

  app.click(app.$('[data-action="open-work"]'));
  assert.ok(app.$('#work-title'), '应弹出新增工作项窗口');
  app.$('#work-title').value = '支持导出报表';
  app.$('#work-desc').value = '导出 CSV 和 PDF';
  app.click(app.$('[data-role="ok"]'));

  assert.equal(app.DB.state.dev.workItems.length, 1);
  const item = app.DB.state.dev.workItems[0];
  assert.equal(item.type, 'feature');
  assert.equal(item.status, 'todo');
  assert.equal(item.description, '导出 CSV 和 PDF');
  assert.ok(app.$('.work-title'), '应渲染工作项卡片');
  assert.ok(app.$('#view').textContent.includes('支持导出报表'));
  assert.ok(app.$('#view').textContent.includes('功能'));
});

test('缺少标题的工作项不会保存', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('dev');

  app.click(app.$('[data-action="open-work"]'));
  app.$('#work-title').value = '   ';
  app.click(app.$('[data-role="ok"]'));

  assert.equal(app.DB.state.dev.workItems.length, 0);
  assert.ok(app.$('#modal-root .modal'));
});

test('按类型筛选工作项', (t) => {
  const app = createApp({
    seed: seed({
      dev: {
        projects: [],
        workItems: [
          workItem('w1', '新增导出功能', 'feature'),
          workItem('w2', '导出按钮崩溃', 'bug'),
          workItem('w3', '优化查询性能', 'tech')
        ],
        logs: []
      }
    })
  });
  t.after(() => app.close());
  app.Router.go('dev');

  app.click(app.$('[data-action="work-filter"][data-filter="bug"]'));
  assert.ok(app.$('#view').textContent.includes('导出按钮崩溃'));
  assert.ok(!app.$('#view').textContent.includes('新增导出功能'));
  assert.ok(!app.$('#view').textContent.includes('优化查询性能'));

  app.click(app.$('[data-action="work-filter"][data-filter="all"]'));
  assert.ok(app.$('#view').textContent.includes('新增导出功能'));
  assert.ok(app.$('#view').textContent.includes('优化查询性能'));
});

test('编辑工作项名称和类型', (t) => {
  const app = createApp({
    seed: seed({ dev: { projects: [], workItems: [workItem('w1', '旧标题', 'feature')], logs: [] } })
  });
  t.after(() => app.close());
  app.Router.go('dev');

  app.click(app.$('[data-action="edit-work"][data-id="w1"]'));
  assert.equal(app.$('#work-title').value, '旧标题');
  app.$('#work-title').value = '新标题';
  app.$('#work-type').value = 'requirement';
  app.click(app.$('[data-role="ok"]'));

  const item = app.DB.state.dev.workItems[0];
  assert.equal(item.title, '新标题');
  assert.equal(item.type, 'requirement');
  assert.ok(app.$('#view').textContent.includes('需求'));
});

test('切换工作项状态', (t) => {
  const app = createApp({
    seed: seed({ dev: { projects: [], workItems: [workItem('w1', '任务A', 'feature')], logs: [] } })
  });
  t.after(() => app.close());
  app.Router.go('dev');

  const sel = app.$('[data-action="work-status"][data-id="w1"]');
  sel.value = 'doing';
  sel.dispatchEvent(new app.window.Event('change', { bubbles: true }));

  assert.equal(app.DB.state.dev.workItems[0].status, 'doing');
});

test('删除工作项需确认', async (t) => {
  const app = createApp({
    seed: seed({ dev: { projects: [], workItems: [workItem('w1', '任务A', 'feature')], logs: [] } })
  });
  t.after(() => app.close());
  app.Router.go('dev');

  app.UI.confirm = () => Promise.resolve(false);
  app.click(app.$('[data-action="del-work"][data-id="w1"]'));
  await app.flush();
  assert.equal(app.DB.state.dev.workItems.length, 1);

  app.UI.confirm = () => Promise.resolve(true);
  app.click(app.$('[data-action="del-work"][data-id="w1"]'));
  await app.flush();
  assert.equal(app.DB.state.dev.workItems.length, 0);
});

test('新增开发日志并按日期展示', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('dev');

  app.click(app.$('[data-action="open-log"]'));
  assert.ok(app.$('#log-content'), '应弹出写日志窗口');
  app.$('#log-date').value = '2026-12-04';
  app.$('#log-content').value = '完成了工作项模块';
  app.click(app.$('[data-role="ok"]'));

  assert.equal(app.DB.state.dev.logs.length, 1);
  assert.equal(app.DB.state.dev.logs[0].date, '2026-12-04');
  assert.ok(app.$('#view').textContent.includes('完成了工作项模块'));
  assert.ok(app.$('#view').textContent.includes('2026-12-04'));
});

test('开发日志缺少内容时不保存', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('dev');

  app.click(app.$('[data-action="open-log"]'));
  app.$('#log-content').value = '   ';
  app.click(app.$('[data-role="ok"]'));

  assert.equal(app.DB.state.dev.logs.length, 0);
});

test('删除开发日志需确认', async (t) => {
  const app = createApp({
    seed: seed({
      dev: {
        projects: [],
        workItems: [],
        logs: [{
          id: 'l1', date: '2026-12-05', content: '今天的记录',
          createdAt: '2026-12-05T08:00:00.000Z'
        }]
      }
    })
  });
  t.after(() => app.close());
  app.Router.go('dev');

  app.UI.confirm = () => Promise.resolve(true);
  app.click(app.$('[data-action="del-log"][data-id="l1"]'));
  await app.flush();
  assert.equal(app.DB.state.dev.logs.length, 0);
});

test('旧版代码片段自动迁移为技术问题工作项', (t) => {
  const app = createApp({
    seed: seed({
      dev: {
        projects: [],
        snippets: [{
          id: 's1', title: '防抖函数', language: 'JavaScript', code: 'function debounce() {}',
          createdAt: '2026-12-05T08:00:00.000Z'
        }]
      }
    })
  });
  t.after(() => app.close());
  app.Router.go('dev');

  assert.equal(app.DB.state.dev.workItems.length, 1);
  const item = app.DB.state.dev.workItems[0];
  assert.equal(item.title, '防抖函数');
  assert.equal(item.type, 'tech');
  assert.equal(item.status, 'todo');
  assert.ok(item.description.includes('语言：JavaScript'));
  assert.ok(item.description.includes('function debounce'));
  assert.ok(app.$('#view').textContent.includes('技术问题'));
});