const { test } = require('node:test');
const assert = require('node:assert');
const { createApp } = require('./helpers');

function localDate() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
}

function seed(games) {
  return {
    version: 1,
    settings: { theme: 'light', planMode: 'keep', lastResetDate: localDate() },
    games: games || { wishlist: [], playing: [], playSessions: [] }
  };
}

test('想玩游戏可转为在玩', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('games');

  app.click(app.$('[data-action="open-wish"]'));
  assert.ok(app.$('#wish-name'), '应弹出添加想玩窗口');
  app.$('#wish-name').value = '塞尔达';
  app.$('#wish-platform').value = 'Switch';
  app.click(app.$('[data-role="ok"]'));

  assert.equal(app.DB.state.games.wishlist.length, 1);
  assert.ok(app.$('#view').textContent.includes('塞尔达'));

  app.click(app.$('[data-action="start-playing"]'));
  assert.equal(app.DB.state.games.wishlist.length, 0);
  assert.equal(app.DB.state.games.playing.length, 1);
  assert.equal(app.DB.state.games.playing[0].name, '塞尔达');
  assert.equal(app.DB.state.games.playing[0].progress, 0);
});

test('修改在玩游戏进度', (t) => {
  const app = createApp({
    seed: seed({ wishlist: [], playing: [{ id: 'g1', name: '原神', progress: 10 }], playSessions: [] })
  });
  t.after(() => app.close());
  app.Router.go('games');

  const input = app.$('[data-action="progress"]');
  input.value = '60';
  input.dispatchEvent(new app.window.Event('change', { bubbles: true }));

  assert.equal(app.DB.state.games.playing[0].progress, 60);
  assert.ok(app.$('#view').textContent.includes('60%'));
});

test('进度超出范围按 0 处理', (t) => {
  const app = createApp({
    seed: seed({ wishlist: [], playing: [{ id: 'g1', name: '原神', progress: 10 }], playSessions: [] })
  });
  t.after(() => app.close());
  app.Router.go('games');

  const input = app.$('[data-action="progress"]');
  input.value = '200';
  input.dispatchEvent(new app.window.Event('change', { bubbles: true }));

  assert.equal(app.DB.state.games.playing[0].progress, 0);
});

test('通关后移出在玩列表', (t) => {
  const app = createApp({
    seed: seed({ wishlist: [], playing: [{ id: 'g1', name: '原神', progress: 100 }], playSessions: [] })
  });
  t.after(() => app.close());
  app.Router.go('games');

  app.click(app.$('[data-action="finish"]'));
  assert.equal(app.DB.state.games.playing.length, 0);
});

test('记录时长并汇总本周与累计', (t) => {
  const app = createApp({
    seed: seed({
      wishlist: [],
      playing: [],
      playSessions: [
        { id: 's1', date: localDate(), game: '原神', hours: 2 },
        { id: 's2', date: '2020-01-01', game: '旧游戏', hours: 3 }
      ]
    })
  });
  t.after(() => app.close());
  app.Router.go('games');

  assert.ok(app.$('#view').textContent.includes('本周 2 小时'));
  assert.ok(app.$('#view').textContent.includes('累计 5 小时'));

  app.click(app.$('[data-action="open-session"]'));
  app.$('#play-game').value = '塞尔达';
  app.$('#play-hours').value = '1.5';
  app.click(app.$('[data-role="ok"]'));

  assert.equal(app.DB.state.games.playSessions.length, 3);
  assert.ok(app.$('#view').textContent.includes('累计 6.5 小时'));
});

test('非法时长拒绝记录', (t) => {
  const app = createApp({ seed: seed() });
  t.after(() => app.close());
  app.Router.go('games');

  app.click(app.$('[data-action="open-session"]'));
  app.$('#play-game').value = '原神';

  app.$('#play-hours').value = 'abc';
  app.click(app.$('[data-role="ok"]'));
  assert.equal(app.DB.state.games.playSessions.length, 0);
  assert.ok(app.$('#modal-root .modal'), '非法时长时弹窗保持打开');

  app.$('#play-hours').value = '0';
  app.click(app.$('[data-role="ok"]'));
  assert.equal(app.DB.state.games.playSessions.length, 0);
});

test('删除在玩游戏需确认', async (t) => {
  const app = createApp({
    seed: seed({ wishlist: [], playing: [{ id: 'g1', name: '原神', progress: 10 }], playSessions: [] })
  });
  t.after(() => app.close());
  app.Router.go('games');

  app.UI.confirm = () => Promise.resolve(false);
  app.click(app.$('[data-action="del-playing"]'));
  await app.flush();
  assert.equal(app.DB.state.games.playing.length, 1);

  app.UI.confirm = () => Promise.resolve(true);
  app.click(app.$('[data-action="del-playing"]'));
  await app.flush();
  assert.equal(app.DB.state.games.playing.length, 0);
});

test('删除时长记录需确认', async (t) => {
  const app = createApp({
    seed: seed({
      wishlist: [],
      playing: [],
      playSessions: [{ id: 's1', date: localDate(), game: '原神', hours: 2 }]
    })
  });
  t.after(() => app.close());
  app.Router.go('games');

  app.UI.confirm = () => Promise.resolve(true);
  app.click(app.$('[data-action="del-session"]'));
  await app.flush();
  assert.equal(app.DB.state.games.playSessions.length, 0);
});