/* 饮食计划：每日三餐 + 每周菜谱 */
(function () {
  var App = window.App;
  var DB = window.DB;
  var U = window.U;
  var UI = window.UI;

  var MEALS = [
    { key: 'breakfast', label: '早餐', short: '早' },
    { key: 'lunch', label: '午餐', short: '午' },
    { key: 'dinner', label: '晚餐', short: '晚' }
  ];

  var local = {
    tab: 'daily',
    date: U.todayStr(),
    menuYear: new Date().getFullYear(),
    menuMonth: new Date().getMonth()
  };

  function getRecord(date, create) {
    var rec = DB.state.diet.daily.find(function (d) { return d.date === date; });
    if (!rec && create) {
      rec = { date: date, breakfast: [], lunch: [], dinner: [] };
      DB.state.diet.daily.push(rec);
    }
    if (rec) {
      MEALS.forEach(function (m) {
        if (!Array.isArray(rec[m.key])) rec[m.key] = [];
      });
    }
    return rec || null;
  }

  function kcalOf(item) {
    return Number(item.kcal) || 0;
  }

  function mealKcal(rec, key) {
    if (!rec) return 0;
    return rec[key].reduce(function (sum, item) { return sum + kcalOf(item); }, 0);
  }

  function mealCard(rec, meal) {
    var items = rec ? rec[meal.key] : [];
    return '<div class="card meal-card">' +
      '<div class="meal-head">' +
        '<b>' + meal.label + '</b>' +
        '<span class="small muted">' + Math.round(mealKcal(rec, meal.key)) + ' kcal</span>' +
      '</div>' +
      (items.length
        ? '<div class="meal-items">' + items.map(function (item) {
            return '<div class="meal-item">' +
              '<span class="grow">' + U.esc(item.name) + '</span>' +
              '<span class="small muted">' + (item.kcal === '' || item.kcal == null ? '—' : Math.round(kcalOf(item)) + ' kcal') + '</span>' +
              '<button class="icon-btn danger" data-action="del-food" data-meal="' + meal.key +
                '" data-id="' + item.id + '" title="删除">×</button>' +
              '</div>';
          }).join('') + '</div>'
        : '<div class="small muted">还没有记录</div>') +
      '<div class="row" style="justify-content:flex-end">' +
        '<button class="btn btn-sm btn-primary" data-action="open-food" data-meal="' + meal.key + '">添加食物</button>' +
      '</div>' +
      '</div>';
  }

  function dailyTab() {
    var rec = getRecord(local.date, false);
    var total = 0;
    MEALS.forEach(function (m) { total += mealKcal(rec, m.key); });

    return '<div class="stack">' +
      '<div class="card">' +
        '<div class="card-head">' +
          '<div><div class="card-title">每日饮食记录</div>' +
            '<div class="card-sub">记录三餐，热量可选填</div></div>' +
          '<div class="tabs">' +
            '<button class="tab active" data-action="tab" data-tab="daily">每日记录</button>' +
            '<button class="tab" data-action="tab" data-tab="menu">周菜谱</button>' +
          '</div>' +
        '</div>' +
        '<div class="form-row">' +
          '<input type="date" class="input" id="diet-date" style="width:160px" value="' + U.esc(local.date) + '">' +
          '<span class="tag tag-primary">当日合计 <b style="margin-left:4px">' + Math.round(total) + '</b> kcal</span>' +
        '</div>' +
      '</div>' +
      '<div class="meal-grid">' + MEALS.map(function (m) { return mealCard(rec, m); }).join('') + '</div>' +
      '</div>';
  }

  function shiftMenuMonth(delta) {
    var d = new Date(local.menuYear, local.menuMonth + delta, 1);
    local.menuYear = d.getFullYear();
    local.menuMonth = d.getMonth();
  }

  function menuCell(iso) {
    var key = U.weekKeyOf(iso);
    var day = DB.state.diet.weeklyMenu[key] || {};
    var rec = DB.state.diet.daily.find(function (r) { return r.date === iso; });
    var html = '';

    MEALS.forEach(function (m) {
      if (day[m.key]) {
        html += '<div class="cal-menu-line" title="' + U.esc(m.label + '：' + day[m.key]) + '">' +
          '<b>' + m.short + '</b>' + U.esc(day[m.key]) + '</div>';
      }
    });
    if (!html) html = '<div class="cal-menu-line muted">未安排</div>';

    if (rec) {
      var total = 0;
      MEALS.forEach(function (m) { total += mealKcal(rec, m.key); });
      if (total > 0) {
        html += '<span class="cal-badge">' + Math.round(total) + ' kcal</span>';
      }
    }
    return html;
  }

  function menuTab() {
    return '<div class="card">' +
      '<div class="card-head">' +
        '<div><div class="card-title">每周菜谱</div>' +
          '<div class="card-sub">按周循环安排三餐，点击日期编辑</div></div>' +
        '<div class="tabs">' +
          '<button class="tab" data-action="tab" data-tab="daily">每日记录</button>' +
          '<button class="tab active" data-action="tab" data-tab="menu">周菜谱</button>' +
        '</div>' +
      '</div>' +
      '<div class="cal-toolbar">' +
        '<button class="btn btn-sm btn-ghost" data-action="menu-prev" title="上个月">‹</button>' +
        '<b class="cal-title" data-role="menu-title">' +
          local.menuYear + '年' + (local.menuMonth + 1) + '月</b>' +
        '<button class="btn btn-sm btn-ghost" data-action="menu-next" title="下个月">›</button>' +
        '<button class="btn btn-sm btn-ghost" data-action="menu-today">今天</button>' +
      '</div>' +
      UI.monthCalendar({
        year: local.menuYear,
        month: local.menuMonth,
        cellAction: 'edit-menu-day',
        cell: menuCell
      }) +
      '</div>';
  }

  function openMenuModal(dayKey, date) {
    var menu = DB.state.diet.weeklyMenu;
    var day = menu[dayKey] || { breakfast: '', lunch: '', dinner: '' };

    UI.openModal({
      title: '编辑' + U.weekLabels[dayKey] + '菜谱' + (date ? ' · ' + date : ''),
      okText: '保存',
      bodyHtml: '<div class="modal-form">' +
        '<div class="small muted">按星期设置菜谱，之后每个' + U.weekLabels[dayKey] + '都会生效。</div>' +
        MEALS.map(function (m) {
          return '<div class="field"><label class="field-label">' + m.label + '</label>' +
            '<input class="input" id="menu-' + m.key + '" maxlength="80" ' +
              'value="' + U.esc(day[m.key] || '') + '" placeholder="吃什么"></div>';
        }).join('') +
        '</div>',
      onOk: function (body) {
        var next = {};
        MEALS.forEach(function (m) {
          next[m.key] = body.querySelector('#menu-' + m.key).value.trim();
        });
        menu[dayKey] = next;
        DB.save();
        App.refresh();
        UI.toast('菜谱已保存', 'success');
      }
    });
  }

  function render(root) {
    root.innerHTML = local.tab === 'menu' ? menuTab() : dailyTab();
    root.onclick = onClick;
    root.onchange = onChange;
  }

  function openFoodModal(mealKey) {
    var meal = MEALS.find(function (m) { return m.key === mealKey; }) || MEALS[0];
    UI.openModal({
      title: '添加食物 · ' + meal.label,
      okText: '保存',
      bodyHtml: '<div class="modal-form">' +
        '<div class="field"><label class="field-label">食物名称 *</label>' +
          '<input class="input" id="food-name" maxlength="40" placeholder="例如：鸡蛋"></div>' +
        '<div class="field"><label class="field-label">热量（kcal，选填）</label>' +
          '<input class="input" id="food-kcal" placeholder="例如：100"></div>' +
        '</div>',
      onOk: function (body) {
        var name = body.querySelector('#food-name').value.trim();
        var kcalValue = body.querySelector('#food-kcal').value.trim();
        if (!name) {
          UI.toast('请填写食物名称', 'error');
          return false;
        }
        var kcal = null;
        if (kcalValue !== '') {
          kcal = U.num(kcalValue, 0);
          if (kcal === null) {
            UI.toast('热量需为不小于 0 的数字', 'error');
            return false;
          }
        }
        var rec = getRecord(local.date, true);
        rec[mealKey].push({
          id: U.uid(),
          name: name,
          kcal: kcal === null ? '' : kcal
        });
        DB.save();
        App.refresh();
        UI.toast('已添加', 'success');
      }
    });
  }

  function onClick(e) {
    var el = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    var action = el.getAttribute('data-action');

    if (action === 'tab') {
      local.tab = el.getAttribute('data-tab') === 'menu' ? 'menu' : 'daily';
      App.refresh();
    } else if (action === 'menu-prev') {
      shiftMenuMonth(-1);
      App.refresh();
    } else if (action === 'menu-next') {
      shiftMenuMonth(1);
      App.refresh();
    } else if (action === 'menu-today') {
      local.menuYear = new Date().getFullYear();
      local.menuMonth = new Date().getMonth();
      App.refresh();
    } else if (action === 'edit-menu-day') {
      openMenuModal(el.getAttribute('data-weekday'), el.getAttribute('data-date'));
    } else if (action === 'open-food') {
      openFoodModal(el.getAttribute('data-meal'));
    } else if (action === 'del-food') {
      var mealKey = el.getAttribute('data-meal');
      var id = el.getAttribute('data-id');
      var rec = getRecord(local.date, false);
      if (!rec) return;
      var item = rec[mealKey].find(function (i) { return i.id === id; });
      if (!item) return;
      UI.confirm({
        title: '删除食物记录',
        message: '确定删除「' + item.name + '」吗？',
        danger: true,
        okText: '删除'
      }).then(function (ok) {
        if (!ok) return;
        rec[mealKey] = rec[mealKey].filter(function (i) { return i.id !== id; });
        DB.save();
        App.refresh();
      });
    }
  }

  function onChange(e) {
    var el = e.target;
    if (!el || !el.getAttribute) return;

    if (el.id === 'diet-date') {
      local.date = el.value || U.todayStr();
      App.refresh();
    }
  }

  App.modules.diet = {
    title: '饮食计划',
    desc: '每日三餐与每周菜谱',
    render: render
  };
})();