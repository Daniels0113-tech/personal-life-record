/* 今日计划 */
(function () {
  var App = window.App;
  var DB = window.DB;
  var U = window.U;
  var UI = window.UI;

  var PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };
  var PRIORITY_LABEL = { high: '高', medium: '中', low: '低' };
  var local = { editingId: null };

  function orderOf(p) {
    return PRIORITY_ORDER[p] === undefined ? 1 : PRIORITY_ORDER[p];
  }

  function sortedTasks() {
    return DB.state.tasks.slice().sort(function (a, b) {
      if (!!a.done !== !!b.done) return a.done ? 1 : -1;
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

  function taskRow(task) {
    var editing = local.editingId === task.id;
    return '<div class="task' + (task.done ? ' done' : '') + '" data-id="' + task.id + '">' +
      '<input type="checkbox" class="task-check" data-action="toggle" data-id="' + task.id + '"' +
        (task.done ? ' checked' : '') + ' title="标记完成">' +
      (editing
        ? '<input class="input task-edit" data-action="edit-input" data-id="' + task.id +
          '" value="' + U.esc(task.text) + '" maxlength="200">'
        : '<span class="task-text" data-action="edit" data-id="' + task.id + '" title="点击编辑">' +
          U.esc(task.text) + '</span>') +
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
            '<input class="input" id="new-task" placeholder="添加一条待办，回车确认" maxlength="200">' +
            '<select class="select" id="new-priority" style="width:88px">' + priorityOptions('medium') + '</select>' +
            '<button class="btn btn-primary" data-action="add">添加</button>' +
          '</div>' +
          '<div class="divider" style="margin:14px 0"></div>' +
          (total
            ? '<div class="task-list">' + tasks.map(taskRow).join('') + '</div>'
            : UI.empty('今天还没有待办', '在上方输入框添加第一条')) +
          '<div class="small muted" style="margin-top:12px">' +
            (mode === 'reset'
              ? '每日重置：每天首次打开应用时清空全部待办'
              : '跨天保留：待办会一直保留，直到手动删除') +
          '</div>' +
        '</div>' +
      '</div>';

    root.onclick = onClick;
    root.onchange = onChange;
    root.onkeydown = onKeyDown;
    root.onfocusout = onFocusOut;
  }

  function refresh() {
    App.refresh();
  }

  function addTask(root) {
    var input = root.querySelector('#new-task');
    if (!input) return;
    var text = input.value.trim();
    if (!text) {
      input.focus();
      return;
    }
    var prioEl = root.querySelector('#new-priority');
    var priority = prioEl ? prioEl.value : 'medium';
    DB.state.tasks.push({
      id: U.uid(),
      text: text,
      priority: priority,
      done: false,
      createdAt: U.nowISO()
    });
    DB.save();
    refresh();
    var next = document.getElementById('new-task');
    if (next) next.focus();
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
      refresh();
      UI.toast('已删除', 'success');
    });
  }

  function commitEdit(input) {
    var id = input.getAttribute('data-id');
    var task = findTask(id);
    if (!task) return;
    var text = input.value.trim();
    local.editingId = null;
    if (text) task.text = text;
    DB.save();
    refresh();
  }

  function onKeyDown(e) {
    if (e.target && e.target.id === 'new-task' && e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      addTask(document.getElementById('view'));
      return;
    }
    if (e.target && e.target.getAttribute('data-action') === 'edit-input') {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        commitEdit(e.target);
      } else if (e.key === 'Escape') {
        local.editingId = null;
        refresh();
      }
    }
  }

  function onFocusOut(e) {
    var el = e.target;
    if (el && el.getAttribute && el.getAttribute('data-action') === 'edit-input') {
      commitEdit(el);
    }
  }

  function onClick(e) {
    var el = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    var action = el.getAttribute('data-action');

    if (action === 'add') {
      addTask(document.getElementById('view'));
    } else if (action === 'edit') {
      local.editingId = el.getAttribute('data-id');
      refresh();
      var input = document.querySelector('.task-edit');
      if (input) {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }
    } else if (action === 'delete') {
      removeTask(el.getAttribute('data-id'));
    } else if (action === 'mode') {
      var mode = el.getAttribute('data-mode');
      if (mode !== 'keep' && mode !== 'reset') return;
      DB.state.settings.planMode = mode;
      if (mode === 'reset') DB.state.settings.lastResetDate = U.todayStr();
      DB.save();
      refresh();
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
      refresh();
    } else if (action === 'priority' && task) {
      task.priority = el.value;
      DB.save();
      refresh();
    }
  }

  App.modules.plan = {
    title: '今日计划',
    desc: '管理当天的待办事项',
    render: render
  };
})();