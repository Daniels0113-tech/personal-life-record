const { test } = require('node:test');
const assert = require('node:assert');
const { createApp } = require('./helpers');

function seed(consulting) {
  return {
    version: 1,
    settings: { theme: 'light', planMode: 'keep', lastResetDate: '2026-12-05' },
    consulting: consulting || []
  };
}

function consult(id, client, issue, status, records) {
  return {
    id: id,
    client: client,
    issue: issue,
    status: status || 'pending',
    createdAt: '2026-12-05T08:00:00.000Z',
    updatedAt: '2026-12-05T08:00:00.000Z',
    records: records || []
  };
}

test('新增咨询默认待处理', (t) => {
  const app = createApp({ seed: seed([]) });
  t.after(() => app.close());
  app.Router.go('consulting');

  app.click(app.$('[data-action="open-consult"]'));
  assert.ok(app.$('#consult-client'), '应弹出新增咨询窗口');
  app.$('#consult-client').value = '张先生';
  app.$('#consult-issue').value = '系统选型建议';
  app.click(app.$('[data-role="ok"]'));

  assert.equal(app.DB.state.consulting.length, 1);
  assert.equal(app.DB.state.consulting[0].status, 'pending');
  assert.ok(app.$('#view').textContent.includes('张先生'));
  assert.ok(app.$('#view').textContent.includes('待处理'));
});

test('缺少客户或问题时不新增', (t) => {
  const app = createApp({ seed: seed([]) });
  t.after(() => app.close());
  app.Router.go('consulting');

  app.click(app.$('[data-action="open-consult"]'));
  app.$('#consult-client').value = '张先生';
  app.$('#consult-issue').value = '   ';
  app.click(app.$('[data-role="ok"]'));
  assert.equal(app.DB.state.consulting.length, 0);
  assert.ok(app.$('#modal-root .modal'));
});

test('按状态筛选咨询项', (t) => {
  const app = createApp({
    seed: seed([
      consult('c1', '客户A', '问题A', 'pending'),
      consult('c2', '客户B', '问题B', 'processing'),
      consult('c3', '客户C', '问题C', 'resolved')
    ])
  });
  t.after(() => app.close());
  app.Router.go('consulting');

  assert.equal(app.$$('.consult-card').length, 3);

  app.click(app.$('[data-filter="resolved"]'));
  assert.equal(app.$$('.consult-card').length, 1);
  assert.ok(app.$('.consult-card').textContent.includes('客户C'));

  app.click(app.$('[data-filter="pending"]'));
  assert.equal(app.$$('.consult-card').length, 1);
  assert.ok(app.$('.consult-card').textContent.includes('客户A'));
});

test('切换咨询状态', (t) => {
  const app = createApp({ seed: seed([consult('c1', '客户A', '问题A', 'pending')]) });
  t.after(() => app.close());
  app.Router.go('consulting');

  app.click(app.$('[data-action="expand"]'));
  app.click(app.$('[data-action="set-status"][data-status="processing"]'));

  assert.equal(app.DB.state.consulting[0].status, 'processing');
  assert.ok(app.$('#view').textContent.includes('处理中'));
});

test('展开后追加咨询记录并显示时间线', (t) => {
  const app = createApp({ seed: seed([consult('c1', '客户A', '问题A', 'pending')]) });
  t.after(() => app.close());
  app.Router.go('consulting');

  app.click(app.$('[data-action="expand"]'));
  assert.ok(app.$('[data-action="open-record"]'), '展开后应出现追加记录按钮');

  app.click(app.$('[data-action="open-record"]'));
  assert.ok(app.$('#record-text'), '应弹出追加记录窗口');
  app.$('#record-text').value = '已电话沟通，等待方案';
  app.click(app.$('[data-role="ok"]'));

  assert.equal(app.DB.state.consulting[0].records.length, 1);
  assert.equal(app.DB.state.consulting[0].records[0].content, '已电话沟通，等待方案');
  assert.ok(app.DB.state.consulting[0].records[0].time, '记录应带时间戳');
  assert.ok(app.$('.timeline'), '应渲染时间线');
  assert.ok(app.$('#view').textContent.includes('已电话沟通，等待方案'));
});

test('空记录内容不会追加', (t) => {
  const app = createApp({ seed: seed([consult('c1', '客户A', '问题A')]) });
  t.after(() => app.close());
  app.Router.go('consulting');

  app.click(app.$('[data-action="expand"]'));
  app.click(app.$('[data-action="open-record"]'));
  app.$('#record-text').value = '   ';
  app.click(app.$('[data-role="ok"]'));
  assert.equal(app.DB.state.consulting[0].records.length, 0);
});

test('删除咨询项需确认', async (t) => {
  const app = createApp({ seed: seed([consult('c1', '客户A', '问题A')]) });
  t.after(() => app.close());
  app.Router.go('consulting');

  app.UI.confirm = () => Promise.resolve(false);
  app.click(app.$('[data-action="del-consult"]'));
  await app.flush();
  assert.equal(app.DB.state.consulting.length, 1);

  app.UI.confirm = () => Promise.resolve(true);
  app.click(app.$('[data-action="del-consult"]'));
  await app.flush();
  assert.equal(app.DB.state.consulting.length, 0);
});

test('筛选无结果时显示空状态', (t) => {
  const app = createApp({ seed: seed([consult('c1', '客户A', '问题A', 'pending')]) });
  t.after(() => app.close());
  app.Router.go('consulting');

  app.click(app.$('[data-filter="resolved"]'));
  assert.equal(app.$$('.consult-card').length, 0);
  assert.ok(app.$('#view').textContent.includes('暂无咨询事项'));
});