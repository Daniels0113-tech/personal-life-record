const { test } = require('node:test');
const assert = require('node:assert');
const { createApp } = require('./helpers');

test('uid 生成唯一标识', (t) => {
  const app = createApp();
  t.after(() => app.close());
  const ids = new Set();
  for (let i = 0; i < 200; i++) ids.add(app.U.uid());
  assert.equal(ids.size, 200);
});

test('todayStr 输出本地日期 YYYY-MM-DD', (t) => {
  const app = createApp();
  t.after(() => app.close());
  const now = new Date();
  const expect = now.getFullYear() + '-' +
    String(now.getMonth() + 1).padStart(2, '0') + '-' +
    String(now.getDate()).padStart(2, '0');
  assert.equal(app.U.todayStr(), expect);
});

test('esc 转义 HTML 特殊字符', (t) => {
  const app = createApp();
  t.after(() => app.close());
  assert.equal(
    app.U.esc('<script>alert("x")</script> & \'y\''),
    '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;'
  );
});

test('num 校验数字范围', (t) => {
  const app = createApp();
  t.after(() => app.close());
  assert.equal(app.U.num('12.5'), 12.5);
  assert.equal(app.U.num('abc'), null);
  assert.equal(app.U.num(''), null);
  assert.equal(app.U.num('-1', 0), null);
  assert.equal(app.U.num('200', 0, 100), null);
  assert.equal(app.U.num('99', 0, 100), 99);
});

test('weekKeyOf 返回正确的周键', (t) => {
  const app = createApp();
  t.after(() => app.close());
  // 2026-12-05 是周六
  assert.equal(app.U.weekKeyOf('2026-12-05'), 'sat');
  assert.equal(app.U.weekKeyOf('2026-12-07'), 'mon');
});