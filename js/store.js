/* 数据层：localStorage 读写、默认结构、导入导出、每日重置 */
(function () {
  var U = window.U;
  var KEY = 'life-record-data-v1';
  var LAST_SAVED_KEY = 'life-record-last-saved';

  function emptyDays() {
    return { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] };
  }

  function emptyMenu() {
    var days = U.weekKeys;
    var menu = {};
    days.forEach(function (k) {
      menu[k] = { breakfast: '', lunch: '', dinner: '' };
    });
    return menu;
  }

  function defaults() {
    return {
      version: 1,
      settings: {
        theme: 'light',
        planMode: 'keep',
        lastResetDate: U.todayStr()
      },
      tasks: [],
      memos: [],
      media: { ideas: [], publishPlan: [] },
      dev: { projects: [], workItems: [], logs: [] },
      consulting: [],
      fitness: { weeklyPlan: emptyDays(), dayPlans: [], skippedDates: [], sessions: [] },
      diet: { daily: [], weeklyMenu: emptyMenu() },
      games: { wishlist: [], playing: [], playSessions: [] }
    };
  }

  function isObj(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
  }

  function dateFromISO(iso) {
    var d = iso ? new Date(iso) : null;
    return d && !isNaN(d.getTime()) ? U.todayStr(d) : U.todayStr();
  }

  function normalize(raw) {
    var d = defaults();
    if (!isObj(raw)) return d;

    d.version = 1;
    if (isObj(raw.settings)) {
      d.settings.theme = raw.settings.theme === 'dark' ? 'dark' : 'light';
      d.settings.planMode = raw.settings.planMode === 'reset' ? 'reset' : 'keep';
      d.settings.lastResetDate = raw.settings.lastResetDate || U.todayStr();
    }

    if (Array.isArray(raw.tasks)) {
      d.tasks = raw.tasks.map(function (t) {
        return {
          id: t.id || U.uid(),
          text: t.text || '',
          date: t.date || dateFromISO(t.createdAt),
          startTime: t.startTime || '',
          endTime: t.endTime || '',
          priority: t.priority || 'medium',
          note: t.note || '',
          done: !!t.done,
          createdAt: t.createdAt || U.nowISO()
        };
      });
    }
    if (Array.isArray(raw.memos)) d.memos = raw.memos;

    if (isObj(raw.media)) {
      d.media.ideas = Array.isArray(raw.media.ideas) ? raw.media.ideas : [];
      d.media.publishPlan = Array.isArray(raw.media.publishPlan) ? raw.media.publishPlan : [];
    }

    if (isObj(raw.dev)) {
      d.dev.projects = Array.isArray(raw.dev.projects) ? raw.dev.projects : [];

      if (Array.isArray(raw.dev.workItems)) {
        d.dev.workItems = raw.dev.workItems;
      } else if (Array.isArray(raw.dev.snippets)) {
        // 旧版代码片段迁移为技术问题工作项
        d.dev.workItems = raw.dev.snippets.map(function (s) {
          var desc = s.language ? '语言：' + s.language + '\n\n' + (s.code || '') : (s.code || '');
          return {
            id: s.id || U.uid(),
            title: s.title || '未命名片段',
            type: 'tech',
            description: desc,
            status: 'todo',
            createdAt: s.createdAt || U.nowISO()
          };
        });
      }

      d.dev.logs = Array.isArray(raw.dev.logs) ? raw.dev.logs : [];
    }

    if (Array.isArray(raw.consulting)) d.consulting = raw.consulting;

    if (isObj(raw.fitness)) {
      if (isObj(raw.fitness.weeklyPlan)) {
        U.weekKeys.forEach(function (k) {
          d.fitness.weeklyPlan[k] = Array.isArray(raw.fitness.weeklyPlan[k]) ? raw.fitness.weeklyPlan[k] : [];
        });
      }
      d.fitness.dayPlans = Array.isArray(raw.fitness.dayPlans) ? raw.fitness.dayPlans : [];
      d.fitness.skippedDates = Array.isArray(raw.fitness.skippedDates)
        ? raw.fitness.skippedDates.filter(function (date) { return typeof date === 'string'; })
        : [];
      d.fitness.sessions = Array.isArray(raw.fitness.sessions) ? raw.fitness.sessions : [];
    }

    if (isObj(raw.diet)) {
      d.diet.daily = Array.isArray(raw.diet.daily) ? raw.diet.daily : [];
      if (isObj(raw.diet.weeklyMenu)) {
        U.weekKeys.forEach(function (k) {
          var day = raw.diet.weeklyMenu[k];
          if (isObj(day)) {
            d.diet.weeklyMenu[k].breakfast = typeof day.breakfast === 'string' ? day.breakfast : '';
            d.diet.weeklyMenu[k].lunch = typeof day.lunch === 'string' ? day.lunch : '';
            d.diet.weeklyMenu[k].dinner = typeof day.dinner === 'string' ? day.dinner : '';
          }
        });
      }
    }

    if (isObj(raw.games)) {
      d.games.wishlist = Array.isArray(raw.games.wishlist) ? raw.games.wishlist : [];
      d.games.playing = Array.isArray(raw.games.playing) ? raw.games.playing : [];
      d.games.playSessions = Array.isArray(raw.games.playSessions) ? raw.games.playSessions : [];
    }

    return d;
  }

  var DB = {
    KEY: KEY,
    state: null,
    storageOk: true,
    defaults: defaults,
    normalize: normalize
  };

  DB.today = function () {
    return U.todayStr();
  };

  DB.load = function () {
    var raw = null;
    try {
      raw = window.localStorage.getItem(KEY);
      DB.storageOk = true;
    } catch (e) {
      DB.storageOk = false;
    }

    var parsed = null;
    if (raw) {
      try {
        parsed = JSON.parse(raw);
      } catch (e) {
        parsed = null;
      }
    }

    DB.state = normalize(parsed);

    // 每日重置：每日重置模式下，跨天首次打开清空全部待办
    var s = DB.state.settings;
    var today = U.todayStr();
    if (s.planMode === 'reset' && s.lastResetDate !== today) {
      DB.state.tasks = [];
      s.lastResetDate = today;
    }

    DB.save();
    return DB.state;
  };

  DB.save = function () {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(DB.state));
      window.localStorage.setItem(LAST_SAVED_KEY, U.nowISO());
      DB.storageOk = true;
    } catch (e) {
      DB.storageOk = false;
    }
  };

  DB.reset = function () {
    DB.state = defaults();
    DB.save();
    return DB.state;
  };

  DB.validate = function (data) {
    function fail(msg) {
      return { ok: false, message: msg };
    }
    if (!isObj(data)) return fail('文件内容不是有效的 JSON 对象');
    if (data.version !== 1) return fail('数据版本不匹配（需要 version: 1）');

    var checks = [
      ['tasks', Array.isArray(data.tasks)],
      ['memos', Array.isArray(data.memos)],
      ['media.ideas', isObj(data.media) && Array.isArray(data.media.ideas)],
      ['media.publishPlan', isObj(data.media) && Array.isArray(data.media.publishPlan)],
      ['dev.projects', isObj(data.dev) && Array.isArray(data.dev.projects)],
      ['dev.workItems', isObj(data.dev) &&
        (Array.isArray(data.dev.workItems) || Array.isArray(data.dev.snippets))],
      ['consulting', Array.isArray(data.consulting)],
      ['fitness.weeklyPlan', isObj(data.fitness) && isObj(data.fitness.weeklyPlan)],
      ['fitness.sessions', isObj(data.fitness) && Array.isArray(data.fitness.sessions)],
      ['diet.daily', isObj(data.diet) && Array.isArray(data.diet.daily)],
      ['diet.weeklyMenu', isObj(data.diet) && isObj(data.diet.weeklyMenu)],
      ['games.wishlist', isObj(data.games) && Array.isArray(data.games.wishlist)],
      ['games.playing', isObj(data.games) && Array.isArray(data.games.playing)],
      ['games.playSessions', isObj(data.games) && Array.isArray(data.games.playSessions)],
      ['settings', isObj(data.settings)]
    ];

    for (var i = 0; i < checks.length; i++) {
      if (!checks[i][1]) return fail('缺少或损坏的字段：' + checks[i][0]);
    }
    return { ok: true, message: '' };
  };

  DB.serialize = function () {
    var out = JSON.parse(JSON.stringify(DB.state));
    out.exportedAt = U.nowISO();
    return JSON.stringify(out, null, 2);
  };

  DB.parseImport = function (text) {
    var data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      return { ok: false, message: '不是合法的 JSON 文件' };
    }
    var v = DB.validate(data);
    if (!v.ok) return { ok: false, message: v.message };
    return { ok: true, message: '', data: normalize(data) };
  };

  DB.applyImport = function (data) {
    DB.state = normalize(data);
    DB.save();
    return DB.state;
  };

  DB.export = function () {
    if (typeof document === 'undefined' || typeof window.Blob !== 'function' ||
        !window.URL || typeof window.URL.createObjectURL !== 'function') {
      return { ok: false, message: '当前环境不支持文件下载' };
    }
    var filename = 'life-backup-' + U.todayStr() + '.json';
    var blob = new window.Blob([DB.serialize()], { type: 'application/json' });
    var url = window.URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      window.URL.revokeObjectURL(url);
    }, 1000);
    return { ok: true, filename: filename };
  };

  DB.stats = function () {
    var s = DB.state;
    var detail = [
      { label: '今日待办', count: s.tasks.length },
      { label: '快速备忘', count: s.memos.length },
      { label: '自媒体选题', count: s.media.ideas.length },
      { label: '发文计划', count: s.media.publishPlan.length },
      { label: '开发项目', count: s.dev.projects.length },
      { label: '工作项', count: s.dev.workItems.length },
      { label: '开发日志', count: s.dev.logs.length },
      { label: '咨询项', count: s.consulting.length },
      { label: '训练记录', count: s.fitness.sessions.length },
      { label: '饮食记录', count: s.diet.daily.length },
      { label: '想玩游戏', count: s.games.wishlist.length },
      { label: '在玩游戏', count: s.games.playing.length },
      { label: '时长记录', count: s.games.playSessions.length }
    ];
    var total = 0;
    detail.forEach(function (d) { total += d.count; });

    var lastSavedAt = null;
    try {
      lastSavedAt = window.localStorage.getItem(LAST_SAVED_KEY);
    } catch (e) {}

    return { total: total, detail: detail, lastSavedAt: lastSavedAt };
  };

  window.DB = DB;
})();