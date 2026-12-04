/* 健身计划：周训练安排 + 训练记录 */
(function () {
  var App = window.App;
  var DB = window.DB;
  var U = window.U;
  var UI = window.UI;

  var local = { tab: 'plan', expanded: {} };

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
          '<button class="btn btn-sm btn-ghost" data-action="open-day-item" data-day="' + key + '">添加动作</button>' +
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
    return '<div class="card">' +
      '<div class="card-head">' +
        '<div><div class="card-title">训练记录</div>' +
          '<div class="card-sub">共 ' + sessions.length + ' 次</div></div>' +
        '<div class="row">' +
          '<div class="tabs">' +
            '<button class="tab" data-action="tab" data-tab="plan">周计划</button>' +
            '<button class="tab active" data-action="tab" data-tab="log">训练记录</button>' +
          '</div>' +
          '<button class="btn btn-primary btn-sm" data-action="open-session">添加训练记录</button>' +
        '</div>' +
      '</div>' +
      (sessions.length
        ? '<div class="list">' + sessions.map(sessionCard).join('') + '</div>'
        : UI.empty('还没有训练记录', '完成一次训练后记下来')) +
      '</div>';
  }

  function render(root) {
    root.innerHTML = local.tab === 'plan' ? planTab() : logTab();
    root.onclick = onClick;
  }

  function openDayItemModal(key) {
    UI.openModal({
      title: '添加训练动作 · ' + U.weekLabels[key],
      okText: '保存',
      bodyHtml: '<div class="modal-form">' +
        '<div class="field"><label class="field-label">动作名称 *</label>' +
          '<input class="input" id="day-name" maxlength="30" placeholder="例如：深蹲"></div>' +
        '<div class="row" style="gap:10px;align-items:flex-start">' +
          '<div class="field grow"><label class="field-label">组数</label>' +
            '<input class="input" id="day-sets" placeholder="例如：4"></div>' +
          '<div class="field grow"><label class="field-label">次数</label>' +
            '<input class="input" id="day-reps" placeholder="例如：10"></div>' +
        '</div>' +
        '</div>',
      onOk: function (body) {
        var name = body.querySelector('#day-name').value.trim();
        var sets = body.querySelector('#day-sets').value.trim();
        var reps = body.querySelector('#day-reps').value.trim();
        if (!name) {
          UI.toast('请填写动作名称', 'error');
          return false;
        }
        DB.state.fitness.weeklyPlan[key].push({
          id: U.uid(),
          name: name,
          sets: sets,
          reps: reps
        });
        DB.save();
        App.refresh();
        UI.toast('动作已添加', 'success');
      }
    });
  }

  function openSessionModal() {
    var draft = [];
    var bodyHtml =
      '<div class="modal-form">' +
        '<div class="row" style="align-items:flex-end;gap:10px">' +
          '<div class="field grow"><label class="field-label">日期 *</label>' +
            '<input type="date" class="input" id="session-date" value="' + U.todayStr() + '"></div>' +
          '<button class="btn btn-ghost" data-role="import-plan">带入当天周计划动作</button>' +
        '</div>' +
        '<div id="session-draft"></div>' +
        '<div class="small muted">带入后填写实际组数、次数与重量，再保存。</div>' +
      '</div>';

    var modal = UI.openModal({
      title: '添加训练记录',
      okText: '保存',
      bodyHtml: bodyHtml,
      onOk: function (body) {
        var date = body.querySelector('#session-date').value;
        var rows = body.querySelectorAll('.session-draft-row');
        if (!date) {
          UI.toast('请选择训练日期', 'error');
          return false;
        }
        if (!rows.length) {
          UI.toast('请先带入当天周计划动作', 'error');
          return false;
        }
        var items = [];
        Array.prototype.forEach.call(rows, function (row) {
          items.push({
            id: U.uid(),
            name: row.getAttribute('data-name') || '',
            sets: row.querySelector('[data-field="sets"]').value.trim(),
            reps: row.querySelector('[data-field="reps"]').value.trim(),
            weight: row.querySelector('[data-field="weight"]').value.trim()
          });
        });
        DB.state.fitness.sessions.push({ id: U.uid(), date: date, items: items });
        DB.save();
        App.refresh();
        UI.toast('训练记录已保存', 'success');
      }
    });

    if (!modal) return;

    function renderDraft() {
      var box = modal.body.querySelector('#session-draft');
      if (!box) return;
      if (!draft.length) {
        box.innerHTML = '<div class="small muted" style="margin:10px 0">还没有动作，点击上方按钮带入。</div>';
        return;
      }
      box.innerHTML = '<div class="list" style="margin:10px 0">' + draft.map(function (it) {
        return '<div class="session-draft-row list-item" data-name="' + U.esc(it.name) + '">' +
          '<span class="grow" style="font-size:12.5px">' + U.esc(it.name) + '</span>' +
          '<input class="input" style="width:62px" data-field="sets" value="' + U.esc(it.sets) + '" placeholder="组数">' +
          '<input class="input" style="width:62px" data-field="reps" value="' + U.esc(it.reps) + '" placeholder="次数">' +
          '<input class="input" style="width:74px" data-field="weight" value="' + U.esc(it.weight) + '" placeholder="重量kg">' +
          '</div>';
      }).join('') + '</div>';
    }

    renderDraft();

    modal.body.querySelector('[data-role="import-plan"]').addEventListener('click', function () {
      var dateEl = modal.body.querySelector('#session-date');
      var key = U.weekKeyOf(dateEl ? dateEl.value : U.todayStr());
      var plan = DB.state.fitness.weeklyPlan[key] || [];
      if (!plan.length) {
        UI.toast('当天还没有周计划动作', 'error');
        return;
      }
      draft = plan.map(function (it) {
        return { name: it.name, sets: it.sets || '', reps: it.reps || '', weight: '' };
      });
      renderDraft();
    });
  }

  function onClick(e) {
    var el = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    var action = el.getAttribute('data-action');
    var id = el.getAttribute('data-id');

    if (action === 'tab') {
      local.tab = el.getAttribute('data-tab') === 'log' ? 'log' : 'plan';
      App.refresh();
    } else if (action === 'open-day-item') {
      openDayItemModal(el.getAttribute('data-day'));
    } else if (action === 'open-session') {
      openSessionModal();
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

  App.modules.fitness = {
    title: '健身计划',
    desc: '周训练安排与训练记录',
    render: render
  };
})();