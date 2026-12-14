import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorld } from '../src/simulation/world.js';
import { pack } from '../src/storage/format.js';

function readRequest(result) {
  const request = { result };
  queueMicrotask(() => request.onsuccess?.());
  return request;
}

function transaction(store, mode) {
  const changes = {};
  let aborted = false;
  const tx = {
    abort: () => (aborted = true),
    objectStore: () => ({
      get: (key) => readRequest(store[key]),
      put: (data, key) => (changes[key] = structuredClone(data)),
    }),
  };
  setImmediate(() => {
    if (aborted || (store.fail && mode === 'readwrite')) return tx.onabort();
    Object.assign(store, changes);
    tx.oncomplete();
  });
  return tx;
}

async function startWorker(t, store) {
  const messages = [];
  globalThis.self = {};
  globalThis.indexedDB = {
    open: () => readRequest({ transaction: (_, mode) => transaction(store, mode) }),
  };
  globalThis.postMessage = (data) => messages.push(data);
  t.after(() => {
    delete globalThis.self;
    delete globalThis.indexedDB;
    delete globalThis.postMessage;
  });
  await import('../src/worker.js?' + encodeURIComponent(t.name));
  const send = async (cmd, value) => {
    await globalThis.self.onmessage({ data: { cmd, value } });
    await new Promise((resolve) => setImmediate(resolve));
    return messages.at(-1);
  };
  return { send, messages };
}

test('protect an unreadable autosave until a valid import replaces it', async (t) => {
  const store = { current: { format: 'broken' } };
  const { send, messages } = await startWorker(t, store);
  await send('pause', true);
  assert.equal(messages[0].type, 'restoreError');
  assert.equal((await send('import', '{}')).type, 'importError');
  await send('save');
  assert.deepEqual(store.current, { format: 'broken' });

  const world = createWorld(42, 10);
  await send('import', JSON.stringify(pack(world)));
  assert.deepEqual(store.current.world, { ...world, paused: true });
  await send('speed', 10);
  assert.equal(store.current.world.speed, 10);
});

test('retry an aborted save while paused after a confirmed reset', async (t) => {
  const store = { current: null, fail: true };
  const { send } = await startWorker(t, store);
  await send('pause', true);
  assert.deepEqual(await send('reset', 20), { type: 'storageError', retryable: true });
  assert.equal(store.current, null);
  store.fail = false;
  assert.deepEqual(await send('save'), { type: 'saved', t: 0 });
  assert.equal(store.current.world.count, 20);
  assert.equal(store.current.world.paused, true);
});

test('a stale tab cannot overwrite the latest save by changing settings', async (t) => {
  const store = { current: pack(createWorld(1, 10)) };
  const { send } = await startWorker(t, store);
  await send('save');
  const otherWorld = pack(createWorld(2, 20));
  store.current = otherWorld;
  store.revision++;
  assert.equal((await send('speed', 5)).type, 'saveConflict');
  await send('pause', true);
  assert.equal(store.current, otherWorld);
  assert.equal(store.revision, 2);
  await send('reset', 30);
  assert.equal(store.current.world.count, 30);
  assert.equal(store.revision, 3);
});

test('species and history views preserve a manual pause and send details only on request', async (t) => {
  const world = createWorld(1, 10);
  world.paused = true;
  const { send } = await startWorker(t, { current: pack(world) });
  const first = await send('visible', true);
  assert.equal(first.type, 'frame');
  assert.equal(first.nodes, undefined);
  assert.equal(first.points, undefined);
  const tree = await send('species', 0);
  assert.equal(tree.nodes.length, first.biodiversity.living);
  assert.ok(tree.nodes.every((node) => !node.genes));
  const resumed = await send('species', null);
  assert.ok(resumed.paused);
  const history = await send('history', true);
  assert.deepEqual(history.points, world.history);
  assert.deepEqual(history.events, world.timeline);
  const last = await send('history', null);
  assert.ok(last.paused);
  assert.equal(last.stats.t, first.stats.t);
});
