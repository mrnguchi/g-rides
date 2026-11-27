const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

test('conversation refresh reuses fresh data, allows manual refresh and isolates accounts', async () => {
  const slots = [];
  let cursor = 0;
  let now = 100000;
  let calls = 0;
  let resume;
  const effects = [];
  const same = (a, b) => a && b && a.length === b.length && a.every((value, index) => value === b[index]);
  const react = {
    useRef(value) { const index = cursor++; return slots[index] ??= { current: value }; },
    useState(value) { const index = cursor++; slots[index] ??= { value }; return [slots[index].value, next => { slots[index].value = typeof next === 'function' ? next(slots[index].value) : next; }]; },
    useCallback(fn, deps) { const index = cursor++; if (!same(slots[index]?.deps, deps)) slots[index] = { deps, fn }; return slots[index].fn; },
    useEffect(fn, deps) { const index = cursor++; if (!same(slots[index]?.deps, deps)) { slots[index]?.cleanup?.(); slots[index] = { deps }; effects.push(() => { slots[index].cleanup = fn(); }); } },
  };
  const exports = {};
  const source = ts.transpileModule(fs.readFileSync('src/hooks/useRentalConversations.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  vm.runInNewContext(source, {
    exports, Date: { now: () => now }, setInterval: () => 1, clearInterval() {},
    require(name) {
      if (name === 'react') return react;
      if (name === 'react-native') return { AppState: { currentState: 'active', addEventListener: (_, fn) => { resume = fn; return { remove() {} }; } } };
      if (name === '../services/auth') return { authenticatedRequest: async () => { calls++; return []; } };
      if (name === '../services/rentals') return {};
      throw Error(name);
    },
  });
  const render = account => { cursor = 0; const result = exports.useRentalConversations(account, []); effects.splice(0).forEach(fn => fn()); return result; };
  const flush = () => new Promise(resolve => setImmediate(resolve));
  let inbox = render('first-account');
  await flush();
  assert.equal(calls, 1);
  await inbox.refresh(false);
  resume('active');
  await flush();
  assert.equal(calls, 1, 'fresh data survives short background/resume cycles');
  now += 60001;
  await inbox.refresh(false);
  assert.equal(calls, 2, 'expired data refreshes');
  await inbox.refresh();
  assert.equal(calls, 3, 'manual refresh bypasses freshness');
  inbox = render('second-account');
  await flush();
  assert.equal(calls, 4, 'another account never inherits freshness');
  assert.equal(inbox.conversations.length, 0);
  render(undefined);
  await flush();
  assert.equal(calls, 4, 'signed-out sessions make no inbox requests');
});
