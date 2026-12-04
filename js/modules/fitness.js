/* 健身计划：周训练安排 + 训练记录 */
(function () {
  var App = window.App;
  var DB = window.DB;
  var U = window.U;
  var UI = window.UI;

  var local = { tab: 'plan', draft: null, expanded: {} };

  function todayKey() {
    return U.weekKeyOf(U.todayStr());
  }

  function itemText(item) {
    var parts = [];
    if (item.sets) parts.push(item.sets + '组');
    if (item.reps) parts.push('×' + item.reps);
    if (item.weight) parts.push(item.weight + 'kg');
    return parts.join(' ');
  }

  function planTab() {
    var tKey = todayKey();
    var cols = U.weekKeys.map(function (key) {
      var items = DB.state.fitness.weeklyPlan[key] || [];
      return '<div class="day-col' + (key === tKey ? ' today' : '') + '">' +
        '<div class="day-title"><b>' + U.weekLabels[key] + '</b><span>' + items.length + ' 项</span></div>' +
        (items.length
          ? items.map(function (it) {
            return '<div class="day-item">' +
              '<span style="word-break:break-word">' + U.esc(it.name) +
                (itemText(it) ? ' <span class="muted">' + U.esc(itemText(it)) + '</span>' : '') + '</span>' +
              '<button class="icon-btn danger" data-action="del-day-item" data-day="' + key +
                '" data-id="' + it.id + '" title="删除">×</button>' +
              '</div>';
          }).join('')
          : '<div class="small muted" style="padding:2px 0">—</div>') +
        '<div class="day-add">' +
          '<input class="input" id="fit-name-' + key + '" placeholder="动作" maxlength="30">' +
          '<div class="row" style="gap:4px">' +
            '<input class="input" id="fit-sets-' + key + '" placeholder="组数" style="width:50%">' +
            '<input class="input" id="fit-reps-' + key + '" placeholder="次数" style="width:50%">' +
          '</div>' +
          '<button class="btn btn-sm btn-primary" data-action="add-day-item" data-day="' + key + '">添加</button>' +
        '</div>' +
        '</div>';
    }).join('');

    return '<div class="card">' +
      '<div class="card-head">' +
        '<div><div class="card-title">周训练安排</div>' +
          '<div class="card-sub">把动作分配到每周固定几天，训练时一键带入</div></div>' +
        '<div class="tabs">' +
          '<button class="tab active" data-action="tab" data-tab="plan">周计划</button>' +
          '<button class="tab" data-action="tab" data-tab="log">训练记录</button>' +
        '</div>' +
      '</div>' +
      '<div class="week-grid">' + cols + '</div>' +
      '</div>';
  }

  function draftHtml() {
    if (!local.draft || !local.draft.length) {
      return '<div class="small muted" style="margin:10px 0">选择日期后点「带入当天周计划动作」，或先不带入直接保存空记录（不推荐）。</div>';
    }
    return '<div class="list" style="margin:12px 0">' + local.draft.map(function (it, idx) {
      return '<div class="list-item">' +
        '<span class="grow" style="font-size:12.5px">' + U.esc(it.name) + '</span>' +
        '<input class="input" style="width:64px" data-draft-idx="' + idx + '" data-field="sets" ' +
          'value="' + U.esc(it.sets) + '" placeholder="组数">' +
        '<input class="input" style="width:64px" data-draft-idx="' + idx + '" data-field="reps" ' +
          'value="' + U.esc(it.reps) + '" placeholder="次数">' +
        '<input class="input" style="width:76px" data-draft-idx="' + idx + '" data-field="weight" ' +
          'value="' + U.esc(it.weight) + '" placeholder="重量kg">' +
        '</div>';
    }).join('') + '</div>';
  }

  function sessionCard(session) {
    var expanded = !!local.expanded[session.id];
    var items = session.items || [];
    return '<div class="list-item session-card" style="flex-direction:column;align-items:stretch;gap:8px">' +
      '<div class="row-between">' +
        '<div><b style="font-size:13px">' + U.esc(session.date) + '</b> ' +
          '<span class="small muted">' + items.length + ' 个动作</span></div>' +
        '<div class="row">' +
          '<button class="btn btn-sm btn-ghost" data-action="toggle-session" data-id="' + session.id + '">' +
            (expanded ? '收起' : '明细') + '</button>' +
          '<button class="icon-btn danger" data-action="del-session" data-id="' + session.id + '" title="删除">删除</button>' +
        '</div>' +
      '</div>' +
      (expanded
        ? '<div class="list">' + items.map(function (it) {
            return '<div class="milestone"><span class="grow" style="font-size:12.5px">' +
              U.esc(it.name) + '</span><span class="small muted">' + U.esc(itemText(it)) + '</span></div>';
          }).join('') + '</div>'
        : '') +
      '</div>';
  }

  function logTab() {
    var sessions = DB.state.fitness.sessions.slice().sort(function (a, b) {
      return String(b.date || '').localeCompare(String(a.date || ''));
    });
    return '<div class="stack">' +
      '<div class="card">' +
        '<div class="card-head">' +
          '<div><div class="card-title">新增训练记录</div>' +
            '<div class="card-sub">可从当天周计划一键带入动作</div></div>' +
          '<div class="tabs">' +
            '<button class="tab" data-action="tab" data-tab="plan">周计划</button>' +
            '<button class="tab active" data-action="tab" data-tab="log">训练记录</button>' +
          '</div>' +
        '</div>' +
        '<div class="form-row">' +
          '<input type="date" class="input" id="session-date" style="width:150px" value="' + U.todayStr() + '">' +
          '<button class="btn btn-ghost" data-action="import-plan">带入当天周计划动作</button>' +
          '<button class="btn btn-primary" data-action="save-session">保存训练记录</button>' +
        '</div>' +
        draftHtml() +
        '</div>' +
      '<div class="card">' +
        '<div class="card-head"><div><div class="card-title">训练记录</div>' +
          '<div class="card-sub">共 ' + sessions.length + ' 次</div></div></div>' +
        (sessions.length
          ? '<div class="list">' + sessions.map(sessionCard).join('') + '</div>'
          : UI.empty('还没有训练记录', '完成一次训练后记下来')) +
        '</div>' +
      '</div>';
  }

  function render(root) {
    root.innerHTML = '<div>' +
      (local.tab === 'plan' ? planTab() : logTab()) +
      '</div>';
    root.onclick = onClick;
    root.onchange = onChange;
    root.onkeydown = onKeyDown;
  }

  function addDayItem(key) {
    var nameEl = document.getElementById('fit-name-' + key);
    if (!nameEl) return;
    var name = nameEl.value.trim();
    if (!name) {
      nameEl.focus();
      return;
    }
    var setsEl = document.getElementById('fit-sets-' + key);
    var repsEl = document.getElementById('fit-reps-' + key);
    DB.state.fitness.weeklyPlan[key].push({
      id: U.uid(),
      name: name,
      sets: setsEl ? setsEl.value.trim() : '',
      reps: repsEl ? repsEl.value.trim() : ''
    });
    DB.save();
    App.refresh();
    var next = document.getElementById('fit-name-' + key);
    if (next) next.focus();
  }

  function importPlan() {
    var dateEl = document.getElementById('session-date');
    var date = dateEl ? dateEl.value : U.todayStr();
    var key = U.weekKeyOf(date);
    var items = DB.state.fitness.weeklyPlan[key] || [];
    if (!items.length) {
      UI.toast('当天还没有周计划动作', 'error');
      return;
    }
    local.draft = items.map(function (it) {
      return { name: it.name, sets: it.sets || '', reps: it.reps || '', weight: '' };
    });
    App.refresh();
  }

  function saveSession() {
    if (!local.draft || !local.draft.length) {
      UI.toast('请先带入周计划动作', 'error');
      return;
    }
    var dateEl = document.getElementById('session-date');
    var date = dateEl ? dateEl.value : U.todayStr();
    if (!date) {
      UI.toast('请选择训练日期', 'error');
      return;
    }
    DB.state.fitness.sessions.push({
      id: U.uid(),
      date: date,
      items: local.draft.map(function (it) {
        return {
          id: U.uid(),
          name: it.name,
          sets: it.sets,
          reps: it.reps,
          weight: it.weight
        };
      })
    });
    local.draft = null;
    DB.save();
    App.refresh();
    UI.toast('训练记录已保存', 'success');
  }

  function onClick(e) {
    var el = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    var action = el.getAttribute('data-action');
    var id = el.getAttribute('data-id');

    if (action === 'tab') {
      local.tab = el.getAttribute('data-tab') === 'log' ? 'log' : 'plan';
      if (local.tab === 'log') local.draft = local.draft || null;
      App.refresh();
    } else if (action === 'add-day-item') {
      addDayItem(el.getAttribute('data-day'));
    } else if (action === 'del-day-item') {
      var key = el.getAttribute('data-day');
      var list = DB.state.fitness.weeklyPlan[key] || [];
      var target = list.find(function (it) { return it.id === id; });
      if (!target) return;
      UI.confirm({
        title: '删除训练动作',
        message: '确定从' + U.weekLabels[key] + '删除「' + target.name + '」吗？',
        danger: true,
        okText: '删除'
      }).then(function (ok) {
        if (!ok) return;
        DB.state.fitness.weeklyPlan[key] = list.filter(function (it) { return it.id !== id; });
        DB.save();
        App.refresh();
      });
    } else if (action === 'import-plan') {
      importPlan();
    } else if (action === 'save-session') {
      saveSession();
    } else if (action === 'toggle-session') {
      local.expanded[id] = !local.expanded[id];
      App.refresh();
    } else if (action === 'del-session') {
      var session = DB.state.fitness.sessions.find(function (s) { return s.id === id; });
      if (!session) return;
      UI.confirm({
        title: '删除训练记录',
        message: '确定删除 ' + session.date + ' 的训练记录吗？',
        danger: true,
        okText: '删除'
      }).then(function (ok) {
        if (!ok) return;
        DB.state.fitness.sessions = DB.state.fitness.sessions.filter(function (s) { return s.id !== id; });
        DB.save();
        App.refresh();
      });
    }
  }

  function onChange(e) {
    var el = e.target;
    if (!el || !el.getAttribute) return;
    var field = el.getAttribute('data-field');
    var idx = el.getAttribute('data-draft-idx');
    if (field && idx != null && local.draft && local.draft[Number(idx)]) {
      local.draft[Number(idx)][field] = el.value.trim();
    }
  }

  function onKeyDown(e) {
    if (!e.target || e.key !== 'Enter' || e.isComposing) return;
    var id = e.target.id || '';
    if (id.indexOf('fit-name-') === 0) {
      e.preventDefault();
      addDayItem(id.replace('fit-name-', ''));
    }
  }

  App.modules.fitness = {
    title: '健身计划',
    desc: '周训练安排与训练记录',
    render: render
  };
})();