const { test } = require('node:test');
const assert = require('node:assert');
const { createApp } = require('./helpers');

function localDate() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
}

function weekKey() {
  return ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][new Date().getDay()];
}

function baseSeed(overrides) {
  const seed = {
    version: 1,
    settings: { theme: 'light', planMode: 'keep', lastResetDate: localDate() },
    tasks: [],
    memos: [],
    media: { ideas: [], publishPlan: [] },
    dev: { projects: [], snippets: [] },
    consulting: [],
    fitness: { weeklyPlan: {}, sessions: [] },
    diet: { daily: [], weeklyMenu: {} },
    games: { wishlist: [], playing: [], playSessions: [] }
  };
  return Object.assign(seed, overrides || {});
}

function makeTask(id, text, done) {
  return {
    id: id, text: text, priority: 'medium', done: !!done,
    createdAt: '2026-12-05T08:00:00.000Z'
  };
}

test('首页显示今日待办完成度', (t) => {
  const app = createApp({
    seed: baseSeed({
      tasks: [makeTask('1', '已完成任务', true), makeTask('2', '未完成任务', false)]
    })
  });
  t.after(() => app.close());

  assert.equal(app.$('#home-percent').textContent, '50%');
  assert.ok(app.$('#view').textContent.includes('已完成 1 / 2'));
});

test('首页今日计划最多显示 5 条且未完成优先', (t) => {
  const tasks = [];
  for (let i = 1; i <= 6; i++) tasks.push(makeTask('u' + i, '未完成' + i, false));
  tasks.push(makeTask('d1', '已完成任务', true));

  const app = createApp({ seed: baseSeed({ tasks: tasks }) });
  t.after(() => app.close());

  const rows = app.$$('.home-task');
  assert.equal(rows.length, 5);
  assert.ok(!rows.some((r) => r.textContent.includes('已完成任务')));
});

test('首页可新增快速备忘并持久化', (t) => {
  const app = createApp({ seed: baseSeed({}) });
  t.after(() => app.close());

  app.click(app.$('[data-action="open-memo"]'));
  assert.ok(app.$('#memo-text'), '应弹出添加备忘窗口');
  app.$('#memo-text').value = '买牛奶';
  app.click(app.$('[data-role="ok"]'));

  assert.equal(app.DB.state.memos.length, 1);
  assert.equal(app.DB.state.memos[0].text, '买牛奶');
  assert.ok(app.$('#view').textContent.includes('买牛奶'));

  const raw = app.window.localStorage.getItem('life-record-data-v1');
  const app2 = createApp({ seed: raw });
  t.after(() => app2.close());
  assert.equal(app2.DB.state.memos.length, 1);
});

test('首页备忘删除需确认', async (t) => {
  const app = createApp({
    seed: baseSeed({
      memos: [{ id: 'm1', text: '旧备忘', createdAt: '2026-12-05T08:00:00.000Z' }]
    })
  });
  t.after(() => app.close());

  app.UI.confirm = () => Promise.resolve(false);
  app.click(app.$('[data-action="del-memo"]'));
  await app.flush();
  assert.equal(app.DB.state.memos.length, 1);

  app.UI.confirm = () => Promise.resolve(true);
  app.click(app.$('[data-action="del-memo"]'));
  await app.flush();
  assert.equal(app.DB.state.memos.length, 0);
});

test('首页摘要与各模块数据一致', (t) => {
  const app = createApp({
    seed: baseSeed({
      media: {
        ideas: [
          { id: 'i1', title: '选题1', platform: 'B站', status: 'todo', createdAt: 'x' },
          { id: 'i2', title: '选题2', platform: 'B站', status: 'draft', createdAt: 'x' },
          { id: 'i3', title: '选题3', platform: 'B站', status: 'published', createdAt: 'x' }
        ],
        publishPlan: []
      },
      dev: {
        projects: [{ id: 'p1', name: '生活记录', status: 'active', milestones: [] }],
        snippets: []
      },
      consulting: [
        { id: 'c1', client: '张先生', issue: '系统选型', status: 'pending', records: [] }
      ],
      fitness: {
        weeklyPlan: {
          [weekKey()]: [{ id: 'f1', name: '深蹲', sets: 4, reps: '10' }]
        },
        sessions: []
      },
      diet: {
        daily: [{
          date: localDate(),
          breakfast: [{ id: 'd1', name: '鸡蛋', kcal: 100 }],
          lunch: [],
          dinner: []
        }],
        weeklyMenu: {}
      },
      games: {
        wishlist: [],
        playing: [{ id: 'g1', name: '原神', progress: 35 }],
        playSessions: []
      }
    })
  });
  t.after(() => app.close());

  const text = app.$('#view').textContent.replace(/\s+/g, ' ');
  assert.ok(text.includes('待写 1'), '自媒体待写数量');
  assert.ok(text.includes('草稿 1'), '自媒体草稿数量');
  assert.ok(text.includes('已发 1'), '自媒体已发数量');
  assert.ok(text.includes('生活记录'), '最近项目名');
  assert.ok(text.includes('待处理 1'), '咨询待处理数量');
  assert.ok(text.includes('深蹲') && text.includes('4组'), '今日训练安排');
  assert.ok(text.includes('1 / 3'), '今日饮食已记录餐数');
  assert.ok(text.includes('100 kcal'), '饮食热量小计');
  assert.ok(text.includes('原神') && text.includes('35%'), '在玩游戏进度');
});

test('首页卡片可跳转到对应模块', (t) => {
  const app = createApp({ seed: baseSeed({}) });
  t.after(() => app.close());

  const btn = app.$('[data-nav="media"]');
  app.click(btn);

  assert.equal(app.$('#page-title').textContent, '自媒体');
  assert.equal(app.window.location.hash, '#/media');
});

test('首页勾选待办与今日计划同步', (t) => {
  const app = createApp({ seed: baseSeed({ tasks: [makeTask('t1', '写周报', false)] }) });
  t.after(() => app.close());

  const cb = app.$('[data-action="toggle-task"]');
  cb.checked = true;
  cb.dispatchEvent(new app.window.Event('change', { bubbles: true }));

  assert.equal(app.DB.state.tasks[0].done, true);
  assert.ok(app.$('#view').textContent.includes('已完成 1 / 1'));

  app.Router.go('plan');
  assert.ok(app.$('.task-check').checked, '今日计划中应显示为已完成');
});

test('首页合并今日单日训练与每周计划', (t) => {
  const key = weekKey();
  const weeklyPlan = {};
  weeklyPlan[key] = [{ id: 'w1', name: '深蹲', sets: '4', reps: '10' }];
  const app = createApp({
    seed: baseSeed({
      fitness: {
        weeklyPlan: weeklyPlan,
        dayPlans: [{
          id: 'd1',
          date: localDate(),
          items: [{ id: 'i1', name: '俯卧撑', sets: '3', reps: '12' }]
        }],
        skippedDates: [],
        sessions: []
      }
    })
  });
  t.after(() => app.close());

  const text = app.$('#view').textContent.replace(/\s+/g, ' ');
  assert.ok(text.includes('俯卧撑'), '应显示今日单日训练');
  assert.ok(text.includes('深蹲'), '应显示今日每周计划');
});

test('首页遵循今日训练跳过状态', (t) => {
  const key = weekKey();
  const weeklyPlan = {};
  weeklyPlan[key] = [{ id: 'w1', name: '深蹲', sets: '4', reps: '10' }];
  const app = createApp({
    seed: baseSeed({
      fitness: {
        weeklyPlan: weeklyPlan,
        dayPlans: [{
          id: 'd1',
          date: localDate(),
          items: [{ id: 'i1', name: '俯卧撑', sets: '3', reps: '12' }]
        }],
        skippedDates: [localDate()],
        sessions: []
      }
    })
  });
  t.after(() => app.close());

  const text = app.$('#view').textContent.replace(/\s+/g, ' ');
  assert.ok(text.includes('俯卧撑'), '单日训练仍应显示');
  assert.ok(!text.includes('深蹲'), '被跳过的每周计划不应显示');
  assert.ok(text.includes('每周计划已跳过'));
});