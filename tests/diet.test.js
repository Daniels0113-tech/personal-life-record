const { test } = require('node:test');
const assert = require('node:assert');
const { createApp } = require('./helpers');

function localDate() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
}

function seed(diet) {
  return {
    version: 1,
    settings: { theme: 'light', planMode: 'keep', lastResetDate: localDate() },
    diet: diet || { daily: [], weeklyMenu: {} }
  };
}

test('记录食物并自动汇总热量', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('diet');

  app.$('#diet-name-breakfast').value = '鸡蛋';
  app.$('#diet-kcal-breakfast').value = '100';
  app.click(app.$('[data-action="add-food"][data-meal="breakfast"]'));

  app.$('#diet-name-lunch').value = '米饭';
  app.$('#diet-kcal-lunch').value = '200';
  app.click(app.$('[data-action="add-food"][data-meal="lunch"]'));

  assert.equal(app.DB.state.diet.daily.length, 1);
  const rec = app.DB.state.diet.daily[0];
  assert.equal(rec.date, localDate());
  assert.equal(rec.breakfast.length, 1);
  assert.equal(rec.breakfast[0].kcal, 100);
  assert.ok(app.$('#view').textContent.includes('300'));
  assert.ok(app.$('#view').textContent.includes('鸡蛋'));
});

test('热量可留空', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('diet');

  app.$('#diet-name-dinner').value = '青菜';
  app.click(app.$('[data-action="add-food"][data-meal="dinner"]'));

  assert.equal(app.DB.state.diet.daily[0].dinner[0].kcal, '');
});

test('非法热量拒绝添加', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('diet');

  app.$('#diet-name-breakfast').value = '鸡蛋';
  app.$('#diet-kcal-breakfast').value = 'abc';
  app.click(app.$('[data-action="add-food"][data-meal="breakfast"]'));

  assert.equal(app.DB.state.diet.daily.length, 0);
});

test('空食物名不会添加', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('diet');

  app.$('#diet-name-breakfast').value = '   ';
  app.click(app.$('[data-action="add-food"][data-meal="breakfast"]'));
  assert.equal(app.DB.state.diet.daily.length, 0);
});

test('切换日期显示对应记录', (t) => {
  const app = createApp({
    seed: seed({
      daily: [
        { date: '2026-12-01', breakfast: [{ id: 'a', name: '包子', kcal: 150 }], lunch: [], dinner: [] },
        { date: '2026-12-02', breakfast: [{ id: 'b', name: '油条', kcal: 200 }], lunch: [], dinner: [] }
      ],
      weeklyMenu: {}
    })
  });
  t.after(() => app.close());
  app.Router.go('diet');

  const dateInput = app.$('#diet-date');
  dateInput.value = '2026-12-02';
  dateInput.dispatchEvent(new app.window.Event('change', { bubbles: true }));

  assert.ok(app.$('#view').textContent.includes('油条'));
  assert.ok(!app.$('#view').textContent.includes('包子'));
});

test('删除食物记录需确认', async (t) => {
  const app = createApp({
    seed: seed({
      daily: [{ date: localDate(), breakfast: [{ id: 'a', name: '鸡蛋', kcal: 100 }], lunch: [], dinner: [] }],
      weeklyMenu: {}
    })
  });
  t.after(() => app.close());
  app.Router.go('diet');

  app.UI.confirm = () => Promise.resolve(false);
  app.click(app.$('[data-action="del-food"]'));
  await app.flush();
  assert.equal(app.DB.state.diet.daily[0].breakfast.length, 1);

  app.UI.confirm = () => Promise.resolve(true);
  app.click(app.$('[data-action="del-food"]'));
  await app.flush();
  assert.equal(app.DB.state.diet.daily[0].breakfast.length, 0);
});

test('编辑周菜谱并保存', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('diet');

  app.click(app.$('[data-action="tab"][data-tab="menu"]'));
  const input = app.$('[data-menu-day="mon"][data-menu-meal="breakfast"]');
  input.value = '包子';
  input.dispatchEvent(new app.window.Event('change', { bubbles: true }));

  assert.equal(app.DB.state.diet.weeklyMenu.mon.breakfast, '包子');
});