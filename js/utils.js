/* 通用工具函数：全局挂载到 window.U */
(function () {
  var U = window.U || {};

  U.uid = function () {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  };

  U.pad = function (n) {
    return String(n).padStart(2, '0');
  };

  // 本地日期 YYYY-MM-DD（避免 toISOString 的时区偏移）
  U.todayStr = function (d) {
    var date = d || new Date();
    return date.getFullYear() + '-' + U.pad(date.getMonth() + 1) + '-' + U.pad(date.getDate());
  };

  U.nowISO = function () {
    return new Date().toISOString();
  };

  U.fmtTime = function (iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return U.pad(d.getHours()) + ':' + U.pad(d.getMinutes());
  };

  U.fmtDateTime = function (iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + U.pad(d.getHours()) + ':' + U.pad(d.getMinutes());
  };

  U.fmtFullDate = function (d) {
    var date = d || new Date();
    var week = ['日', '一', '二', '三', '四', '五', '六'];
    return date.getFullYear() + '年' + (date.getMonth() + 1) + '月' + date.getDate() + '日 星期' + week[date.getDay()];
  };

  // 本地日期对应的周键
  U.weekKeyOf = function (dateStr) {
    var d = dateStr ? new Date(dateStr + 'T00:00:00') : new Date();
    if (isNaN(d.getTime())) d = new Date();
    return ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][d.getDay()];
  };

  U.weekLabels = {
    mon: '周一', tue: '周二', wed: '周三', thu: '周四',
    fri: '周五', sat: '周六', sun: '周日'
  };

  U.weekKeys = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

  U.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  U.num = function (v, min, max) {
    var n = parseFloat(v);
    if (!isFinite(n)) return null;
    if (min != null && n < min) return null;
    if (max != null && n > max) return null;
    return n;
  };

  U.round1 = function (n) {
    return Math.round(n * 10) / 10;
  };

  // 供测试与调试使用
  U._formatKcal = function (n) {
    return Math.round(n) + ' kcal';
  };

  window.U = U;

  // 全局应用命名空间（供各模块注册）
  window.App = window.App || { modules: {} };
})();