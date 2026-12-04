/* 应用启动：导航、主题、页面渲染 */
(function () {
  var U = window.U;
  var App = window.App;

  var ICONS = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg>',
    plan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="17" rx="3"/><path d="M8 9h8M8 13h5"/><path d="m14.5 16.5 1.6 1.6 3-3"/></svg>',
    media: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L18 10l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/></svg>',
    dev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m8 8-4 4 4 4"/><path d="m16 8 4 4-4 4"/><path d="m13 5-2 14"/></svg>',
    consulting: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4V5Z"/></svg>',
    fitness: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8v8M4 10v4M18 8v8M20 10v4M6 12h12"/></svg>',
    diet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11h18c0 5-4 9-9 9s-9-4-9-9Z"/><path d="M9 7c0-1.5 1-2 1-3"/></svg>',
    games: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10v5M4.5 12.5h5"/><circle cx="16" cy="11" r="1"/><circle cx="18.5" cy="14" r="1"/></svg>',
    settings: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/></svg>'
  };

  App.nav = [
    { title: '总览', items: [{ key: 'home', label: '首页总览' }] },
    { title: '计划', items: [{ key: 'plan', label: '今日计划' }] },
    {
      title: '工作',
      items: [
        { key: 'media', label: '自媒体' },
        { key: 'dev', label: '开发工作' },
        { key: 'consulting', label: '咨询工作' }
      ]
    },
    {
      title: '生活',
      items: [
        { key: 'fitness', label: '健身计划' },
        { key: 'diet', label: '饮食计划' },
        { key: 'games', label: '游戏娱乐' }
      ]
    },
    { title: '系统', items: [{ key: 'settings', label: '数据与设置' }] }
  ];

  App.applyTheme = function () {
    var theme = (window.DB.state && window.DB.state.settings.theme) || 'light';
    document.documentElement.setAttribute('data-theme', theme);
  };

  App.renderNav = function () {
    var nav = document.getElementById('nav');
    if (!nav) return;
    var current = App.router ? App.router.current : 'home';
    nav.innerHTML = App.nav.map(function (group) {
      var items = group.items.map(function (item) {
        var active = item.key === current ? ' active' : '';
        var icon = ICONS[item.key] || '';
        return '<button type="button" class="nav-item' + active + '" data-route="' + item.key + '"' +
          (active ? ' aria-current="page"' : '') + '>' +
          '<span class="nav-ico">' + icon + '</span>' +
          '<span>' + U.esc(item.label) + '</span>' +
          '</button>';
      }).join('');
      return '<div class="nav-group"><div class="nav-group-title">' + U.esc(group.title) + '</div>' + items + '</div>';
    }).join('');
  };

  App.renderPage = function (key) {
    var mod = App.modules[key] || App.modules.home;
    var titleEl = document.getElementById('page-title');
    var subEl = document.getElementById('page-subtitle');
    var view = document.getElementById('view');
    if (titleEl) titleEl.textContent = mod.title;
    if (subEl) subEl.textContent = mod.desc || '';
    document.title = mod.title + ' · 生活记录';
    if (view) mod.render(view);
  };

  App.refresh = function () {
    App.renderPage(App.router ? App.router.current : 'home');
  };

  App._inited = false;

  App.init = function () {
    if (App._inited) return;
    App._inited = true;

    window.DB.load();
    App.applyTheme();

    var nav = document.getElementById('nav');
    if (nav) {
      nav.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('[data-route]') : null;
        if (btn) App.router.go(btn.getAttribute('data-route'));
      });
    }

    var today = document.getElementById('today');
    if (today) today.textContent = U.fmtFullDate();

    App.router.start();
  };

  window.App = App;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', App.init);
  } else {
    App.init();
  }
})();