const { test } = require('node:test');
const assert = require('node:assert');
const { createApp } = require('./helpers');

function localDate() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
}

function seedWithTasks(tasks) {
  return {
    version: 1,
    settings: { theme: 'light', planMode: 'keep', lastResetDate: localDate() },
    tasks: tasks
  };
}

function task(id, text, priority, done, extra) {
  return Object.assign({
    id: id,
    text: text,
    priority: priority || 'medium',
    done: !!done,
    date: '2026-12-05',
    startTime: '',
    endTime: '',
    note: '',
    createdAt: '2026-12-05T08:00:00.000Z'
  }, extra || {});
}

function openAdd(app) {
  app.click(app.$('[data-action="open-add"]'));
}

function submit(app) {
  app.click(app.$('[data-role="ok"]'));
}

test('通过弹窗添加计划并持久化全部字段', (t) => {
  const app = createApp();
  t.after(() => app.close());
  app.Router.go('plan');
  openAdd(app);

  assert.ok(app.$('#task-text'), '应弹出添加计划窗口');
  assert.equal(app.$('#task-date').value, localDate(), '日期默认今天');

  app.$('#task-text').value = '写周报';
  app.$('#task-date').value = '2026-12-06';
  app.$('#task-start').value = '09:00';
  app.$('#task-end').value = '10:30';
  app.$('#task-priority').value = 'high';
  app.$('#task-note').value = '包含本周数据';
  submit(app);

  assert.equal(app.DB.state.tasks.length, 1);
  const saved = app.DB.state.tasks[0];
  assert.equal(saved.text, '写周报');
  assert.equal(saved.date, '2026-12-06');
  assert.equal(saved.startTime, '09:00');
  assert.equal(saved.endTime, '10:30');
  assert.equal(saved.priority, 'high');
  assert.equal(saved.note, '包含本周数据');
  assert.equal(saved.done, false);
  assert.equal(app.$('#modal-root .modal'), null, '保存后弹窗关闭');

  const viewText = app.$('#view').textContent;
  assert.ok(viewText.includes('写周报'));
  assert.ok(viewText.includes('09:00 - 10:30'));
  assert.ok(viewText.includes('包含本周数据'));

  const raw = app.window.localStorage.getItem('life-record-data-v1');
  const app2 = createApp({ seed: raw });
  t.after(() => app2.close());
  assert.equal(app2.DB.state.tasks[0].date, '2026-12-06');
  assert.equal(app2.DB.state.tasks[0].startTime, '09:00');
  assert.equal(app2.DB.state.tasks[0].note, '包含本周数据');
});

test('事项名称必填', (t) => {
  const app = createApp();
  t.after(() => app.close());
  app.Router.go('plan');
  openAdd(app);

  app.$('#task-text').value = '   ';
  submit(app);

  assert.equal(app.DB.state.tasks.length, 0);
  assert.ok(app.$('#modal-root .modal'), '校验失败时弹窗保持打开');
});

test('结束时间不能早于开始时间', (t) => {
  const app = createApp();
  t.after(() => app.close());
  app.Router.go('plan');
  openAdd(app);

  app.$('#task-text').value = '时间冲突';
  app.$('#task-start').value = '10:00';
  app.$('#task-end').value = '09:00';
  submit(app);

  assert.equal(app.DB.state.tasks.length, 0);
  assert.ok(app.$('#modal-root .modal'));
});

test('取消弹窗不会新增计划', (t) => {
  const app = createApp();
  t.after(() => app.close());
  app.Router.go('plan');
  openAdd(app);

  app.$('#task-text').value = '不应保存';
  app.click(app.$('[data-role="cancel"]'));

  assert.equal(app.DB.state.tasks.length, 0);
  assert.equal(app.$('#modal-root .modal'), null);
});

test('勾选完成并取消勾选', (t) => {
  const app = createApp({ seed: seedWithTasks([task('a', '任务A', 'medium')]) });
  t.after(() => app.close());
  app.Router.go('plan');

  let cb = app.$('.task-check');
  cb.checked = true;
  cb.dispatchEvent(new app.window.Event('change', { bubbles: true }));

  assert.equal(app.DB.state.tasks[0].done, true);
  assert.ok(app.$('.task.done'), '完成后应有 done 样式');

  cb = app.$('.task-check');
  cb.checked = false;
  cb.dispatchEvent(new app.window.Event('change', { bubbles: true }));
  assert.equal(app.DB.state.tasks[0].done, false);
});

test('修改优先级立即保存', (t) => {
  const app = createApp({ seed: seedWithTasks([task('a', '任务A', 'medium')]) });
  t.after(() => app.close());
  app.Router.go('plan');

  const sel = app.$('[data-action="priority"]');
  sel.value = 'high';
  sel.dispatchEvent(new app.window.Event('change', { bubbles: true }));

  assert.equal(app.DB.state.tasks[0].priority, 'high');
  assert.ok(app.$('.prio').classList.contains('prio-high'));
});

test('点击文字打开编辑弹窗并保存修改', (t) => {
  const app = createApp({
    seed: seedWithTasks([
      task('a', '旧内容', 'medium', false, {
        date: '2026-12-05', startTime: '08:00', endTime: '09:00', note: '旧备注'
      })
    ])
  });
  t.after(() => app.close());
  app.Router.go('plan');

  app.click(app.$('.task-text'));
  assert.ok(app.$('#task-text'), '应打开编辑计划窗口');
  assert.equal(app.$('#task-text').value, '旧内容');
  assert.equal(app.$('#task-start').value, '08:00');
  assert.equal(app.$('#task-note').value, '旧备注');

  app.$('#task-text').value = '新内容';
  app.$('#task-note').value = '新备注';
  submit(app);

  assert.equal(app.DB.state.tasks[0].text, '新内容');
  assert.equal(app.DB.state.tasks[0].note, '新备注');
  assert.equal(app.$('#modal-root .modal'), null);
  assert.ok(app.$('#view').textContent.includes('新内容'));
});

test('编辑弹窗按 Esc 取消不保存', (t) => {
  const app = createApp({ seed: seedWithTasks([task('a', '旧内容', 'medium')]) });
  t.after(() => app.close());
  app.Router.go('plan');

  app.click(app.$('.task-text'));
  app.$('#task-text').value = '不应保存';
  app.document.dispatchEvent(new app.window.KeyboardEvent('keydown', { key: 'Escape' }));

  assert.equal(app.DB.state.tasks[0].text, '旧内容');
  assert.equal(app.$('#modal-root .modal'), null);
});

test('删除待办需二次确认：取消则保留', async (t) => {
  const app = createApp({ seed: seedWithTasks([task('a', '任务A', 'medium')]) });
  t.after(() => app.close());
  app.Router.go('plan');

  app.UI.confirm = () => Promise.resolve(false);
  app.click(app.$('[data-action="delete"]'));
  await app.flush();
  assert.equal(app.DB.state.tasks.length, 1);
});

test('删除待办需二次确认：确认则删除', async (t) => {
  const app = createApp({ seed: seedWithTasks([task('a', '任务A', 'medium')]) });
  t.after(() => app.close());
  app.Router.go('plan');

  app.UI.confirm = () => Promise.resolve(true);
  app.click(app.$('[data-action="delete"]'));
  await app.flush();

  assert.equal(app.DB.state.tasks.length, 0);
  assert.ok(app.$('#view').textContent.includes('今天还没有待办'));
});

test('切换每日重置模式并记录当天日期', (t) => {
  const app = createApp({ seed: seedWithTasks([]) });
  t.after(() => app.close());
  app.Router.go('plan');

  app.click(app.$('[data-mode="reset"]'));
  assert.equal(app.DB.state.settings.planMode, 'reset');
  assert.equal(app.DB.state.settings.lastResetDate, localDate());
  assert.ok(app.$('[data-mode="reset"]').classList.contains('active'));

  app.click(app.$('[data-mode="keep"]'));
  assert.equal(app.DB.state.settings.planMode, 'keep');
});

test('待办排序：未完成在前、高优先级在前', (t) => {
  const app = createApp({
    seed: seedWithTasks([
      task('1', '低优先级未完成', 'low'),
      task('2', '高优先级未完成', 'high'),
      task('3', '已完成高优先级', 'high', true),
      task('4', '中优先级未完成', 'medium')
    ])
  });
  t.after(() => app.close());
  app.Router.go('plan');

  const texts = app.$$('.task-text').map((el) => el.textContent.trim());
  assert.deepEqual(texts, [
    '高优先级未完成', '中优先级未完成', '低优先级未完成', '已完成高优先级'
  ]);
});

test('不同日期的计划按日期升序排列', (t) => {
  const app = createApp({
    seed: seedWithTasks([
      task('a', '后天的计划', 'high', false, { date: '2026-12-07' }),
      task('b', '今天的计划', 'low', false, { date: '2026-12-05' })
    ])
  });
  t.after(() => app.close());
  app.Router.go('plan');

  const texts = app.$$('.task-text').map((el) => el.textContent.trim());
  assert.deepEqual(texts, ['今天的计划', '后天的计划']);
});