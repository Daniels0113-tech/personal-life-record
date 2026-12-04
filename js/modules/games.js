/* 游戏娱乐：想玩清单 + 在玩进度 + 时长记录 */
(function () {
  var App = window.App;
  var DB = window.DB;
  var U = window.U;
  var UI = window.UI;

  function weekRange() {
    var now = new Date();
    now.setHours(0, 0, 0, 0);
    var monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    var sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    return { start: U.todayStr(monday), end: U.todayStr(sunday) };
  }

  function wishlistCard() {
    var list = DB.state.games.wishlist;
    return '<div class="card">' +
      '<div class="card-head"><div><div class="card-title">想玩清单</div>' +
        '<div class="card-sub">共 ' + list.length + ' 款</div></div></div>' +
      '<div class="form-row" style="margin-bottom:12px">' +
        '<input class="input grow" id="wish-name" placeholder="游戏名" maxlength="60">' +
        '<input class="input" id="wish-platform" placeholder="平台" style="width:100px" maxlength="20">' +
        '<button class="btn btn-primary" data-action="add-wish">添加</button>' +
      '</div>' +
      (list.length
        ? '<div class="list">' + list.map(function (g) {
            return '<div class="list-item">' +
              '<div class="grow"><div style="font-size:13px">' + U.esc(g.name) + '</div>' +
                '<div class="small muted">' + U.esc(g.platform || '未指定平台') + '</div></div>' +
              '<button class="btn btn-sm btn-ghost" data-action="start-playing" data-id="' + g.id + '">转为在玩</button>' +
              '<button class="icon-btn danger" data-action="del-wish" data-id="' + g.id + '">删除</button>' +
              '</div>';
          }).join('') + '</div>'
        : UI.empty('想玩清单是空的', '把感兴趣的游戏加进来')) +
      '</div>';
  }

  function playingCard() {
    var list = DB.state.games.playing;
    return '<div class="card">' +
      '<div class="card-head"><div><div class="card-title">在玩中</div>' +
        '<div class="card-sub">共 ' + list.length + ' 款</div></div></div>' +
      '<div class="form-row" style="margin-bottom:12px">' +
        '<input class="input grow" id="playing-name" placeholder="游戏名" maxlength="60">' +
        '<button class="btn btn-primary" data-action="add-playing">开始玩</button>' +
      '</div>' +
      (list.length
        ? '<div class="list">' + list.map(function (g) {
            var progress = Math.max(0, Math.min(100, Number(g.progress) || 0));
            return '<div class="list-item game-item" style="flex-direction:column;align-items:stretch">' +
              '<div class="game-line"><b style="font-size:13px">' + U.esc(g.name) + '</b>' +
                '<span class="small muted">' + progress + '%</span></div>' +
              '<div class="game-progress">' +
                '<div class="progress grow"><i style="width:' + progress + '%"></i></div>' +
                '<input class="input" type="number" min="0" max="100" data-action="progress" ' +
                  'data-id="' + g.id + '" value="' + progress + '">' +
              '</div>' +
              '<div class="row">' +
                '<button class="btn btn-sm btn-ghost" data-action="finish" data-id="' + g.id + '">通关</button>' +
                '<button class="icon-btn danger" data-action="del-playing" data-id="' + g.id + '">删除</button>' +
                '</div>' +
              '</div>';
          }).join('') + '</div>'
        : UI.empty('没有在玩的游戏', '从想玩清单开始一款')) +
      '</div>';
  }

  function sessionsCard() {
    var sessions = DB.state.games.playSessions.slice().sort(function (a, b) {
      return String(b.date || '').localeCompare(String(a.date || ''));
    });
    var range = weekRange();
    var total = 0;
    var week = 0;
    sessions.forEach(function (s) {
      var h = Number(s.hours) || 0;
      total += h;
      if (s.date >= range.start && s.date <= range.end) week += h;
    });

    return '<div class="card">' +
      '<div class="card-head"><div><div class="card-title">时长记录</div>' +
        '<div class="card-sub">共 ' + sessions.length + ' 条</div></div></div>' +
      '<div class="form-row" style="margin-bottom:12px">' +
        '<input type="date" class="input" id="play-date" style="width:150px" value="' + U.todayStr() + '">' +
        '<input class="input grow" id="play-game" placeholder="游戏名" maxlength="60">' +
        '<input class="input" id="play-hours" placeholder="小时" style="width:72px">' +
        '<button class="btn btn-primary" data-action="add-session">记录</button>' +
      '</div>' +
      (sessions.length
        ? '<div class="list">' + sessions.map(function (s) {
            return '<div class="list-item">' +
              '<div class="grow"><div style="font-size:13px">' + U.esc(s.game) + '</div>' +
                '<div class="small muted">' + U.esc(s.date) + '</div></div>' +
              '<span class="tag tag-primary">' + U.round1(Number(s.hours) || 0) + ' 小时</span>' +
              '<button class="icon-btn danger" data-action="del-session" data-id="' + s.id + '">删除</button>' +
              '</div>';
          }).join('') + '</div>'
        : UI.empty('还没有时长记录', '玩过之后记一笔')) +
      '<div class="total-row" style="margin-top:12px"><span>本周 ' +
        U.round1(week) + ' 小时</span><span>累计 <b>' + U.round1(total) + ' 小时</b></span></div>' +
      '</div>';
  }

  function render(root) {
    root.innerHTML = '<div class="games-grid">' +
      wishlistCard() + playingCard() + sessionsCard() +
      '</div>';
    root.onclick = onClick;
    root.onchange = onChange;
    root.onkeydown = onKeyDown;
  }

  function addWish() {
    var input = document.getElementById('wish-name');
    if (!input) return;
    var name = input.value.trim();
    if (!name) {
      input.focus();
      return;
    }
    var platform = document.getElementById('wish-platform');
    DB.state.games.wishlist.push({
      id: U.uid(),
      name: name,
      platform: platform ? platform.value.trim() : ''
    });
    DB.save();
    App.refresh();
    var next = document.getElementById('wish-name');
    if (next) next.focus();
  }

  function addPlaying() {
    var input = document.getElementById('playing-name');
    if (!input) return;
    var name = input.value.trim();
    if (!name) {
      input.focus();
      return;
    }
    DB.state.games.playing.push({ id: U.uid(), name: name, progress: 0 });
    DB.save();
    App.refresh();
  }

  function addSession() {
    var dateEl = document.getElementById('play-date');
    var gameEl = document.getElementById('play-game');
    var hoursEl = document.getElementById('play-hours');
    if (!dateEl || !gameEl || !hoursEl) return;

    var date = dateEl.value;
    var game = gameEl.value.trim();
    var hours = U.num(hoursEl.value, 0.1);
    if (!date || !game) {
      UI.toast('请填写日期和游戏名', 'error');
      (!game ? gameEl : dateEl).focus();
      return;
    }
    if (hours === null) {
      UI.toast('时长需为大于 0 的数字', 'error');
      hoursEl.focus();
      return;
    }
    DB.state.games.playSessions.push({
      id: U.uid(),
      date: date,
      game: game,
      hours: hours
    });
    DB.save();
    App.refresh();
    UI.toast('已记录', 'success');
  }

  function onClick(e) {
    var el = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    var action = el.getAttribute('data-action');
    var id = el.getAttribute('data-id');

    if (action === 'add-wish') {
      addWish();
    } else if (action === 'add-playing') {
      addPlaying();
    } else if (action === 'add-session') {
      addSession();
    } else if (action === 'start-playing') {
      var wish = DB.state.games.wishlist.find(function (g) { return g.id === id; });
      if (!wish) return;
      DB.state.games.wishlist = DB.state.games.wishlist.filter(function (g) { return g.id !== id; });
      DB.state.games.playing.push({ id: U.uid(), name: wish.name, progress: 0 });
      DB.save();
      App.refresh();
      UI.toast('已加入在玩', 'success');
    } else if (action === 'finish') {
      DB.state.games.playing = DB.state.games.playing.filter(function (g) { return g.id !== id; });
      DB.save();
      App.refresh();
      UI.toast('已通关', 'success');
    } else if (action === 'del-wish') {
      var w = DB.state.games.wishlist.find(function (g) { return g.id === id; });
      if (!w) return;
      confirmDelete('删除想玩游戏', w.name, function () {
        DB.state.games.wishlist = DB.state.games.wishlist.filter(function (g) { return g.id !== id; });
      });
    } else if (action === 'del-playing') {
      var p = DB.state.games.playing.find(function (g) { return g.id === id; });
      if (!p) return;
      confirmDelete('删除在玩游戏', p.name, function () {
        DB.state.games.playing = DB.state.games.playing.filter(function (g) { return g.id !== id; });
      });
    } else if (action === 'del-session') {
      var s = DB.state.games.playSessions.find(function (x) { return x.id === id; });
      if (!s) return;
      confirmDelete('删除时长记录', s.date + ' · ' + s.game, function () {
        DB.state.games.playSessions = DB.state.games.playSessions.filter(function (x) { return x.id !== id; });
      });
    }
  }

  function confirmDelete(title, name, remove) {
    UI.confirm({
      title: title,
      message: '确定删除「' + name + '」吗？',
      danger: true,
      okText: '删除'
    }).then(function (ok) {
      if (!ok) return;
      remove();
      DB.save();
      App.refresh();
    });
  }

  function onChange(e) {
    var el = e.target;
    if (!el || !el.getAttribute) return;
    if (el.getAttribute('data-action') === 'progress') {
      var id = el.getAttribute('data-id');
      var game = DB.state.games.playing.find(function (g) { return g.id === id; });
      if (!game) return;
      var val = U.num(el.value, 0, 100);
      game.progress = val === null ? 0 : Math.round(val);
      DB.save();
      App.refresh();
    }
  }

  function onKeyDown(e) {
    if (!e.target || e.key !== 'Enter' || e.isComposing) return;
    if (e.target.id === 'wish-name') {
      e.preventDefault();
      addWish();
    } else if (e.target.id === 'playing-name') {
      e.preventDefault();
      addPlaying();
    } else if (e.target.id === 'play-hours') {
      e.preventDefault();
      addSession();
    }
  }

  App.modules.games = {
    title: '游戏娱乐',
    desc: '想玩、在玩与时长记录',
    render: render
  };
})();