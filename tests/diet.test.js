const { test } = require('node:test');
const assert = require('node:assert');
const { createApp } = require('./helpers');

function localDate() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
}

function weekdayDate(target) {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth(), 1);
  while (d.getDay() !== target) d.setDate(d.getDate() + 1);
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

  app.click(app.$('[data-action="open-food"][data-meal="breakfast"]'));
  app.$('#food-name').value = '鸡蛋';
  app.$('#food-kcal').value = '100';
  app.click(app.$('[data-role="ok"]'));

  app.click(app.$('[data-action="open-food"][data-meal="lunch"]'));
  app.$('#food-name').value = '米饭';
  app.$('#food-kcal').value = '200';
  app.click(app.$('[data-role="ok"]'));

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

  app.click(app.$('[data-action="open-food"][data-meal="dinner"]'));
  app.$('#food-name').value = '青菜';
  app.click(app.$('[data-role="ok"]'));

  assert.equal(app.DB.state.diet.daily[0].dinner[0].kcal, '');
});

test('非法热量拒绝添加', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('diet');

  app.click(app.$('[data-action="open-food"][data-meal="breakfast"]'));
  app.$('#food-name').value = '鸡蛋';
  app.$('#food-kcal').value = 'abc';
  app.click(app.$('[data-role="ok"]'));

  assert.equal(app.DB.state.diet.daily.length, 0);
  assert.ok(app.$('#modal-root .modal'), '非法热量时弹窗保持打开');
});

test('空食物名不会添加', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('diet');

  app.click(app.$('[data-action="open-food"][data-meal="breakfast"]'));
  app.$('#food-name').value = '   ';
  app.click(app.$('[data-role="ok"]'));
  assert.equal(app.DB.state.diet.daily.length, 0);
  assert.ok(app.$('#modal-root .modal'));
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

test('点击日历日期编辑周菜谱并保存', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('diet');

  app.click(app.$('[data-action="tab"][data-tab="menu"]'));
  app.click(app.$('.cal-cell[data-date="' + weekdayDate(1) + '"]'));
  assert.ok(app.$('#menu-breakfast'), '应弹出菜谱编辑窗口');

  app.$('#menu-breakfast').value = '包子';
  app.$('#menu-lunch').value = '面条';
  app.click(app.$('[data-role="ok"]'));

  assert.equal(app.DB.state.diet.weeklyMenu.mon.breakfast, '包子');
  assert.equal(app.DB.state.diet.weeklyMenu.mon.lunch, '面条');
  assert.ok(app.$('#view').textContent.includes('包子'));
});

test('饮食计划以月历展示菜谱与当日热量', (t) => {
  const mon = weekdayDate(1);
  const app = createApp({
    seed: seed({
      daily: [{ date: mon, breakfast: [{ id: 'a', name: '鸡蛋', kcal: 200 }], lunch: [], dinner: [] }],
      weeklyMenu: { mon: { breakfast: '包子', lunch: '面条', dinner: '' } }
    })
  });
  t.after(() => app.close());
  app.Router.go('diet');

  app.click(app.$('[data-action="tab"][data-tab="menu"]'));
  assert.ok(app.$('.cal-grid'), '应渲染月历');
  assert.equal(app.$$('.cal-cell').length, 42);

  const cell = app.$('.cal-cell[data-date="' + mon + '"]');
  assert.ok(cell.textContent.includes('包子'));
  assert.ok(cell.textContent.includes('面条'));
  assert.ok(cell.textContent.includes('200 kcal'));
});

test('可切换菜谱月历月份并回到今天', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('diet');

  app.click(app.$('[data-action="tab"][data-tab="menu"]'));
  const title = app.$('[data-role="menu-title"]').textContent;
  app.click(app.$('[data-action="menu-next"]'));
  assert.notEqual(app.$('[data-role="menu-title"]').textContent, title);

  app.click(app.$('[data-action="menu-today"]'));
  assert.equal(app.$('[data-role="menu-title"]').textContent, title);
});