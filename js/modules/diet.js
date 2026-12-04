/* 饮食计划：每日三餐 + 每周菜谱 */
(function () {
  var App = window.App;
  var DB = window.DB;
  var U = window.U;
  var UI = window.UI;

  var MEALS = [
    { key: 'breakfast', label: '早餐' },
    { key: 'lunch', label: '午餐' },
    { key: 'dinner', label: '晚餐' }
  ];

  var local = { tab: 'daily', date: U.todayStr() };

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
      '<div class="form-row">' +
        '<input class="input grow" id="diet-name-' + meal.key + '" placeholder="食物" maxlength="40">' +
        '<input class="input" id="diet-kcal-' + meal.key + '" placeholder="kcal" style="width:70px">' +
        '<button class="btn btn-sm btn-primary" data-action="add-food" data-meal="' + meal.key + '">添加</button>' +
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

  function menuTab() {
    var menu = DB.state.diet.weeklyMenu;
    var cols = U.weekKeys.map(function (key) {
      var day = menu[key] || { breakfast: '', lunch: '', dinner: '' };
      return '<div class="menu-col">' +
        '<div class="day-title"><b>' + U.weekLabels[key] + '</b></div>' +
        MEALS.map(function (m) {
          return '<div>' +
            '<div class="menu-label">' + m.label + '</div>' +
            '<input class="input" data-menu-day="' + key + '" data-menu-meal="' + m.key + '" ' +
              'value="' + U.esc(day[m.key] || '') + '" placeholder="吃什么">' +
            '</div>';
        }).join('') +
        '</div>';
    }).join('');

    return '<div class="card">' +
      '<div class="card-head">' +
        '<div><div class="card-title">每周菜谱</div><div class="card-sub">提前安排一周三餐</div></div>' +
        '<div class="tabs">' +
          '<button class="tab" data-action="tab" data-tab="daily">每日记录</button>' +
          '<button class="tab active" data-action="tab" data-tab="menu">周菜谱</button>' +
        '</div>' +
      '</div>' +
      '<div class="menu-grid">' + cols + '</div>' +
      '</div>';
  }

  function render(root) {
    root.innerHTML = local.tab === 'menu' ? menuTab() : dailyTab();
    root.onclick = onClick;
    root.onchange = onChange;
    root.onkeydown = onKeyDown;
  }

  function addFood(mealKey) {
    var nameEl = document.getElementById('diet-name-' + mealKey);
    var kcalEl = document.getElementById('diet-kcal-' + mealKey);
    if (!nameEl) return;
    var name = nameEl.value.trim();
    if (!name) {
      nameEl.focus();
      return;
    }
    var kcal = null;
    if (kcalEl && kcalEl.value.trim() !== '') {
      kcal = U.num(kcalEl.value, 0);
      if (kcal === null) {
        UI.toast('热量需为不小于 0 的数字', 'error');
        kcalEl.focus();
        return;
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
    var next = document.getElementById('diet-name-' + mealKey);
    if (next) next.focus();
  }

  function onClick(e) {
    var el = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    var action = el.getAttribute('data-action');

    if (action === 'tab') {
      local.tab = el.getAttribute('data-tab') === 'menu' ? 'menu' : 'daily';
      App.refresh();
    } else if (action === 'add-food') {
      addFood(el.getAttribute('data-meal'));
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
      return;
    }

    var day = el.getAttribute('data-menu-day');
    var meal = el.getAttribute('data-menu-meal');
    if (day && meal) {
      if (!DB.state.diet.weeklyMenu[day]) {
        DB.state.diet.weeklyMenu[day] = { breakfast: '', lunch: '', dinner: '' };
      }
      DB.state.diet.weeklyMenu[day][meal] = el.value;
      DB.save();
    }
  }

  function onKeyDown(e) {
    if (!e.target || e.key !== 'Enter' || e.isComposing) return;
    var id = e.target.id || '';
    if (id.indexOf('diet-name-') === 0) {
      e.preventDefault();
      addFood(id.replace('diet-name-', ''));
    }
  }

  App.modules.diet = {
    title: '饮食计划',
    desc: '每日三餐与每周菜谱',
    render: render
  };
})();