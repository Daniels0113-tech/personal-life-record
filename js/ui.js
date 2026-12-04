/* 通用 UI：Toast、确认弹层、模态框、空状态 */
(function () {
  var U = window.U;

  var UI = {};

  UI.toast = function (message, type) {
    var root = document.getElementById('toast-root');
    if (!root) return;
    var el = document.createElement('div');
    el.className = 'toast' + (type ? ' toast-' + type : '');
    el.textContent = message;
    root.appendChild(el);
    setTimeout(function () {
      el.classList.add('toast-out');
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 220);
    }, 1600);
  };

  UI.empty = function (text, hint) {
    return '<div class="empty">' +
      '<strong>' + U.esc(text || '暂无数据') + '</strong>' +
      (hint ? '<span>' + U.esc(hint) + '</span>' : '') +
      '</div>';
  };

  function createOverlay() {
    var root = document.getElementById('modal-root');
    if (!root) return null;
    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    root.appendChild(overlay);
    return overlay;
  }

  UI.confirm = function (opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var overlay = createOverlay();
      if (!overlay) {
        resolve(false);
        return;
      }
      var need = opts.requireText || '';
      var danger = !!opts.danger;

      overlay.innerHTML =
        '<div class="modal" role="dialog" aria-modal="true">' +
          '<div class="modal-head"><h3>' + U.esc(opts.title || '确认操作') + '</h3></div>' +
          '<div class="modal-body">' +
            '<p class="modal-message">' + U.esc(opts.message || '确定要执行此操作吗？') + '</p>' +
            (need
              ? '<input class="input" data-role="confirm-text" placeholder="' +
                U.esc('请输入「' + need + '」以确认') + '">'
              : '') +
          '</div>' +
          '<div class="modal-foot">' +
            '<button class="btn btn-ghost" data-role="cancel">取消</button>' +
            '<button class="btn ' + (danger ? 'btn-danger' : 'btn-primary') +
              '" data-role="ok"' + (need ? ' disabled' : '') + '>' +
              U.esc(opts.okText || '确定') + '</button>' +
          '</div>' +
        '</div>';

      var okBtn = overlay.querySelector('[data-role="ok"]');
      var textInput = overlay.querySelector('[data-role="confirm-text"]');

      function close(result) {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        document.removeEventListener('keydown', onKey);
        resolve(result);
      }

      function onKey(e) {
        if (e.key === 'Escape') close(false);
      }

      if (need && textInput) {
        textInput.addEventListener('input', function () {
          okBtn.disabled = textInput.value.trim() !== need;
        });
        setTimeout(function () { textInput.focus(); }, 0);
      }

      overlay.addEventListener('click', function (e) {
        if (e.target === overlay) close(false);
      });
      overlay.querySelector('[data-role="cancel"]').addEventListener('click', function () {
        close(false);
      });
      okBtn.addEventListener('click', function () {
        if (okBtn.disabled) return;
        close(true);
      });
      document.addEventListener('keydown', onKey);
    });
  };

  // 通用模态框：bodyHtml 自带表单，onOk(body) 返回 false 可阻止关闭
  UI.openModal = function (opts) {
    opts = opts || {};
    var overlay = createOverlay();
    if (!overlay) return null;

    overlay.innerHTML =
      '<div class="modal" role="dialog" aria-modal="true">' +
        '<div class="modal-head"><h3>' + U.esc(opts.title || '') + '</h3></div>' +
        '<div class="modal-body">' + (opts.bodyHtml || '') + '</div>' +
        '<div class="modal-foot">' +
          '<button class="btn btn-ghost" data-role="cancel">取消</button>' +
          '<button class="btn btn-primary" data-role="ok">' + U.esc(opts.okText || '保存') + '</button>' +
        '</div>' +
      '</div>';

    var body = overlay.querySelector('.modal-body');

    function close() {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      document.removeEventListener('keydown', onKey);
    }

    function onKey(e) {
      if (e.key === 'Escape') close();
    }

    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) close();
    });
    overlay.querySelector('[data-role="cancel"]').addEventListener('click', close);
    overlay.querySelector('[data-role="ok"]').addEventListener('click', function () {
      if (typeof opts.onOk === 'function' && opts.onOk(body) === false) return;
      close();
    });
    document.addEventListener('keydown', onKey);

    return { close: close, body: body, overlay: overlay };
  };

  // 月历：周一为第一列，cell(iso, meta) 返回单元格内容
  UI.monthCalendar = function (opts) {
    opts = opts || {};
    var year = opts.year;
    var month = opts.month;
    var cell = typeof opts.cell === 'function' ? opts.cell : function () { return ''; };
    var today = U.todayStr();
    var first = new Date(year, month, 1);
    var offset = (first.getDay() + 6) % 7;
    var start = new Date(year, month, 1 - offset);
    var labels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

    var html = '<div class="cal">' +
      '<div class="cal-head">' + labels.map(function (label) {
        return '<span>' + label + '</span>';
      }).join('') + '</div><div class="cal-grid">';

    for (var i = 0; i < 42; i++) {
      var d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      var iso = U.todayStr(d);
      var inMonth = d.getMonth() === month;
      var weekdayKey = U.weekKeyOf(iso);
      html += '<div class="cal-cell' +
          (inMonth ? '' : ' outside') +
          (iso === today ? ' today' : '') +
          (opts.selected === iso ? ' selected' : '') +
          '" data-date="' + iso + '" data-weekday="' + weekdayKey +
          '" data-in-month="' + (inMonth ? '1' : '0') + '"' +
          (opts.cellAction ? ' data-action="' + opts.cellAction + '"' : '') + '>' +
        '<div class="cal-date"><span>' + d.getDate() + '</span>' +
          (iso === today ? '<span class="cal-today-tag">今天</span>' : '') + '</div>' +
        '<div class="cal-body">' + cell(iso, {
          day: d.getDate(),
          inMonth: inMonth,
          isToday: iso === today,
          weekdayKey: weekdayKey
        }) + '</div>' +
        '</div>';
    }

    return html + '</div></div>';
  };

  window.UI = UI;
})();