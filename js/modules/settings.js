/* 数据与设置：备份、恢复、清空、主题 */
(function () {
  var App = window.App;
  var DB = window.DB;
  var U = window.U;
  var UI = window.UI;

  function render(root) {
    var theme = DB.state.settings.theme;
    var stats = DB.stats();
    var lastSaved = stats.lastSavedAt ? U.fmtDateTime(stats.lastSavedAt) : '尚未保存';

    root.innerHTML =
      '<div class="settings-grid">' +
        '<div class="card">' +
          '<div class="card-head"><div><div class="card-title">数据备份</div>' +
            '<div class="card-sub">数据保存在本机浏览器，建议定期导出备份</div></div></div>' +
          '<div class="settings-actions">' +
            '<button class="btn btn-primary" data-action="export">导出备份</button>' +
            '<button class="btn btn-ghost" data-action="import-click">导入恢复</button>' +
            '<input type="file" id="import-file" accept=".json,application/json" style="display:none">' +
          '</div>' +
          '<div class="divider" style="margin:16px 0"></div>' +
          '<div class="row-between">' +
            '<div class="small muted">清空后不可恢复，建议先导出备份。</div>' +
            '<button class="btn btn-danger" data-action="clear">清空所有数据</button>' +
          '</div>' +
          '</div>' +
        '<div class="card">' +
          '<div class="card-head"><div><div class="card-title">外观</div>' +
            '<div class="card-sub">主题会随数据一起保存</div></div></div>' +
          '<div class="theme-options">' +
            '<button class="theme-swatch' + (theme === 'light' ? ' active' : '') +
              '" data-action="theme" data-theme="light">浅色</button>' +
            '<button class="theme-swatch' + (theme === 'dark' ? ' active' : '') +
              '" data-action="theme" data-theme="dark">深色</button>' +
            '</div>' +
          '</div>' +
        '<div class="card">' +
          '<div class="card-head"><div><div class="card-title">存储状态</div>' +
            '<div class="card-sub">本机浏览器 localStorage</div></div></div>' +
          '<div class="stat-line"><span>数据总条数</span><b>' + stats.total + '</b></div>' +
          '<div class="stat-line"><span>最近保存</span><b>' + U.esc(lastSaved) + '</b></div>' +
          '<div class="stat-line"><span>本地存储</span><b>' +
            (DB.storageOk ? '可用' : '不可用') + '</b></div>' +
          (DB.storageOk ? '' : '<div class="small" style="color:var(--danger);margin-top:8px">' +
            '当前浏览器限制本地存储，数据可能无法保存。</div>') +
          '</div>' +
        '</div>';

    root.onclick = onClick;
    root.onchange = onChange;
  }

  function exportData() {
    var result = DB.export();
    if (!result.ok) {
      UI.toast(result.message || '导出失败', 'error');
      return;
    }
    UI.toast('已导出 ' + result.filename, 'success');
  }

  function importText(text) {
    var parsed = DB.parseImport(text);
    if (!parsed.ok) {
      UI.toast('导入失败：' + parsed.message, 'error');
      return Promise.resolve(false);
    }
    return UI.confirm({
      title: '导入恢复',
      message: '将用备份文件覆盖当前全部数据，确定继续吗？',
      danger: true,
      okText: '覆盖恢复'
    }).then(function (ok) {
      if (!ok) return false;
      DB.applyImport(parsed.data);
      App.applyTheme();
      App.refresh();
      UI.toast('导入成功', 'success');
      return true;
    });
  }

  function handleFile(file) {
    if (!file) return;
    if (typeof window.FileReader !== 'function') {
      UI.toast('当前环境不支持读取文件', 'error');
      return;
    }
    var reader = new window.FileReader();
    reader.onload = function () {
      importText(String(reader.result));
    };
    reader.onerror = function () {
      UI.toast('读取文件失败', 'error');
    };
    reader.readAsText(file);
  }

  function clearAll() {
    UI.confirm({
      title: '清空所有数据',
      message: '此操作会删除全部记录且无法恢复，请输入「清空」确认。',
      requireText: '清空',
      danger: true,
      okText: '确认清空'
    }).then(function (ok) {
      if (!ok) return;
      DB.reset();
      App.applyTheme();
      App.refresh();
      UI.toast('已清空所有数据', 'success');
    });
  }

  function onClick(e) {
    var el = e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    var action = el.getAttribute('data-action');

    if (action === 'export') {
      exportData();
    } else if (action === 'import-click') {
      var input = document.getElementById('import-file');
      if (input) input.click();
    } else if (action === 'clear') {
      clearAll();
    } else if (action === 'theme') {
      var theme = el.getAttribute('data-theme');
      if (theme !== 'light' && theme !== 'dark') return;
      DB.state.settings.theme = theme;
      DB.save();
      App.applyTheme();
      App.refresh();
    }
  }

  function onChange(e) {
    var el = e.target;
    if (el && el.id === 'import-file' && el.files && el.files[0]) {
      handleFile(el.files[0]);
      el.value = '';
    }
  }

  App.modules.settings = {
    title: '数据与设置',
    desc: '备份、恢复与主题',
    render: render,
    importText: importText
  };
})();