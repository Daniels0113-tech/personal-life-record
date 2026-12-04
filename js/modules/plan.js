/* 今日计划 */
(function () {
  var App = window.App;
  var DB = window.DB;
  var U = window.U;
  var UI = window.UI;

  var PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };
  var PRIORITY_LABEL = { high: '高', medium: '中', low: '低' };

  function orderOf(p) {
    return PRIORITY_ORDER[p] === undefined ? 1 : PRIORITY_ORDER[p];
  }

  function sortedTasks() {
    return DB.state.tasks.slice().sort(function (a, b) {
      if (!!a.done !== !!b.done) return a.done ? 1 : -1;
      var da = a.date || '';
      var db = b.date || '';
      if (da !== db) return da.localeCompare(db);
      var po = orderOf(a.priority) - orderOf(b.priority);
      if (po !== 0) return po;
      return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
    });
  }

  function priorityOptions(current) {
    return ['high', 'medium', 'low'].map(function (p) {
      return '<option value="' + p + '"' + (current === p ? ' selected' : '') + '>' +
        PRIORITY_LABEL[p] + '</option>';
    }).join('');
  }

  function taskMeta(task) {
    var parts = [];
    if (task.date) parts.push(task.date);
    if (task.startTime || task.endTime) {
      parts.push((task.startTime || '') +
        (task.startTime && task.endTime ? ' - ' : '') +
        (task.endTime || ''));
    }
    if (task.note) parts.push(task.note);
    return parts.join(' · ');
  }

  function taskRow(task) {
    var meta = taskMeta(task);
    return '<div class="task' + (task.done ? ' done' : '') + '" data-id="' + task.id + '">' +
      '<input type="checkbox" class="task-check" data-action="toggle" data-id="' + task.id + '"' +
        (task.done ? ' checked' : '') + ' title="标记完成">' +
      '<div class="task-main grow">' +
        '<div class="task-text" data-action="edit" data-id="' + task.id + '" title="点击编辑">' +
          U.esc(task.text) + '</div>' +
        (meta ? '<div class="task-meta" title="' + U.esc(meta) + '">' + U.esc(meta) + '</div>' : '') +
      '</div>' +
      '<select class="prio prio-' + (task.priority || 'medium') + '" data-action="priority" data-id="' +
        task.id + '" title="优先级">' + priorityOptions(task.priority || 'medium') + '</select>' +
      '<button class="icon-btn danger" data-action="delete" data-id="' + task.id + '" title="删除">删除</button>' +
      '</div>';
  }

  function render(root) {
    var tasks = sortedTasks();
    var total = tasks.length;
    var done = tasks.filter(function (t) { return t.done; }).length;
    var mode = DB.state.settings.planMode;

    root.innerHTML =
      '<div class="plan-wrap">' +
        '<div class="card">' +
          '<div class="card-head">' +
            '<div>' +
              '<div class="card-title">今日待办</div>' +
              '<div class="card-sub">共 ' + total + ' 条，已完成 ' + done + ' 条</div>' +
            '</div>' +
            '<div class="tabs">' +
              '<button class="tab' + (mode === 'keep' ? ' active' : '') + '" data-action="mode" data-mode="keep">跨天保留</button>' +
              '<button class="tab' + (mode === 'reset' ? ' active' : '') + '" data-action="mode" data-mode="reset">每日重置</button>' +
            '</div>' +
          '</div>' +
          '<div class="plan-toolbar">' +
            '<div class="grow small muted">填写事项名称、日期、时间、优先级与备注</div>' +
            '<button class="btn btn-primary" data-action="open-add">添加计划</button>' +
          '</div>' +
          '<div class="divider" style="margin:14px 0"></div>' +
          (total
            ? '<div class="task-list">' + tasks.map(taskRow).join('') + '</div>'
            : UI.empty('今天还没有待办', '点击「添加计划」安排第一件事')) +
          '<div class="small muted" style="margin-top:12px">' +
            (mode === 'reset'
              ? '每日重置：每天首次打开应用时清空全部待办'
              : '跨天保留：待办会一直保留，直到手动删除') +
          '</div>' +
        '</div>' +
      '</div>';

    root.onclick = onClick;
    root.onchange = onChange;
  }

  function openTaskModal(task) {
    var editing = !!task;
    var data = task || {
      text: '', date: U.todayStr(), startTime: '', endTime: '',
      priority: 'medium', note: ''
    };

    var bodyHtml =
      '<div class="modal-form">' +
        '<div class="field"><label class="field-label">事项名称 *</label>' +
          '<input class="input" id="task-text" maxlength="120" placeholder="例如：完成周报" ' +
            'value="' + U.esc(data.text) + '"></div>' +
        '<div class="field"><label class="field-label">日期</label>' +
          '<input type="date" class="input" id="task-date" value="' + U.esc(data.date) + '"></div>' +
        '<div class="row" style="gap:10px;align-items:flex-start">' +
          '<div class="field grow"><label class="field-label">开始时间</label>' +
            '<input type="time" class="input" id="task-start" value="' + U.esc(data.startTime) + '"></div>' +
          '<div class="field grow"><label class="field-label">结束时间</label>' +
            '<input type="time" class="input" id="task-end" value="' + U.esc(data.endTime) + '"></div>' +
        '</div>' +
        '<div class="field"><label class="field-label">优先级</label>' +
          '<select class="select" id="task-priority">' + priorityOptions(data.priority) + '</select></div>' +
        '<div class="field"><label class="field-label">备注</label>' +
          '<textarea class="textarea" id="task-note" rows="3" maxlength="300" ' +
            'placeholder="补充说明（选填）">' + U.esc(data.note) + '</textarea></div>' +
      '</div>';

    UI.openModal({
      title: editing ? '编辑计划' : '添加计划',
      okText: '保存',
      bodyHtml: bodyHtml,
      onOk: function (body) {
        var text = body.querySelector('#task-text').value.trim();
        var date = body.querySelector('#task-date').value;
        var startTime = body.querySelector('#task-start').value;
        var endTime = body.querySelector('#task-end').value;
        var priority = body.querySelector('#task-priority').value;
        var note = body.querySelector('#task-note').value.trim();

        if (!text) {
          UI.toast('请填写事项名称', 'error');
          return false;
        }
        if (!date) {
          UI.toast('请选择日期', 'error');
          return false;
        }
        if (startTime && endTime && endTime < startTime) {
          UI.toast('结束时间不能早于开始时间', 'error');
          return false;
        }

        if (editing) {
          task.text = text;
          task.date = date;
          task.startTime = startTime;
          task.endTime = endTime;
          task.priority = priority;
          task.note = note;
        } else {
          DB.state.tasks.push({
            id: U.uid(),
            text: text,
            date: date,
            startTime: startTime,
            endTime: endTime,
            priority: priority,
            note: note,
            done: false,
            createdAt: U.nowISO()
          });
        }
        DB.save();
        App.refresh();
        UI.toast(editing ? '计划已更新' : '计划已添加', 'success');
      }
    });
  }

  function findTask(id) {
    return DB.state.tasks.find(function (t) { return t.id === id; });
  }

  function removeTask(id) {
    var task = findTask(id);
    if (!task) return;
    UI.confirm({
      title: '删除待办',
      message: '确定删除「' + task.text + '」吗？',
      danger: true,
      okText: '删除'
    }).then(function (ok) {
      if (!ok) return;
      DB.state.tasks = DB.state.tasks.filter(function (t) { return t.id !== id; });
      DB.save();
      App.refresh();
      UI.toast('已删除', 'success');
    });
  }

  function onClick(e) {
    var el = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    var action = el.getAttribute('data-action');
    var id = el.getAttribute('data-id');

    if (action === 'open-add') {
      openTaskModal(null);
    } else if (action === 'edit') {
      var task = findTask(id);
      if (task) openTaskModal(task);
    } else if (action === 'delete') {
      removeTask(id);
    } else if (action === 'mode') {
      var mode = el.getAttribute('data-mode');
      if (mode !== 'keep' && mode !== 'reset') return;
      DB.state.settings.planMode = mode;
      if (mode === 'reset') DB.state.settings.lastResetDate = U.todayStr();
      DB.save();
      App.refresh();
    }
  }

  function onChange(e) {
    var el = e.target;
    if (!el || !el.getAttribute) return;
    var action = el.getAttribute('data-action');
    var id = el.getAttribute('data-id');
    var task = id ? findTask(id) : null;

    if (action === 'toggle' && task) {
      task.done = !!el.checked;
      DB.save();
      App.refresh();
    } else if (action === 'priority' && task) {
      task.priority = el.value;
      DB.save();
      App.refresh();
    }
  }

  App.modules.plan = {
    title: '今日计划',
    desc: '按日期安排待办事项',
    render: render
  };
})();