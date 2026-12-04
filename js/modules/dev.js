/* 开发工作：项目里程碑 + 代码片段 */
(function () {
  var App = window.App;
  var DB = window.DB;
  var U = window.U;
  var UI = window.UI;

  var STATUS_LABEL = { active: '进行中', paused: '暂停', done: '已完成' };
  var LANGUAGES = ['JavaScript', 'TypeScript', 'Python', 'HTML', 'CSS', 'SQL', 'Shell', '其他'];

  var local = { selectedId: null, expanded: {} };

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

  function snippetCard(sn) {
    var expanded = !!local.expanded[sn.id];
    return '<div class="snippet-card card' + (expanded ? ' expanded' : '') + '">' +
      '<div class="row-between">' +
        '<div class="grow">' +
          '<div class="card-title" style="font-size:13.5px">' + U.esc(sn.title) + '</div>' +
          '<div class="card-sub">' + U.esc(sn.language) + ' · ' + U.esc(U.fmtDateTime(sn.createdAt)) + '</div>' +
        '</div>' +
        '<div class="row">' +
          '<button class="btn btn-sm btn-ghost" data-action="copy-snippet" data-id="' + sn.id + '">复制</button>' +
          '<button class="btn btn-sm btn-ghost" data-action="toggle-snippet" data-id="' + sn.id + '">' +
            (expanded ? '收起' : '展开') + '</button>' +
          '<button class="icon-btn danger" data-action="del-snippet" data-id="' + sn.id + '" title="删除">删除</button>' +
        '</div>' +
      '</div>' +
      '<pre>' + U.esc(sn.code) + '</pre>' +
      '</div>';
  }

  function render(root) {
    var project = currentProject();
    var projects = DB.state.dev.projects;
    var snippets = DB.state.dev.snippets;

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
        '<div class="card">' +
          '<div class="card-head">' +
            '<div><div class="card-title">代码片段</div><div class="card-sub">共 ' + snippets.length + ' 条</div></div>' +
            '<button class="btn btn-primary" data-action="open-snippet">新增片段</button>' +
          '</div>' +
          (snippets.length
            ? '<div class="snippet-grid">' + snippets.map(snippetCard).join('') + '</div>'
            : UI.empty('还没有代码片段', '把常用代码收藏起来')) +
        '</div>' +
      '</div>';

    root.onclick = onClick;
    root.onchange = onChange;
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

  function copyText(text) {
    if (window.navigator.clipboard && typeof window.navigator.clipboard.writeText === 'function') {
      return window.navigator.clipboard.writeText(text)
        .then(function () { return true; })
        .catch(function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = typeof document.execCommand === 'function' && document.execCommand('copy');
      ta.remove();
      return !!ok;
    } catch (e) {
      return false;
    }
  }

  function openSnippetModal() {
    var bodyHtml =
      '<div class="modal-form">' +
        '<div class="field"><label class="field-label">标题</label>' +
          '<input class="input" id="snippet-title" maxlength="80" placeholder="例如：防抖函数"></div>' +
        '<div class="field"><label class="field-label">语言</label>' +
          '<select class="select" id="snippet-lang">' +
          LANGUAGES.map(function (l) {
            return '<option value="' + l + '">' + l + '</option>';
          }).join('') +
          '</select></div>' +
        '<div class="field"><label class="field-label">代码</label>' +
          '<textarea class="textarea" id="snippet-code" rows="9" spellcheck="false" ' +
          'placeholder="粘贴代码…"></textarea></div>' +
        '</div>';

    UI.openModal({
      title: '新增代码片段',
      okText: '保存',
      bodyHtml: bodyHtml,
      onOk: function (body) {
        var title = body.querySelector('#snippet-title').value.trim();
        var language = body.querySelector('#snippet-lang').value;
        var code = body.querySelector('#snippet-code').value;
        if (!title) {
          UI.toast('请填写标题', 'error');
          return false;
        }
        if (!code.trim()) {
          UI.toast('请填写代码内容', 'error');
          return false;
        }
        DB.state.dev.snippets.push({
          id: U.uid(),
          title: title,
          language: language,
          code: code,
          createdAt: U.nowISO()
        });
        DB.save();
        App.refresh();
        UI.toast('片段已保存', 'success');
      }
    });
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
    } else if (action === 'open-snippet') {
      openSnippetModal();
    } else if (action === 'toggle-snippet') {
      local.expanded[id] = !local.expanded[id];
      App.refresh();
    } else if (action === 'copy-snippet') {
      var sn = DB.state.dev.snippets.find(function (s) { return s.id === id; });
      if (!sn) return;
      copyText(sn.code).then(function (ok) {
        UI.toast(ok ? '代码已复制' : '复制失败，请手动选择', ok ? 'success' : 'error');
      });
    } else if (action === 'del-snippet') {
      var target = DB.state.dev.snippets.find(function (s) { return s.id === id; });
      if (!target) return;
      UI.confirm({
        title: '删除代码片段',
        message: '确定删除「' + target.title + '」吗？',
        danger: true,
        okText: '删除'
      }).then(function (ok) {
        if (!ok) return;
        DB.state.dev.snippets = DB.state.dev.snippets.filter(function (s) { return s.id !== id; });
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
    }
  }

  App.modules.dev = {
    title: '开发工作',
    desc: '项目里程碑与代码片段',
    render: render
  };
})();