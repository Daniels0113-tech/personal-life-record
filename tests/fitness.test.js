const { test } = require('node:test');
const assert = require('node:assert');
const { createApp } = require('./helpers');

function localDate() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
}

function todayKey() {
  return ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date().getDay()];
}

function seed(fitness) {
  return {
    version: 1,
    settings: { theme: 'light', planMode: 'keep', lastResetDate: localDate() },
    fitness: fitness || { weeklyPlan: {}, sessions: [] }
  };
}

test('添加周训练动作', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('fitness');

  app.$('#fit-name-mon').value = '深蹲';
  app.$('#fit-sets-mon').value = '4';
  app.$('#fit-reps-mon').value = '10';
  app.click(app.$('[data-action="add-day-item"][data-day="mon"]'));

  assert.equal(app.DB.state.fitness.weeklyPlan.mon.length, 1);
  assert.equal(app.DB.state.fitness.weeklyPlan.mon[0].name, '深蹲');
  assert.equal(app.DB.state.fitness.weeklyPlan.mon[0].sets, '4');
  assert.ok(app.$('#view').textContent.includes('深蹲'));
});

test('空动作名不会添加', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('fitness');

  app.$('#fit-name-tue').value = '  ';
  app.click(app.$('[data-action="add-day-item"][data-day="tue"]'));
  assert.equal(app.DB.state.fitness.weeklyPlan.tue.length, 0);
});

test('删除周训练动作需确认', async (t) => {
  const app = createApp({
    seed: seed({
      weeklyPlan: { mon: [{ id: 'f1', name: '卧推', sets: '3', reps: '12' }] },
      sessions: []
    })
  });
  t.after(() => app.close());
  app.Router.go('fitness');

  app.UI.confirm = () => Promise.resolve(false);
  app.click(app.$('[data-action="del-day-item"]'));
  await app.flush();
  assert.equal(app.DB.state.fitness.weeklyPlan.mon.length, 1);

  app.UI.confirm = () => Promise.resolve(true);
  app.click(app.$('[data-action="del-day-item"]'));
  await app.flush();
  assert.equal(app.DB.state.fitness.weeklyPlan.mon.length, 0);
});

test('一键带入当天周计划并保存训练记录', (t) => {
  const key = todayKey();
  const plan = {};
  plan[key] = [{ id: 'f1', name: '硬拉', sets: '5', reps: '5' }];
  const app = createApp({ seed: seed({ weeklyPlan: plan, sessions: [] }) });
  t.after(() => app.close());
  app.Router.go('fitness');

  app.click(app.$('[data-action="tab"][data-tab="log"]'));
  app.click(app.$('[data-action="import-plan"]'));

  const weight = app.$('[data-field="weight"]');
  assert.ok(weight, '应带入一条动作');
  weight.value = '60';
  weight.dispatchEvent(new app.window.Event('change', { bubbles: true }));

  app.click(app.$('[data-action="save-session"]'));

  assert.equal(app.DB.state.fitness.sessions.length, 1);
  const session = app.DB.state.fitness.sessions[0];
  assert.equal(session.date, localDate());
  assert.equal(session.items.length, 1);
  assert.equal(session.items[0].name, '硬拉');
  assert.equal(session.items[0].weight, '60');

  app.click(app.$('[data-action="toggle-session"]'));
  assert.ok(app.$('#view').textContent.includes('硬拉'));
});

test('当天没有周计划时不能保存训练记录', (t) => {
  const app = createApp({ seed: seed({ weeklyPlan: {}, sessions: [] }) });
  t.after(() => app.close());
  app.Router.go('fitness');

  app.click(app.$('[data-action="tab"][data-tab="log"]'));
  app.click(app.$('[data-action="import-plan"]'));
  app.click(app.$('[data-action="save-session"]'));

  assert.equal(app.DB.state.fitness.sessions.length, 0);
});

test('删除训练记录需确认', async (t) => {
  const app = createApp({
    seed: seed({
      weeklyPlan: {},
      sessions: [{ id: 's1', date: '2026-12-05', items: [{ id: 'i1', name: '深蹲', sets: '4', reps: '10', weight: '40' }] }]
    })
  });
  t.after(() => app.close());
  app.Router.go('fitness');

  app.click(app.$('[data-action="tab"][data-tab="log"]'));
  app.UI.confirm = () => Promise.resolve(true);
  app.click(app.$('[data-action="del-session"]'));
  await app.flush();
  assert.equal(app.DB.state.fitness.sessions.length, 0);
});

test('训练记录明细可展开', (t) => {
  const app = createApp({
    seed: seed({
      weeklyPlan: {},
      sessions: [{ id: 's1', date: '2026-12-05', items: [{ id: 'i1', name: '深蹲', sets: '4', reps: '10', weight: '' }] }]
    })
  });
  t.after(() => app.close());
  app.Router.go('fitness');

  app.click(app.$('[data-action="tab"][data-tab="log"]'));
  app.click(app.$('[data-action="toggle-session"]'));
  assert.ok(app.$('#view').textContent.includes('4组'));
});