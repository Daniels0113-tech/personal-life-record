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

function task(id, text, priority, done) {
  return {
    id: id,
    text: text,
    priority: priority || 'medium',
    done: !!done,
    createdAt: '2026-12-05T08:00:00.000Z'
  };
}

test('回车新增待办并持久化', (t) => {
  const app = createApp();
  t.after(() => app.close());
  app.Router.go('plan');

  const input = app.$('#new-task');
  input.value = '写周报';
  app.pressEnter(input);

  assert.equal(app.DB.state.tasks.length, 1);
  assert.equal(app.DB.state.tasks[0].text, '写周报');
  assert.equal(app.DB.state.tasks[0].priority, 'medium');
  assert.equal(app.DB.state.tasks[0].done, false);

  const raw = app.window.localStorage.getItem('life-record-data-v1');
  const app2 = createApp({ seed: raw });
  t.after(() => app2.close());
  assert.equal(app2.DB.state.tasks.length, 1);
  assert.equal(app2.DB.state.tasks[0].text, '写周报');
});

test('可选择高优先级后新增', (t) => {
  const app = createApp();
  t.after(() => app.close());
  app.Router.go('plan');

  app.$('#new-task').value = '修 Bug';
  app.$('#new-priority').value = 'high';
  app.click(app.$('[data-action="add"]'));

  assert.equal(app.DB.state.tasks[0].priority, 'high');
  assert.ok(app.$('.task').textContent.includes('修 Bug'));
});

test('空输入不会新增待办', (t) => {
  const app = createApp();
  t.after(() => app.close());
  app.Router.go('plan');

  app.$('#new-task').value = '   ';
  app.click(app.$('[data-action="add"]'));

  assert.equal(app.DB.state.tasks.length, 0);
  assert.ok(app.$('#view').textContent.includes('今天还没有待办'));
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

test('点击文字进入编辑并回车保存', (t) => {
  const app = createApp({ seed: seedWithTasks([task('a', '旧内容', 'medium')]) });
  t.after(() => app.close());
  app.Router.go('plan');

  app.click(app.$('.task-text'));
  const editor = app.$('.task-edit');
  assert.ok(editor, '应出现编辑输入框');

  editor.value = '新内容';
  app.pressEnter(editor);

  assert.equal(app.DB.state.tasks[0].text, '新内容');
  assert.ok(!app.$('.task-edit'), '保存后应退出编辑');
});

test('编辑按 Esc 取消不保存', (t) => {
  const app = createApp({ seed: seedWithTasks([task('a', '旧内容', 'medium')]) });
  t.after(() => app.close());
  app.Router.go('plan');

  app.click(app.$('.task-text'));
  const editor = app.$('.task-edit');
  editor.value = '不应保存';
  editor.dispatchEvent(new app.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

  assert.equal(app.DB.state.tasks[0].text, '旧内容');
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

  const texts = app.$$('.task-text').map((el) => el.textContent);
  assert.deepEqual(texts, [
    '高优先级未完成', '中优先级未完成', '低优先级未完成', '已完成高优先级'
  ]);
});