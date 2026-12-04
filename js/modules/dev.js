/* 开发工作：项目里程碑 + 工作项 + 开发日志 */
(function () {
  var App = window.App;
  var DB = window.DB;
  var U = window.U;
  var UI = window.UI;

  var STATUS_LABEL = { active: '进行中', paused: '暂停', done: '已完成' };

  var WORK_STATUS = {
    todo: { label: '待处理', tag: '' },
    doing: { label: '进行中', tag: 'tag-warning' },
    done: { label: '已完成', tag: 'tag-success' }
  };

  var WORK_TYPES = {
    feature: { label: '功能', tag: 'tag-primary' },
    requirement: { label: '需求', tag: '' },
    bug: { label: 'Bug', tag: 'tag-danger' },
    tech: { label: '技术问题', tag: 'tag-warning' }
  };

  var TYPE_ORDER = ['feature', 'requirement', 'bug', 'tech'];

  var local = { selectedId: null, workFilter: 'all' };

  /* ---------- 项目 ---------- */
  function progressOf(project) {
    var total = project.milestones.length;
    var done = project.milestones.filter(function (m) { return m.done; }).length;
    return { total: total, done: done, percent: total ? Math.round(done / total * 100) : 0 };
  }

  function currentProject() {
    var projects = DB.state.dev.projects;
    var exists = projects.some(function (p) { return p.id === local.selectedId; });
    if (!exists) {
      local.selectedId = projects.length ? projects[projects.length - 1].id : null;
    }
    return projects.find(function (p) { return p.id === local.selectedId; }) || null;
  }

  function projectRow(project) {
    var p = progressOf(project);
    return '<div class="list-item project-item' +
        (project.id === local.selectedId ? ' active' : '') +
        '" data-action="select-project" data-id="' + project.id + '">' +
      '<div class="row-between">' +
        '<b style="font-size:13px">' + U.esc(project.name) + '</b>' +
        '<span class="tag ' + (project.status === 'done' ? 'tag-success' : project.status === 'paused' ? 'tag-warning' : 'tag-primary') + '">' +
          (STATUS_LABEL[project.status] || '进行中') + '</span>' +
      '</div>' +
      '<div class="progress"><i style="width:' + p.percent + '%"></i></div>' +
      '<div class="project-meta"><span>里程碑 ' + p.done + ' / ' + p.total + '</span><span>' + p.percent + '%</span></div>' +
      '</div>';
  }

  function milestoneRow(m) {
    return '<div class="milestone' + (m.done ? ' done' : '') + '">' +
      '<input type="checkbox" data-action="toggle-milestone" data-id="' + m.id + '"' +
        (m.done ? ' checked' : '') + '>' +
      '<span class="grow" style="font-size:12.5px">' + U.esc(m.title) + '</span>' +
      '<button class="icon-btn danger" data-action="del-milestone" data-id="' + m.id + '" title="删除">删除</button>' +
      '</div>';
  }

  function detailHtml(project) {
    if (!project) {
      return '<div class="card">' +
        UI.empty('还没有选择项目', '在左侧新建或选择一个项目') +
        '</div>';
    }
    var p = progressOf(project);
    return '<div class="card">' +
      '<div class="card-head">' +
        '<div><div class="card-title">' + U.esc(project.name) + '</div>' +
          '<div class="card-sub">里程碑进度</div></div>' +
        '<div class="row">' +
          '<select class="select" style="width:100px" data-action="project-status">' +
            ['active', 'paused', 'done'].map(function (s) {
              return '<option value="' + s + '"' + (project.status === s ? ' selected' : '') + '>' +
                STATUS_LABEL[s] + '</option>';
            }).join('') +
          '</select>' +
          '<button class="btn btn-sm btn-danger" data-action="del-project">删除项目</button>' +
        '</div>' +
      '</div>' +
      '<div class="row-between small muted" style="margin-bottom:6px">' +
        '<span>' + p.done + ' / ' + p.total + ' 个里程碑已完成</span><b>' + p.percent + '%</b>' +
      '</div>' +
      '<div class="progress"><i style="width:' + p.percent + '%"></i></div>' +
      '<div class="list" style="margin-top:14px">' +
        (project.milestones.length
          ? project.milestones.map(milestoneRow).join('')
          : '<div class="small muted" style="padding:4px 0">还没有里程碑，先添加一个。</div>') +
      '</div>' +
      '<div style="margin-top:12px">' +
        '<button class="btn btn-primary btn-sm" data-action="open-milestone">添加里程碑</button>' +
      '</div>' +
      '</div>';
  }

  function findProject(id) {
    return DB.state.dev.projects.find(function (p) { return p.id === id; });
  }

  function openProjectModal() {
    UI.openModal({
      title: '新建项目',
      okText: '创建',
      bodyHtml: '<div class="modal-form">' +
        '<div class="field"><label class="field-label">项目名称 *</label>' +
          '<input class="input" id="project-name" maxlength="60" placeholder="例如：生活记录应用"></div>' +
        '</div>',
      onOk: function (body) {
        var name = body.querySelector('#project-name').value.trim();
        if (!name) {
          UI.toast('请填写项目名称', 'error');
          return false;
        }
        var project = { id: U.uid(), name: name, status: 'active', milestones: [] };
        DB.state.dev.projects.push(project);
        local.selectedId = project.id;
        DB.save();
        App.refresh();
        UI.toast('项目已创建', 'success');
      }
    });
  }

  function openMilestoneModal() {
    var project = currentProject();
    if (!project) return;
    UI.openModal({
      title: '添加里程碑 · ' + project.name,
      okText: '保存',
      bodyHtml: '<div class="modal-form">' +
        '<div class="field"><label class="field-label">里程碑名称 *</label>' +
          '<input class="input" id="milestone-title" maxlength="80" placeholder="例如：完成 PRD"></div>' +
        '</div>',
      onOk: function (body) {
        var title = body.querySelector('#milestone-title').value.trim();
        if (!title) {
          UI.toast('请填写里程碑名称', 'error');
          return false;
        }
        project.milestones.push({ id: U.uid(), title: title, done: false });
        DB.save();
        App.refresh();
        UI.toast('里程碑已添加', 'success');
      }
    });
  }

  /* ---------- 工作项 ---------- */
  function workStatusOptions(current) {
    return ['todo', 'doing', 'done'].map(function (s) {
      return '<option value="' + s + '"' + (current === s ? ' selected' : '') + '>' +
        WORK_STATUS[s].label + '</option>';
    }).join('');
  }

  function workItemCard(item) {
    var type = WORK_TYPES[item.type] || WORK_TYPES.feature;
    return '<div class="list-item" style="flex-direction:column;align-items:stretch;gap:6px">' +
      '<div class="row-between">' +
        '<div class="row" style="gap:8px;flex-wrap:wrap">' +
          '<span class="tag ' + type.tag + '">' + type.label + '</span>' +
          '<b class="work-title" style="font-size:13px;cursor:pointer" data-action="edit-work" ' +
            'data-id="' + item.id + '" title="点击编辑">' + U.esc(item.title) + '</b>' +
        '</div>' +
        '<div class="row">' +
          '<select class="prio" data-action="work-status" data-id="' + item.id + '">' +
            workStatusOptions(item.status || 'todo') + '</select>' +
          '<button class="icon-btn danger" data-action="del-work" data-id="' + item.id + '">删除</button>' +
        '</div>' +
      '</div>' +
      (item.description
        ? '<div class="small muted" style="white-space:pre-wrap;word-break:break-word">' +
          U.esc(item.description) + '</div>'
        : '') +
      '<div class="small muted">创建于 ' + U.esc(U.fmtDateTime(item.createdAt)) + '</div>' +
      '</div>';
  }

  function filteredWorkItems() {
    var items = DB.state.dev.workItems.slice().sort(function (a, b) {
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });
    if (local.workFilter === 'all') return items;
    return items.filter(function (i) { return i.type === local.workFilter; });
  }

  function workItemsHtml() {
    var filters = [{ key: 'all', label: '全部' }].concat(TYPE_ORDER.map(function (t) {
      return { key: t, label: WORK_TYPES[t].label };
    }));
    var items = filteredWorkItems();

    return '<div class="card">' +
      '<div class="card-head">' +
        '<div><div class="card-title">工作项</div>' +
          '<div class="card-sub">功能 / 需求 / Bug / 技术问题</div></div>' +
        '<button class="btn btn-primary btn-sm" data-action="open-work">新增工作项</button>' +
      '</div>' +
      '<div class="tabs" style="margin-bottom:12px">' +
        filters.map(function (f) {
          return '<button class="tab' + (local.workFilter === f.key ? ' active' : '') +
            '" data-action="work-filter" data-filter="' + f.key + '">' + f.label + '</button>';
        }).join('') +
      '</div>' +
      (items.length
        ? '<div class="list">' + items.map(workItemCard).join('') + '</div>'
        : UI.empty('该分类下暂无工作项', '点击「新增工作项」记录一件要做的事')) +
      '</div>';
  }

  function openWorkItemModal(item) {
    var editing = !!item;
    var data = item || { title: '', type: 'feature', description: '' };
    var typeOptions = TYPE_ORDER.map(function (t) {
      return '<option value="' + t + '"' + (data.type === t ? ' selected' : '') + '>' +
        WORK_TYPES[t].label + '</option>';
    }).join('');

    UI.openModal({
      title: editing ? '编辑工作项' : '新增工作项',
      okText: '保存',
      bodyHtml: '<div class="modal-form">' +
        '<div class="field"><label class="field-label">标题 *</label>' +
          '<input class="input" id="work-title" maxlength="100" value="' + U.esc(data.title || '') +
            '" placeholder="例如：登录按钮点击无响应"></div>' +
        '<div class="field"><label class="field-label">类型</label>' +
          '<select class="select" id="work-type">' + typeOptions + '</select></div>' +
        '<div class="field"><label class="field-label">描述</label>' +
          '<textarea class="textarea" id="work-desc" rows="4" maxlength="500" ' +
            'placeholder="补充背景、复现步骤或验收标准">' + U.esc(data.description || '') + '</textarea></div>' +
        '</div>',
      onOk: function (body) {
        var title = body.querySelector('#work-title').value.trim();
        var type = body.querySelector('#work-type').value;
        var description = body.querySelector('#work-desc').value.trim();
        if (!title) {
          UI.toast('请填写工作项标题', 'error');
          return false;
        }
        if (editing) {
          item.title = title;
          item.type = type;
          item.description = description;
        } else {
          DB.state.dev.workItems.push({
            id: U.uid(),
            title: title,
            type: type,
            description: description,
            status: 'todo',
            createdAt: U.nowISO()
          });
        }
        DB.save();
        App.refresh();
        UI.toast(editing ? '工作项已更新' : '工作项已添加', 'success');
      }
    });
  }

  function findWorkItem(id) {
    return DB.state.dev.workItems.find(function (i) { return i.id === id; });
  }

  /* ---------- 开发日志 ---------- */
  function logsHtml() {
    var logs = DB.state.dev.logs.slice().sort(function (a, b) {
      var d = String(b.date || '').localeCompare(String(a.date || ''));
      if (d !== 0) return d;
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    });

    return '<div class="card">' +
      '<div class="card-head">' +
        '<div><div class="card-title">开发日志</div>' +
          '<div class="card-sub">共 ' + logs.length + ' 条</div></div>' +
        '<button class="btn btn-primary btn-sm" data-action="open-log">写日志</button>' +
      '</div>' +
      (logs.length
        ? '<div class="list">' + logs.map(function (log) {
            return '<div class="list-item" style="align-items:flex-start">' +
              '<div class="grow">' +
                '<div class="small muted">' + U.esc(log.date) + '</div>' +
                '<div style="font-size:12.5px;white-space:pre-wrap;word-break:break-word">' +
                  U.esc(log.content) + '</div>' +
              '</div>' +
              '<button class="icon-btn danger" data-action="del-log" data-id="' + log.id + '">删除</button>' +
              '</div>';
          }).join('') + '</div>'
        : UI.empty('还没有开发日志', '记录今天做了什么、遇到什么问题')) +
      '</div>';
  }

  function openLogModal() {
    UI.openModal({
      title: '写开发日志',
      okText: '保存',
      bodyHtml: '<div class="modal-form">' +
        '<div class="field"><label class="field-label">日期 *</label>' +
          '<input type="date" class="input" id="log-date" value="' + U.todayStr() + '"></div>' +
        '<div class="field"><label class="field-label">内容 *</label>' +
          '<textarea class="textarea" id="log-content" rows="5" maxlength="1000" ' +
            'placeholder="今天做了什么、遇到什么问题、下一步计划"></textarea></div>' +
        '</div>',
      onOk: function (body) {
        var date = body.querySelector('#log-date').value;
        var content = body.querySelector('#log-content').value.trim();
        if (!date || !content) {
          UI.toast('请填写日期和日志内容', 'error');
          return false;
        }
        DB.state.dev.logs.push({
          id: U.uid(),
          date: date,
          content: content,
          createdAt: U.nowISO()
        });
        DB.save();
        App.refresh();
        UI.toast('日志已保存', 'success');
      }
    });
  }

  /* ---------- 渲染 ---------- */
  function render(root) {
    var project = currentProject();
    var projects = DB.state.dev.projects;

    root.innerHTML =
      '<div class="stack">' +
        '<div class="dev-layout">' +
          '<div class="card">' +
            '<div class="card-head">' +
              '<div><div class="card-title">项目</div><div class="card-sub">共 ' + projects.length + ' 个</div></div>' +
              '<button class="btn btn-primary btn-sm" data-action="open-project">新建项目</button>' +
            '</div>' +
            (projects.length
              ? '<div class="list">' + projects.map(projectRow).join('') + '</div>'
              : UI.empty('还没有项目', '新建第一个项目')) +
          '</div>' +
          detailHtml(project) +
        '</div>' +
        workItemsHtml() +
        logsHtml() +
      '</div>';

    root.onclick = onClick;
    root.onchange = onChange;
  }

  function onClick(e) {
    var el = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    var action = el.getAttribute('data-action');
    var id = el.getAttribute('data-id');

    if (action === 'open-project') {
      openProjectModal();
    } else if (action === 'select-project') {
      local.selectedId = id;
      App.refresh();
    } else if (action === 'del-project') {
      var project = currentProject();
      if (!project) return;
      UI.confirm({
        title: '删除项目',
        message: '确定删除项目「' + project.name + '」及其所有里程碑吗？',
        danger: true,
        okText: '删除'
      }).then(function (ok) {
        if (!ok) return;
        DB.state.dev.projects = DB.state.dev.projects.filter(function (p) { return p.id !== project.id; });
        local.selectedId = null;
        DB.save();
        App.refresh();
        UI.toast('项目已删除', 'success');
      });
    } else if (action === 'open-milestone') {
      openMilestoneModal();
    } else if (action === 'del-milestone') {
      var cur = currentProject();
      if (!cur) return;
      var ms = cur.milestones.find(function (m) { return m.id === id; });
      if (!ms) return;
      UI.confirm({
        title: '删除里程碑',
        message: '确定删除「' + ms.title + '」吗？',
        danger: true,
        okText: '删除'
      }).then(function (ok) {
        if (!ok) return;
        cur.milestones = cur.milestones.filter(function (m) { return m.id !== id; });
        DB.save();
        App.refresh();
      });
    } else if (action === 'open-work') {
      openWorkItemModal(null);
    } else if (action === 'edit-work') {
      var item = findWorkItem(id);
      if (item) openWorkItemModal(item);
    } else if (action === 'work-filter') {
      local.workFilter = el.getAttribute('data-filter') || 'all';
      App.refresh();
    } else if (action === 'del-work') {
      var target = findWorkItem(id);
      if (!target) return;
      UI.confirm({
        title: '删除工作项',
        message: '确定删除「' + target.title + '」吗？',
        danger: true,
        okText: '删除'
      }).then(function (ok) {
        if (!ok) return;
        DB.state.dev.workItems = DB.state.dev.workItems.filter(function (i) { return i.id !== id; });
        DB.save();
        App.refresh();
        UI.toast('已删除', 'success');
      });
    } else if (action === 'open-log') {
      openLogModal();
    } else if (action === 'del-log') {
      var log = DB.state.dev.logs.find(function (l) { return l.id === id; });
      if (!log) return;
      UI.confirm({
        title: '删除开发日志',
        message: '确定删除 ' + log.date + ' 的日志吗？',
        danger: true,
        okText: '删除'
      }).then(function (ok) {
        if (!ok) return;
        DB.state.dev.logs = DB.state.dev.logs.filter(function (l) { return l.id !== id; });
        DB.save();
        App.refresh();
        UI.toast('已删除', 'success');
      });
    }
  }

  function onChange(e) {
    var el = e.target;
    if (!el || !el.getAttribute) return;
    var action = el.getAttribute('data-action');
    var id = el.getAttribute('data-id');

    if (action === 'project-status') {
      var project = currentProject();
      if (!project) return;
      project.status = el.value;
      DB.save();
      App.refresh();
    } else if (action === 'toggle-milestone') {
      var cur = currentProject();
      if (!cur) return;
      var ms = cur.milestones.find(function (m) { return m.id === id; });
      if (!ms) return;
      ms.done = !!el.checked;
      DB.save();
      App.refresh();
    } else if (action === 'work-status') {
      var item = findWorkItem(id);
      if (!item) return;
      item.status = el.value;
      DB.save();
      App.refresh();
    }
  }

  App.modules.dev = {
    title: '开发工作',
    desc: '项目里程碑、工作项与开发日志',
    render: render
  };
})();