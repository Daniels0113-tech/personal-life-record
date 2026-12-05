/* 健身计划：周训练安排 + 训练记录 */
(function () {
  var App = window.App;
  var DB = window.DB;
  var U = window.U;
  var UI = window.UI;

  var today = U.todayStr();

  var local = {
    tab: 'plan',
    expanded: {},
    planDate: today,
    calYear: new Date().getFullYear(),
    calMonth: new Date().getMonth()
  };

  function itemText(item) {
    var parts = [];
    if (item.sets) parts.push(item.sets + '组');
    if (item.reps) parts.push('×' + item.reps);
    if (item.weight) parts.push(item.weight + 'kg');
    return parts.join(' ');
  }

  function shiftMonth(delta) {
    var d = new Date(local.calYear, local.calMonth + delta, 1);
    local.calYear = d.getFullYear();
    local.calMonth = d.getMonth();
  }

  function dayPlanFor(date) {
    return DB.state.fitness.dayPlans.find(function (p) { return p.date === date; }) || null;
  }

  function isSkipped(date) {
    return DB.state.fitness.skippedDates.indexOf(date) !== -1;
  }

  function allPlanItems(date) {
    var plan = dayPlanFor(date);
    var dayItems = plan ? plan.items : [];
    var weeklyItems = isSkipped(date) ? [] : (DB.state.fitness.weeklyPlan[U.weekKeyOf(date)] || []);
    return dayItems.concat(weeklyItems);
  }

  function planCell(iso) {
    var dayPlan = dayPlanFor(iso);
    var dayItems = dayPlan ? dayPlan.items : [];
    var skipped = isSkipped(iso);
    var weeklyItems = skipped ? [] : (DB.state.fitness.weeklyPlan[U.weekKeyOf(iso)] || []);
    var items = dayItems.concat(weeklyItems);
    var hasSession = DB.state.fitness.sessions.some(function (s) { return s.date === iso; });
    var html = '';
    items.slice(0, 2).forEach(function (it, index) {
      var single = index < dayItems.length;
      html += '<span class="cal-item' + (single ? ' single' : '') + '" title="' + U.esc(it.name) + '">' +
        U.esc(it.name) + '</span>';
    });
    if (items.length > 2) {
      html += '<span class="cal-more">+' + (items.length - 2) + '</span>';
    }
    if (skipped) html += '<span class="cal-badge skip">已跳过</span>';
    if (hasSession) html += '<span class="cal-badge ok">已训练</span>';
    return html;
  }

  function planDetail(date) {
    var key = U.weekKeyOf(date);
    var dayPlan = dayPlanFor(date);
    var dayItems = dayPlan ? dayPlan.items : [];
    var weeklyItems = DB.state.fitness.weeklyPlan[key] || [];
    var skipped = isSkipped(date);
    var session = DB.state.fitness.sessions.find(function (s) { return s.date === date; });

    return '<div class="card">' +
      '<div class="card-head">' +
        '<div><div class="card-title">' + U.esc(date) + ' · ' + U.weekLabels[key] + '</div>' +
          '<div class="card-sub">单日训练与每周计划分开保存</div></div>' +
        '<div class="row">' +
          (allPlanItems(date).length
            ? '<button class="btn btn-sm btn-ghost" data-action="open-session-for-day" data-date="' + date + '">记录训练</button>'
            : '') +
          '<button class="btn btn-primary btn-sm" data-action="open-day-plan-item" data-date="' + date + '">添加当天训练</button>' +
        '</div>' +
      '</div>' +
      '<div class="day-plan-block">' +
        '<div class="day-plan-head"><b>仅此一天</b><span class="tag">单日</span></div>' +
        (dayItems.length
          ? '<div class="list">' + dayItems.map(function (it) {
            return '<div class="day-item">' +
              '<span style="word-break:break-word">' + U.esc(it.name) +
                (itemText(it) ? ' <span class="muted">' + U.esc(itemText(it)) + '</span>' : '') + '</span>' +
              '<div class="row" style="gap:2px">' +
                '<button class="icon-btn" data-action="edit-day-plan-item" data-date="' + date +
                  '" data-id="' + it.id + '" title="修改">编辑</button>' +
                '<button class="icon-btn danger" data-action="del-day-plan-item" data-date="' + date +
                  '" data-id="' + it.id + '" title="删除">删除</button>' +
              '</div>' +
              '</div>';
          }).join('') + '</div>'
          : '<div class="small muted">还没有单日训练，添加后只影响这一天。</div>') +
      '</div>' +
      '<div class="day-plan-block weekly' + (skipped ? ' skipped' : '') + '">' +
        '<div class="day-plan-head">' +
          '<b>每' + U.weekLabels[key] + '固定</b><span class="tag">循环</span>' +
          (skipped ? '<span class="tag tag-warning">已跳过</span>' : '') +
          '<span class="grow"></span>' +
          (weeklyItems.length
            ? '<button class="btn btn-sm btn-ghost" data-action="toggle-skip-day" data-date="' + date + '">' +
                (skipped ? '恢复计划' : '跳过这一天') + '</button>'
            : '') +
          '<button class="btn btn-sm btn-ghost" data-action="open-day-item" data-day="' + key + '">' +
            (weeklyItems.length ? '编辑每周计划' : '添加固定动作') + '</button>' +
        '</div>' +
        (weeklyItems.length
          ? '<div class="list">' + weeklyItems.map(function (it) {
            return '<div class="day-item">' +
              '<span style="word-break:break-word">' + U.esc(it.name) +
                (itemText(it) ? ' <span class="muted">' + U.esc(itemText(it)) + '</span>' : '') + '</span>' +
              '<div class="row" style="gap:2px">' +
                '<button class="icon-btn" data-action="edit-day-item" data-day="' + key +
                  '" data-id="' + it.id + '" title="修改">编辑</button>' +
                '<button class="icon-btn danger" data-action="del-day-item" data-day="' + key +
                  '" data-id="' + it.id + '" title="删除">删除</button>' +
              '</div>' +
              '</div>';
          }).join('') + '</div>'
          : '<div class="small muted">这一天还没有固定训练。</div>') +
      '</div>' +
      (session
        ? '<div class="cal-session">' +
            '<b>当日已训练</b>' +
            '<span class="small muted">' +
              U.esc(session.items.map(function (it) { return it.name; }).join('、') || '无动作明细') +
            '</span>' +
          '</div>'
        : '') +
      '</div>';
  }

  function planTab() {
    var selected = local.planDate || U.todayStr();

    return '<div class="stack">' +
      '<div class="card">' +
        '<div class="card-head">' +
          '<div><div class="card-title">训练日历</div>' +
            '<div class="card-sub">训练安排按周循环展示，点击日期查看当天动作</div></div>' +
          '<div class="tabs">' +
            '<button class="tab active" data-action="tab" data-tab="plan">周计划</button>' +
            '<button class="tab" data-action="tab" data-tab="log">训练记录</button>' +
          '</div>' +
        '</div>' +
        '<div class="cal-toolbar">' +
          '<button class="btn btn-sm btn-ghost" data-action="cal-prev" title="上个月">‹</button>' +
          '<b class="cal-title" data-role="cal-title">' +
            local.calYear + '年' + (local.calMonth + 1) + '月</b>' +
          '<button class="btn btn-sm btn-ghost" data-action="cal-next" title="下个月">›</button>' +
          '<button class="btn btn-sm btn-ghost" data-action="cal-today">今天</button>' +
        '</div>' +
        '<div class="cal-fitness">' +
          UI.monthCalendar({
            year: local.calYear,
            month: local.calMonth,
            selected: selected,
            cellAction: 'select-day',
            cell: planCell
          }) +
        '</div>' +
        '</div>' +
      planDetail(selected) +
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

  function openDayItemModal(key, item) {
    UI.openModal({
      title: (item ? '修改训练动作 · ' : '添加训练动作 · ') + U.weekLabels[key],
      okText: '保存',
      bodyHtml: '<div class="modal-form">' +
        '<div class="small muted" style="margin-bottom:10px">此动作会应用到所有' + U.weekLabels[key] + '。</div>' +
        '<div class="field"><label class="field-label">动作名称 *</label>' +
          '<input class="input" id="day-name" maxlength="30" placeholder="例如：深蹲" value="' +
            U.esc(item ? item.name : '') + '"></div>' +
        '<div class="row" style="gap:10px;align-items:flex-start">' +
          '<div class="field grow"><label class="field-label">组数</label>' +
            '<input class="input" id="day-sets" placeholder="例如：4" value="' +
              U.esc(item ? item.sets : '') + '"></div>' +
          '<div class="field grow"><label class="field-label">次数</label>' +
            '<input class="input" id="day-reps" placeholder="例如：10" value="' +
              U.esc(item ? item.reps : '') + '"></div>' +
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
        if (item) {
          item.name = name;
          item.sets = sets;
          item.reps = reps;
        } else {
          DB.state.fitness.weeklyPlan[key].push({
            id: U.uid(),
            name: name,
            sets: sets,
            reps: reps
          });
        }
        DB.save();
        App.refresh();
        UI.toast(item ? '动作已更新' : '动作已添加', 'success');
      }
    });
  }

  function openDayPlanModal(date, item) {
    UI.openModal({
      title: (item ? '修改当天训练 · ' : '添加当天训练 · ') + date,
      okText: '保存',
      bodyHtml: '<div class="modal-form">' +
        '<div class="small muted" style="margin-bottom:10px">仅影响 ' + U.esc(date) + '，不会改变每周计划。</div>' +
        '<div class="field"><label class="field-label">动作名称 *</label>' +
          '<input class="input" id="day-plan-name" maxlength="30" placeholder="例如：俯卧撑" value="' +
            U.esc(item ? item.name : '') + '"></div>' +
        '<div class="row" style="gap:10px;align-items:flex-start">' +
          '<div class="field grow"><label class="field-label">组数</label>' +
            '<input class="input" id="day-plan-sets" placeholder="例如：3" value="' +
              U.esc(item ? item.sets : '') + '"></div>' +
          '<div class="field grow"><label class="field-label">次数</label>' +
            '<input class="input" id="day-plan-reps" placeholder="例如：12" value="' +
              U.esc(item ? item.reps : '') + '"></div>' +
        '</div>' +
        '</div>',
      onOk: function (body) {
        var name = body.querySelector('#day-plan-name').value.trim();
        var sets = body.querySelector('#day-plan-sets').value.trim();
        var reps = body.querySelector('#day-plan-reps').value.trim();
        if (!name) {
          UI.toast('请填写动作名称', 'error');
          return false;
        }
        if (item) {
          item.name = name;
          item.sets = sets;
          item.reps = reps;
        } else {
          var plan = dayPlanFor(date);
          if (!plan) {
            plan = { id: U.uid(), date: date, items: [] };
            DB.state.fitness.dayPlans.push(plan);
          }
          plan.items.push({ id: U.uid(), name: name, sets: sets, reps: reps });
        }
        DB.save();
        App.refresh();
        UI.toast(item ? '当天训练已更新' : '当天训练已添加', 'success');
      }
    });
  }

  function openSessionModal(initialDate) {
    var draft = [];
    var bodyHtml =
      '<div class="modal-form">' +
        '<div class="row" style="align-items:flex-end;gap:10px">' +
          '<div class="field grow"><label class="field-label">日期 *</label>' +
            '<input type="date" class="input" id="session-date" value="' + (initialDate || U.todayStr()) + '"></div>' +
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

    function importPlan(date, silent) {
      var plan = allPlanItems(date);
      if (!plan.length) {
        if (!silent) UI.toast('当天还没有训练安排', 'error');
        return false;
      }
      draft = plan.map(function (it) {
        return { name: it.name, sets: it.sets || '', reps: it.reps || '', weight: '' };
      });
      renderDraft();
      return true;
    }

    renderDraft();
    if (initialDate) importPlan(initialDate, true);

    modal.body.querySelector('[data-role="import-plan"]').addEventListener('click', function () {
      var dateEl = modal.body.querySelector('#session-date');
      importPlan(dateEl ? dateEl.value : U.todayStr(), false);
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
    } else if (action === 'cal-prev') {
      shiftMonth(-1);
      App.refresh();
    } else if (action === 'cal-next') {
      shiftMonth(1);
      App.refresh();
    } else if (action === 'cal-today') {
      local.calYear = new Date().getFullYear();
      local.calMonth = new Date().getMonth();
      local.planDate = U.todayStr();
      App.refresh();
    } else if (action === 'select-day') {
      local.planDate = el.getAttribute('data-date');
      App.refresh();
    } else if (action === 'toggle-skip-day') {
      var skipDate = el.getAttribute('data-date');
      var skipList = DB.state.fitness.skippedDates;
      var skipIndex = skipList.indexOf(skipDate);
      if (skipIndex === -1) skipList.push(skipDate);
      else skipList.splice(skipIndex, 1);
      DB.save();
      App.refresh();
      UI.toast(skipIndex === -1 ? '已跳过当天每周计划' : '已恢复每周计划', 'success');
    } else if (action === 'open-day-item') {
      openDayItemModal(el.getAttribute('data-day'));
    } else if (action === 'open-day-plan-item') {
      openDayPlanModal(el.getAttribute('data-date'));
    } else if (action === 'edit-day-item') {
      var editKey = el.getAttribute('data-day');
      var editWeekly = DB.state.fitness.weeklyPlan[editKey] || [];
      var editWeeklyItem = editWeekly.find(function (it) { return it.id === id; });
      if (editWeeklyItem) openDayItemModal(editKey, editWeeklyItem);
    } else if (action === 'edit-day-plan-item') {
      var editDate = el.getAttribute('data-date');
      var editPlan = dayPlanFor(editDate);
      var editDayItem = editPlan && editPlan.items.find(function (it) { return it.id === id; });
      if (editDayItem) openDayPlanModal(editDate, editDayItem);
    } else if (action === 'del-day-plan-item') {
      var planDate = el.getAttribute('data-date');
      var dayPlan = dayPlanFor(planDate);
      var targetItem = dayPlan && dayPlan.items.find(function (it) { return it.id === id; });
      if (!targetItem) return;
      UI.confirm({
        title: '删除当天训练',
        message: '确定删除 ' + planDate + ' 的单日训练「' + targetItem.name + '」吗？',
        danger: true,
        okText: '删除'
      }).then(function (ok) {
        if (!ok) return;
        dayPlan.items = dayPlan.items.filter(function (it) { return it.id !== id; });
        if (!dayPlan.items.length) {
          DB.state.fitness.dayPlans = DB.state.fitness.dayPlans.filter(function (p) {
            return p.id !== dayPlan.id;
          });
        }
        DB.save();
        App.refresh();
      });
    } else if (action === 'open-session') {
      openSessionModal();
    } else if (action === 'open-session-for-day') {
      openSessionModal(el.getAttribute('data-date'));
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