/* 首页总览 */
(function () {
  var App = window.App;
  var DB = window.DB;
  var U = window.U;
  var UI = window.UI;

  var PRIORITY_ORDER = { high: 0, medium: 1, low: 2 };
  var PRIORITY_LABEL = { high: '高', medium: '中', low: '低' };
  var PRIORITY_TAG = { high: 'tag-danger', medium: 'tag-warning', low: 'tag-success' };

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

  function greeting() {
    var h = new Date().getHours();
    if (h < 6) return '凌晨好';
    if (h < 12) return '上午好';
    if (h < 14) return '中午好';
    if (h < 18) return '下午好';
    return '晚上好';
  }

  function card(opts) {
    return '<div class="card hoverable">' +
      '<div class="card-head">' +
        '<div>' +
          '<div class="card-title">' + U.esc(opts.title) + '</div>' +
          (opts.sub ? '<div class="card-sub">' + U.esc(opts.sub) + '</div>' : '') +
        '</div>' +
        (opts.nav
          ? '<button class="btn btn-sm btn-ghost" data-nav="' + opts.nav + '">查看全部</button>'
          : '') +
      '</div>' +
      opts.body +
      '</div>';
  }

  function taskRow(t) {
    return '<div class="list-item home-task">' +
      '<input type="checkbox" class="task-check" data-action="toggle-task" data-id="' + t.id + '"' +
        (t.done ? ' checked' : '') + '>' +
      '<span class="grow clamp-1' + (t.done ? ' muted' : '') + '" style="font-size:13px">' +
        U.esc(t.text) + '</span>' +
      '<span class="tag ' + (PRIORITY_TAG[t.priority] || 'tag-warning') + '">' +
        (PRIORITY_LABEL[t.priority] || '中') + '</span>' +
      '</div>';
  }

  function planCard() {
    var tasks = sortedTasks().slice(0, 5);
    return card({
      title: '今日计划',
      sub: '未完成优先，最多显示 5 条',
      nav: 'plan',
      body: tasks.length
        ? '<div class="list">' + tasks.map(taskRow).join('') + '</div>'
        : UI.empty('今天还没有待办', '去「今日计划」添加')
    });
  }

  function memoCard() {
    var memos = DB.state.memos.slice().sort(function (a, b) {
      return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
    }).slice(0, 5);

    var body =
      '<div class="form-row" style="margin-bottom:10px;justify-content:flex-end">' +
        '<button class="btn btn-primary btn-sm" data-action="open-memo">添加备忘</button>' +
      '</div>';

    body += memos.length
      ? '<div class="list">' + memos.map(function (m) {
          return '<div class="list-item">' +
            '<span class="grow" style="font-size:12.5px;word-break:break-word">' + U.esc(m.text) + '</span>' +
            '<button class="icon-btn danger" data-action="del-memo" data-id="' + m.id + '" title="删除">删除</button>' +
            '</div>';
        }).join('') + '</div>'
      : '<div class="small muted">暂无备忘，随手记点什么。</div>';

    return card({ title: '快速备忘', sub: '最近 5 条', body: body });
  }

  function mediaCard() {
    var ideas = DB.state.media.ideas;
    function count(status) {
      return ideas.filter(function (i) { return i.status === status; }).length;
    }
    return card({
      title: '自媒体',
      sub: '选题池状态',
      nav: 'media',
      body: '<div class="row" style="flex-wrap:wrap">' +
        '<span class="tag">待写 <b style="margin-left:4px">' + count('todo') + '</b></span>' +
        '<span class="tag tag-warning">草稿 <b style="margin-left:4px">' + count('draft') + '</b></span>' +
        '<span class="tag tag-success">已发 <b style="margin-left:4px">' + count('published') + '</b></span>' +
        '</div>' +
        '<div class="small muted" style="margin-top:10px">发文计划 ' +
          DB.state.media.publishPlan.length + ' 条</div>'
    });
  }

  function devCard() {
    var projects = DB.state.dev.projects;
    var active = projects.filter(function (p) { return p.status === 'active'; }).length;
    var latest = projects[projects.length - 1];
    return card({
      title: '开发工作',
      sub: '项目、工作项与日志',
      nav: 'dev',
      body: '<div class="row-between" style="margin-bottom:8px">' +
          '<span class="small muted">进行中项目</span><b>' + active + ' 个</b></div>' +
        (latest
          ? '<div class="small">最近项目：' + U.esc(latest.name) + '</div>'
          : '<div class="small muted">还没有项目</div>') +
        '<div class="small muted" style="margin-top:8px">工作项 ' +
          DB.state.dev.workItems.length + ' 条 · 日志 ' +
          DB.state.dev.logs.length + ' 条</div>'
    });
  }

  function consultingCard() {
    var list = DB.state.consulting;
    var pending = list.filter(function (c) { return c.status === 'pending'; }).length;
    var processing = list.filter(function (c) { return c.status === 'processing'; }).length;
    return card({
      title: '咨询工作',
      sub: '待处理与处理中',
      nav: 'consulting',
      body: '<div class="row" style="flex-wrap:wrap">' +
        '<span class="tag tag-danger">待处理 <b style="margin-left:4px">' + pending + '</b></span>' +
        '<span class="tag tag-warning">处理中 <b style="margin-left:4px">' + processing + '</b></span>' +
        '</div>' +
        (pending === 0 && processing === 0
          ? '<div class="small muted" style="margin-top:10px">所有咨询都已解决</div>'
          : '')
    });
  }

  function fitnessCard() {
    var date = U.todayStr();
    var key = U.weekKeyOf(date);
    var dayPlan = (DB.state.fitness.dayPlans || []).find(function (p) { return p.date === date; });
    var dayItems = dayPlan ? dayPlan.items : [];
    var skipped = (DB.state.fitness.skippedDates || []).indexOf(date) !== -1;
    var weeklyItems = skipped ? [] : (DB.state.fitness.weeklyPlan[key] || []);
    var items = dayItems.concat(weeklyItems);
    var body;
    if (items.length) {
      body = '<div class="small" style="margin-bottom:8px">' + U.weekLabels[key] + '训练安排</div>' +
        '<div class="row" style="flex-wrap:wrap">' +
        items.slice(0, 3).map(function (it) {
          return '<span class="tag tag-primary">' + U.esc(it.name) +
            (it.sets ? ' ' + U.esc(it.sets) + '组' : '') + '</span>';
        }).join('') +
        (items.length > 3 ? '<span class="tag">+' + (items.length - 3) + ' 项</span>' : '') +
        '</div>' +
        (skipped ? '<div class="small muted" style="margin-top:8px">每周计划已跳过</div>' : '');
    } else if (skipped) {
      body = '<div class="small muted">今天已跳过训练</div>';
    } else {
      body = '<div class="small muted">今天没有安排训练</div>';
    }
    return card({ title: '健身计划', sub: '今日安排', nav: 'fitness', body: body });
  }

  function dietCard() {
    var today = U.todayStr();
    var rec = DB.state.diet.daily.find(function (d) { return d.date === today; });
    var meals = rec ? [rec.breakfast || [], rec.lunch || [], rec.dinner || []] : [];
    var recorded = meals.filter(function (m) { return m.length > 0; }).length;
    var kcal = 0;
    meals.forEach(function (m) {
      m.forEach(function (item) { kcal += Number(item.kcal) || 0; });
    });
    var body = rec
      ? '<div class="row-between" style="margin-bottom:8px">' +
          '<span class="small muted">已记录餐数</span><b>' + recorded + ' / 3</b></div>' +
        '<div class="small muted">热量小计 ' + Math.round(kcal) + ' kcal</div>'
      : '<div class="small muted">今天还没有记录饮食</div>';
    return card({ title: '饮食计划', sub: '今日三餐', nav: 'diet', body: body });
  }

  function gamesCard() {
    var playing = DB.state.games.playing;
    var current = playing[0];
    var body = current
      ? '<div class="row-between" style="margin-bottom:8px">' +
          '<span style="font-size:13px">' + U.esc(current.name) + '</span>' +
          '<b class="small">' + (Number(current.progress) || 0) + '%</b></div>' +
        '<div class="progress"><i style="width:' + Math.max(0, Math.min(100, Number(current.progress) || 0)) + '%"></i></div>' +
        (playing.length > 1 ? '<div class="small muted" style="margin-top:8px">另有 ' + (playing.length - 1) + ' 款在玩</div>' : '')
      : '<div class="small muted">没有在玩的游戏</div>';
    return card({ title: '游戏娱乐', sub: '在玩进度', nav: 'games', body: body });
  }

  function render(root) {
    var tasks = DB.state.tasks;
    var total = tasks.length;
    var done = tasks.filter(function (t) { return t.done; }).length;
    var percent = total ? Math.round(done / total * 100) : 0;

    root.innerHTML =
      '<div class="stack">' +
        '<div class="card hero">' +
          '<div>' +
            '<h2>' + greeting() + '</h2>' +
            '<p class="muted small">今天是 ' + U.fmtFullDate() + '</p>' +
          '</div>' +
          '<div class="hero-progress">' +
            '<div class="row-between"><span>今日待办完成度</span><b id="home-percent">' + percent + '%</b></div>' +
            '<div class="progress"><i style="width:' + percent + '%"></i></div>' +
            '<div class="small muted" style="margin-top:6px">已完成 ' + done + ' / ' + total + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="grid grid-auto">' +
          planCard() + memoCard() + mediaCard() + devCard() +
          consultingCard() + fitnessCard() + dietCard() + gamesCard() +
        '</div>' +
      '</div>';

    root.onclick = onClick;
    root.onchange = onChange;
  }

  function refresh() {
    App.refresh();
  }

  function openMemoModal() {
    UI.openModal({
      title: '添加备忘',
      okText: '保存',
      bodyHtml: '<div class="modal-form">' +
        '<div class="field"><label class="field-label">内容 *</label>' +
          '<textarea class="textarea" id="memo-text" rows="3" maxlength="200" ' +
            'placeholder="随手记点什么"></textarea></div>' +
        '</div>',
      onOk: function (body) {
        var text = body.querySelector('#memo-text').value.trim();
        if (!text) {
          UI.toast('请填写备忘内容', 'error');
          return false;
        }
        DB.state.memos.push({ id: U.uid(), text: text, createdAt: U.nowISO() });
        DB.save();
        App.refresh();
        UI.toast('备忘已添加', 'success');
      }
    });
  }

  function onClick(e) {
    var nav = e.target.closest ? e.target.closest('[data-nav]') : null;
    if (nav) {
      App.router.go(nav.getAttribute('data-nav'));
      return;
    }

    var el = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    var action = el.getAttribute('data-action');

    if (action === 'open-memo') {
      openMemoModal();
    } else if (action === 'del-memo') {
      var id = el.getAttribute('data-id');
      var memo = DB.state.memos.find(function (m) { return m.id === id; });
      if (!memo) return;
      UI.confirm({
        title: '删除备忘',
        message: '确定删除「' + memo.text + '」吗？',
        danger: true,
        okText: '删除'
      }).then(function (ok) {
        if (!ok) return;
        DB.state.memos = DB.state.memos.filter(function (m) { return m.id !== id; });
        DB.save();
        refresh();
      });
    }
  }

  function onChange(e) {
    var el = e.target;
    if (!el || !el.getAttribute) return;
    if (el.getAttribute('data-action') === 'toggle-task') {
      var id = el.getAttribute('data-id');
      var task = DB.state.tasks.find(function (t) { return t.id === id; });
      if (!task) return;
      task.done = !!el.checked;
      DB.save();
      refresh();
    }
  }

  App.modules.home = {
    title: '首页总览',
    desc: '今天的安排与各模块动态',
    render: render
  };
})();