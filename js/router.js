/* hash 路由 */
(function () {
  var App = window.App;

  var Router = {
    current: 'home'
  };

  Router.parse = function () {
    var h = String(window.location.hash || '').replace(/^#\/?/, '');
    return App.modules[h] ? h : 'home';
  };

  Router.go = function (key) {
    if (!App.modules[key]) key = 'home';
    var hash = '#/' + key;
    if (window.location.hash !== hash) {
      try {
        window.location.hash = hash;
      } catch (e) {}
    }
    Router.render(key);
  };

  Router.render = function (key) {
    Router.current = key;
    App.renderNav();
    App.renderPage(key);
  };

  Router.start = function () {
    window.addEventListener('hashchange', function () {
      Router.render(Router.parse());
    });
    Router.render(Router.parse());
  };

  App.router = Router;
  window.Router = Router;
})();