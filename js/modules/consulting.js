/* 咨询工作：咨询项 + 状态 + 记录时间线 */
(function () {
  var App = window.App;
  var DB = window.DB;
  var U = window.U;
  var UI = window.UI;

  var STATUS = {
    pending: { label: '待处理', tag: 'tag-danger' },
    processing: { label: '处理中', tag: 'tag-warning' },
    resolved: { label: '已解决', tag: 'tag-success' }
  };

  var FILTERS = [
    { key: 'all', label: '全部' },
    { key: 'pending', label: '待处理' },
    { key: 'processing', label: '处理中' },
    { key: 'resolved', label: '已解决' }
  ];

  var local = { filter: 'all', expandedId: null };

  function findItem(id) {
    return DB.state.consulting.find(function (c) { return c.id === id; });
  }

  function sortedItems() {
    return DB.state.consulting.slice().sort(function (a, b) {
      return String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''));
    });
  }

  function filteredItems() {
    var items = sortedItems();
    if (local.filter === 'all') return items;
    return items.filter(function (c) { return c.status === local.filter; });
  }

  function recordsHtml(item) {
    if (!item.records || !item.records.length) {
      return '<div class="small muted">还没有咨询记录。</div>';
    }
    return '<div class="timeline">' + item.records.map(function (r) {
      return '<div class="timeline-item">' +
        '<span class="timeline-dot"></span>' +
        '<div class="timeline-body">' +
          '<div class="timeline-time">' + U.esc(U.fmtDateTime(r.time)) + '</div>' +
          '<div class="timeline-text">' + U.esc(r.content) + '</div>' +
        '</div>' +
        '</div>';
    }).join('') + '</div>';
  }

  function consultCard(item) {
    var st = STATUS[item.status] || STATUS.pending;
    var expanded = local.expandedId === item.id;
    return '<div class="card consult-card">' +
      '<div class="consult-main">' +
        '<div class="grow">' +
          '<div class="consult-title">' + U.esc(item.client) + '</div>' +
          '<div class="consult-desc">' + U.esc(item.issue) + '</div>' +
        '</div>' +
        '<div class="row">' +
          '<span class="tag ' + st.tag + '">' + st.label + '</span>' +
          '<button class="btn btn-sm btn-ghost" data-action="expand" data-id="' + item.id + '">' +
            (expanded ? '收起' : '详情') + '</button>' +
          '<button class="icon-btn danger" data-action="del-consult" data-id="' + item.id + '" title="删除">删除</button>' +
        '</div>' +
      '</div>' +
      '<div class="small muted">更新于 ' + U.esc(U.fmtDateTime(item.updatedAt || item.createdAt)) + '</div>' +
      (expanded
        ? '<div class="divider"></div>' +
          '<div class="row" style="flex-wrap:wrap">' +
            '<span class="small muted">切换状态</span>' +
            ['pending', 'processing', 'resolved'].map(function (s) {
              return '<button class="btn btn-sm ' + (item.status === s ? 'btn-primary' : 'btn-ghost') +
                '" data-action="set-status" data-status="' + s + '" data-id="' + item.id + '">' +
                STATUS[s].label + '</button>';
            }).join('') +
          '</div>' +
          '<div style="margin-top:12px">' + recordsHtml(item) + '</div>' +
          '<div style="margin-top:12px">' +
            '<button class="btn btn-primary btn-sm" data-action="open-record" data-id="' + item.id + '">追加记录</button>' +
          '</div>'
        : '') +
      '</div>';
  }

  function render(root) {
    var items = filteredItems();
    var allCount = DB.state.consulting.length;

    root.innerHTML =
      '<div class="stack">' +
        '<div class="card">' +
          '<div class="card-head">' +
            '<div><div class="card-title">咨询事项</div>' +
              '<div class="card-sub">共 ' + allCount + ' 条，待处理 ' +
                DB.state.consulting.filter(function (c) { return c.status === 'pending'; }).length + ' 条</div>' +
            '</div>' +
            '<div class="row">' +
              '<div class="tabs">' +
                FILTERS.map(function (f) {
                  return '<button class="tab' + (local.filter === f.key ? ' active' : '') +
                    '" data-action="filter" data-filter="' + f.key + '">' + f.label + '</button>';
                }).join('') +
              '</div>' +
              '<button class="btn btn-primary btn-sm" data-action="open-consult">新增咨询</button>' +
            '</div>' +
          '</div>' +
          (items.length
            ? '<div class="stack">' + items.map(consultCard).join('') + '</div>'
            : UI.empty('暂无咨询事项', '在下方输入客户与问题后新增')) +
        '</div>' +
      '</div>';

    root.onclick = onClick;
  }

  function openConsultModal() {
    UI.openModal({
      title: '新增咨询',
      okText: '保存',
      bodyHtml: '<div class="modal-form">' +
        '<div class="field"><label class="field-label">客户名 *</label>' +
          '<input class="input" id="consult-client" maxlength="40" placeholder="例如：张先生"></div>' +
        '<div class="field"><label class="field-label">问题描述 *</label>' +
          '<textarea class="textarea" id="consult-issue" rows="3" maxlength="200" ' +
            'placeholder="客户咨询了什么问题"></textarea></div>' +
        '</div>',
      onOk: function (body) {
        var client = body.querySelector('#consult-client').value.trim();
        var issue = body.querySelector('#consult-issue').value.trim();
        if (!client || !issue) {
          UI.toast('请填写客户名和问题描述', 'error');
          return false;
        }
        var now = U.nowISO();
        DB.state.consulting.push({
          id: U.uid(),
          client: client,
          issue: issue,
          status: 'pending',
          createdAt: now,
          updatedAt: now,
          records: []
        });
        DB.save();
        App.refresh();
        UI.toast('咨询已添加', 'success');
      }
    });
  }

  function openRecordModal(id) {
    var item = findItem(id);
    if (!item) return;
    UI.openModal({
      title: '追加咨询记录',
      okText: '保存',
      bodyHtml: '<div class="modal-form">' +
        '<div class="small muted">' + U.esc(item.client + ' · ' + item.issue) + '</div>' +
        '<div class="field"><label class="field-label">记录内容 *</label>' +
          '<textarea class="textarea" id="record-text" rows="4" maxlength="300" ' +
            'placeholder="这次沟通了什么"></textarea></div>' +
        '</div>',
      onOk: function (body) {
        var content = body.querySelector('#record-text').value.trim();
        if (!content) {
          UI.toast('请填写记录内容', 'error');
          return false;
        }
        item.records = item.records || [];
        item.records.push({ id: U.uid(), time: U.nowISO(), content: content });
        item.updatedAt = U.nowISO();
        DB.save();
        App.refresh();
        UI.toast('记录已追加', 'success');
      }
    });
  }

  function onClick(e) {
    var el = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    var action = el.getAttribute('data-action');
    var id = el.getAttribute('data-id');

    if (action === 'open-consult') {
      openConsultModal();
    } else if (action === 'filter') {
      local.filter = el.getAttribute('data-filter') || 'all';
      App.refresh();
    } else if (action === 'expand') {
      local.expandedId = local.expandedId === id ? null : id;
      App.refresh();
    } else if (action === 'set-status') {
      var item = findItem(id);
      if (!item) return;
      var status = el.getAttribute('data-status');
      if (!STATUS[status]) return;
      item.status = status;
      item.updatedAt = U.nowISO();
      DB.save();
      App.refresh();
    } else if (action === 'open-record') {
      openRecordModal(id);
    } else if (action === 'del-consult') {
      var target = findItem(id);
      if (!target) return;
      UI.confirm({
        title: '删除咨询项',
        message: '确定删除「' + target.client + ' · ' + target.issue + '」及其记录吗？',
        danger: true,
        okText: '删除'
      }).then(function (ok) {
        if (!ok) return;
        DB.state.consulting = DB.state.consulting.filter(function (c) { return c.id !== id; });
        if (local.expandedId === id) local.expandedId = null;
        DB.save();
        App.refresh();
        UI.toast('已删除', 'success');
      });
    }
  }

  App.modules.consulting = {
    title: '咨询工作',
    desc: '咨询事项与沟通记录',
    render: render
  };
})();