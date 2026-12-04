/* 自媒体：选题池 + 发文计划 */
(function () {
  var App = window.App;
  var DB = window.DB;
  var U = window.U;
  var UI = window.UI;

  var STATUS = {
    todo: { label: '待写', tag: '' },
    draft: { label: '草稿', tag: 'tag-warning' },
    published: { label: '已发', tag: 'tag-success' }
  };
  var NEXT = { todo: 'draft', draft: 'published', published: null };
  var NEXT_LABEL = { todo: '转为草稿', draft: '标记已发' };

  function shortDate(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return (d.getMonth() + 1) + '月' + d.getDate() + '日';
  }

  function ideaCard(idea) {
    var st = STATUS[idea.status] || STATUS.todo;
    var next = NEXT[idea.status];
    return '<div class="kanban-card">' +
      '<div class="kanban-title">' + U.esc(idea.title) + '</div>' +
      '<div class="kanban-meta">' +
        '<span class="tag">' + U.esc(idea.platform || '未指定平台') + '</span>' +
        '<span>' + U.esc(shortDate(idea.createdAt)) + '</span>' +
      '</div>' +
      '<div class="kanban-actions">' +
        (next
          ? '<button class="btn btn-sm btn-ghost" data-action="advance" data-id="' + idea.id + '">' +
            NEXT_LABEL[idea.status] + '</button>'
          : '<span class="tag ' + st.tag + '">' + st.label + '</span>') +
        '<button class="icon-btn danger" data-action="del-idea" data-id="' + idea.id + '" title="删除">删除</button>' +
      '</div>' +
      '</div>';
  }

  function column(status, title) {
    var list = DB.state.media.ideas.filter(function (i) { return i.status === status; });
    return '<div class="kanban-col">' +
      '<div class="kanban-head"><b>' + title + '</b><span>' + list.length + '</span></div>' +
      (list.length
        ? list.map(ideaCard).join('')
        : '<div class="small muted" style="padding:6px 4px">暂无选题</div>') +
      '</div>';
  }

  function planRow(item) {
    var published = item.status === 'published';
    return '<div class="list-item">' +
      '<div class="grow">' +
        '<div style="font-size:13px">' + U.esc(item.title) + '</div>' +
        '<div class="small muted" style="margin-top:2px">' +
          U.esc(item.date || '未定日期') + ' · ' + U.esc(item.platform || '未指定平台') +
          ' · <span class="tag ' + (published ? 'tag-success' : '') + '">' +
          (published ? '已发' : '未发') + '</span>' +
        '</div>' +
      '</div>' +
      '<button class="btn btn-sm btn-ghost" data-action="toggle-plan" data-id="' + item.id + '">' +
        (published ? '标记未发' : '标记已发') + '</button>' +
      '<button class="icon-btn danger" data-action="del-plan" data-id="' + item.id + '" title="删除">删除</button>' +
      '</div>';
  }

  function render(root) {
    var plan = DB.state.media.publishPlan.slice().sort(function (a, b) {
      return String(a.date || '').localeCompare(String(b.date || ''));
    });

    root.innerHTML =
      '<div class="media-layout">' +
        '<div class="card">' +
          '<div class="card-head">' +
            '<div><div class="card-title">选题池</div><div class="card-sub">待写 → 草稿 → 已发</div></div>' +
            '<button class="btn btn-primary btn-sm" data-action="open-idea">新增选题</button>' +
          '</div>' +
          '<div class="kanban">' +
            column('todo', '待写') + column('draft', '草稿') + column('published', '已发') +
          '</div>' +
        '</div>' +
        '<div class="card">' +
          '<div class="card-head">' +
            '<div><div class="card-title">发文计划</div><div class="card-sub">按日期排序</div></div>' +
            '<button class="btn btn-primary btn-sm" data-action="open-plan">新增计划</button>' +
          '</div>' +
          (plan.length
            ? '<div class="list">' + plan.map(planRow).join('') + '</div>'
            : UI.empty('还没有发文计划', '安排下一篇内容什么时候发')) +
        '</div>' +
      '</div>';

    root.onclick = onClick;
  }

  function openIdeaModal() {
    UI.openModal({
      title: '新增选题',
      okText: '保存',
      bodyHtml: '<div class="modal-form">' +
        '<div class="field"><label class="field-label">选题标题 *</label>' +
          '<input class="input" id="idea-title" maxlength="120" placeholder="例如：如何做时间管理"></div>' +
        '<div class="field"><label class="field-label">平台</label>' +
          '<input class="input" id="idea-platform" maxlength="30" placeholder="选填，例如 B站"></div>' +
        '</div>',
      onOk: function (body) {
        var title = body.querySelector('#idea-title').value.trim();
        var platform = body.querySelector('#idea-platform').value.trim();
        if (!title) {
          UI.toast('请填写选题标题', 'error');
          return false;
        }
        DB.state.media.ideas.push({
          id: U.uid(),
          title: title,
          platform: platform,
          status: 'todo',
          createdAt: U.nowISO()
        });
        DB.save();
        App.refresh();
        UI.toast('选题已添加', 'success');
      }
    });
  }

  function openPlanModal() {
    UI.openModal({
      title: '新增发文计划',
      okText: '保存',
      bodyHtml: '<div class="modal-form">' +
        '<div class="field"><label class="field-label">日期 *</label>' +
          '<input type="date" class="input" id="plan-date" value="' + U.todayStr() + '"></div>' +
        '<div class="field"><label class="field-label">平台</label>' +
          '<input class="input" id="plan-platform" maxlength="30" placeholder="例如：公众号"></div>' +
        '<div class="field"><label class="field-label">内容标题 *</label>' +
          '<input class="input" id="plan-title" maxlength="120" placeholder="这篇内容讲什么"></div>' +
        '</div>',
      onOk: function (body) {
        var date = body.querySelector('#plan-date').value;
        var platform = body.querySelector('#plan-platform').value.trim();
        var title = body.querySelector('#plan-title').value.trim();
        if (!date || !title) {
          UI.toast('请填写日期和标题', 'error');
          return false;
        }
        DB.state.media.publishPlan.push({
          id: U.uid(),
          date: date,
          platform: platform,
          title: title,
          status: 'pending'
        });
        DB.save();
        App.refresh();
        UI.toast('发文计划已添加', 'success');
      }
    });
  }

  function findIdea(id) {
    return DB.state.media.ideas.find(function (i) { return i.id === id; });
  }

  function findPlan(id) {
    return DB.state.media.publishPlan.find(function (p) { return p.id === id; });
  }

  function onClick(e) {
    var el = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    var action = el.getAttribute('data-action');
    var id = el.getAttribute('data-id');

    if (action === 'open-idea') {
      openIdeaModal();
    } else if (action === 'open-plan') {
      openPlanModal();
    } else if (action === 'advance') {
      var idea = findIdea(id);
      if (!idea) return;
      var next = NEXT[idea.status];
      if (!next) return;
      idea.status = next;
      DB.save();
      App.refresh();
    } else if (action === 'del-idea') {
      var target = findIdea(id);
      if (!target) return;
      UI.confirm({
        title: '删除选题',
        message: '确定删除「' + target.title + '」吗？',
        danger: true,
        okText: '删除'
      }).then(function (ok) {
        if (!ok) return;
        DB.state.media.ideas = DB.state.media.ideas.filter(function (i) { return i.id !== id; });
        DB.save();
        App.refresh();
        UI.toast('已删除', 'success');
      });
    } else if (action === 'toggle-plan') {
      var item = findPlan(id);
      if (!item) return;
      item.status = item.status === 'published' ? 'pending' : 'published';
      DB.save();
      App.refresh();
    } else if (action === 'del-plan') {
      var planItem = findPlan(id);
      if (!planItem) return;
      UI.confirm({
        title: '删除发文计划',
        message: '确定删除「' + planItem.title + '」吗？',
        danger: true,
        okText: '删除'
      }).then(function (ok) {
        if (!ok) return;
        DB.state.media.publishPlan = DB.state.media.publishPlan.filter(function (p) { return p.id !== id; });
        DB.save();
        App.refresh();
        UI.toast('已删除', 'success');
      });
    }
  }

  App.modules.media = {
    title: '自媒体',
    desc: '选题池与发文计划',
    render: render
  };
})();