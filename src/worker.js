import { createWorld, step } from './simulation/world.js';
import { snapshot } from './simulation/snapshot.js';
import { SIZE, MAX_POP, MIN_POP, MAX_MUTATION } from './simulation/rules.js';
import { openDatabase, readSave, writeSave } from './storage/database.js';
import { pack, unpack } from './storage/format.js';
import { SPEEDS, frameTiming, nextDelay } from './playback.js';

const SAVE_INTERVAL_MS = 5000;
let world, database, timer;
let credit = 0,
  visible = false,
  savedAt = 0;

function storageError() {
  postMessage({ type: 'storageError' });
}

async function save() {
  if (!database) return;
  savedAt = performance.now();
  const t = world.t;
  try {
    await writeSave(database, world);
    postMessage({ type: 'saved', t });
  } catch {
    storageError();
  }
}

function initialize(next) {
  world = next;
  credit = 0;
  postMessage({
    type: 'init',
    size: SIZE,
    rocks: world.rocks,
    history: world.history,
    config: {
      n_start: world.count,
      learning: world.learning,
      mutation: world.mutation,
    },
  });
  save();
}

function advance(timing, start) {
  credit = timing.remainder;
  for (let i = 0; i < timing.steps; i++) {
    step(world);
    // Drop excess work instead of trying to catch up on a busy device.
    if (performance.now() - start >= timing.budget) break;
  }
}

function tick(running = false) {
  clearTimeout(timer);
  if (!visible) return;
  const start = performance.now();
  const timing = frameTiming(world.speed, credit);
  if (running && !world.paused) advance(timing, start);
  postMessage(snapshot(world));
  if (database && start - savedAt >= SAVE_INTERVAL_MS) save();
  if (!world.paused) {
    timer = setTimeout(() => tick(true), nextDelay(timing, performance.now() - start));
  }
}

async function restoreWorld() {
  try {
    database = await openDatabase();
    const data = await readSave(database);
    if (data) return initialize(unpack(data));
  } catch {
    // Don't overwrite an unreadable save with a fresh world.
    database = null;
    storageError();
  }
  initialize(createWorld());
}

function importWorld(value) {
  let restored;
  try {
    restored = unpack(JSON.parse(value));
  } catch {
    postMessage({ type: 'importError' });
    return;
  }
  restored.paused = true;
  initialize(restored);
  postMessage({ type: 'loaded' });
  tick();
}

function exportWorld() {
  const file = new Blob([JSON.stringify(pack(world))], { type: 'application/json' });
  postMessage({ type: 'download', t: world.t, file });
}

function reset(count) {
  if (!Number.isInteger(count) || count < MIN_POP || count > MAX_POP) return;
  const { mutation, learning, speed, paused } = world;
  const next = createWorld((world.seed + 1) >>> 0, count);
  initialize(Object.assign(next, { mutation, learning, speed, paused }));
  tick();
}

function changeSetting(key, value) {
  world[key] = value;
  if (key === 'speed') credit = 0;
  save();
  tick();
}

function setVisibility(value) {
  if (visible === value) return;
  visible = value;
  if (!visible) save();
  tick();
}

const commands = {
  visible: setVisibility,
  save,
  export: exportWorld,
  import: importWorld,
  reset,
  pause: (value) => changeSetting('paused', Boolean(value)),
  learning: (value) => changeSetting('learning', Boolean(value)),
  speed: (value) => {
    if (SPEEDS.includes(value)) changeSetting('speed', value);
  },
  mutation: (value) => {
    if (Number.isFinite(value) && value >= 0 && value <= MAX_MUTATION) changeSetting('mutation', value);
  },
};
const ready = restoreWorld();
self.onmessage = async ({ data: { cmd, value } }) => {
  await ready;
  if (Object.hasOwn(commands, cmd)) commands[cmd](value);
};
