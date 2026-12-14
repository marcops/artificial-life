import { fullHistory } from './simulation/history.js';
import { speciesTree } from './simulation/species.js';
import { createWorld, step } from './simulation/world.js';
import { snapshot } from './simulation/snapshot.js';
import { familyTree } from './simulation/ancestry.js';
import { SIZE, MAX_POP, MIN_POP, MAX_MUTATION } from './simulation/rules.js';
import { openDatabase, readSave, writeSave } from './storage/database.js';
import { pack, unpack } from './storage/format.js';
import { SPEEDS, frameTiming, nextDelay } from './playback.js';

const SAVE_INTERVAL_MS = 5000;
let world, database, timer, lastEvent;
let saveProtected = false;
let reviewing = false;
let credit = 0,
  visible = false,
  savedAt = 0;

async function save(replace = false) {
  if (!database || saveProtected) return;
  savedAt = performance.now();
  const pending = world;
  const t = pending.t;
  try {
    const saved = await writeSave(database, pending, replace);
    if (pending !== world) return;
    saveProtected = !saved;
    postMessage(saved ? { type: 'saved', t } : { type: 'saveConflict' });
  } catch {
    if (pending === world) postMessage({ type: 'storageError', retryable: true });
  }
}

function initialize(next) {
  world = next;
  lastEvent = null;
  credit = 0;
  postMessage({
    type: 'init',
    size: SIZE,
    rocks: world.rocks,
    history: world.history,
    config: {
      n_start: world.count,
      learning: world.learning,
      allowExtinction: world.allowExtinction,
      mutation: world.mutation,
    },
  });
}

function replaceWorld(next) {
  initialize(next);
  saveProtected = false;
  save(true);
  tick();
}

function advance(timing, start) {
  credit = timing.remainder;
  for (let i = 0; i < timing.steps; i++) {
    step(world);
    if (!world.organisms.length) {
      save();
      break;
    }
    // Drop excess work instead of trying to catch up on a busy device.
    if (performance.now() - start >= timing.budget) break;
  }
}

function sendFrame() {
  const frame = snapshot(world);
  if (lastEvent !== world.timeline.at(-1)) {
    lastEvent = world.timeline.at(-1);
    frame.timeline = world.timeline;
  }
  postMessage(frame);
}

function tick(running = false) {
  clearTimeout(timer);
  if (!visible || reviewing) return;
  const start = performance.now();
  const timing = frameTiming(world.speed, credit);
  if (running && !world.paused) advance(timing, start);
  sendFrame();
  if (database && !saveProtected && start - savedAt >= SAVE_INTERVAL_MS) save();
  if (!world.paused) {
    timer = setTimeout(() => tick(true), nextDelay(timing, performance.now() - start));
  }
}

async function restoreWorld() {
  try {
    database = await openDatabase();
    const data = await readSave(database);
    if (data !== undefined) {
      initialize(unpack(data));
      savedAt = performance.now();
      postMessage({ type: 'saved', t: world.t });
      return;
    }
  } catch {
    // Only a confirmed reset or valid import may replace an unreadable save.
    saveProtected = true;
    postMessage({ type: database ? 'restoreError' : 'storageError' });
  }
  initialize(createWorld());
  save();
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
  replaceWorld(restored);
  postMessage({ type: 'loaded' });
}

function exportWorld() {
  const file = new Blob([JSON.stringify(pack(world))], { type: 'application/json' });
  postMessage({ type: 'download', t: world.t, file });
}

function reset(count) {
  if (!Number.isInteger(count) || count < MIN_POP || count > MAX_POP) return;
  const { mutation, learning, speed, allowExtinction } = world;
  const paused = world.paused && world.organisms.length > 0;
  const next = createWorld((world.seed + 1) >>> 0, count);
  replaceWorld(Object.assign(next, { mutation, learning, speed, paused, allowExtinction }));
}

function changeSetting(key, value) {
  if (!world.organisms.length && (key === 'paused' || key === 'allowExtinction')) return;
  world[key] = value;
  if (key === 'speed') credit = 0;
  save();
  tick();
}

function review(type, id) {
  if (type === 'species' && !world.species.total) return;
  reviewing = id != null;
  tick();
  if (!reviewing) return;
  if (type === 'tree') postMessage({ type, id, relatives: familyTree(world) });
  if (type === 'species') postMessage({ type, id, nodes: speciesTree(world) });
  if (type === 'history') postMessage({ type, points: fullHistory(world), events: world.timeline });
}

function setVisibility(value) {
  if (visible === value) return;
  visible = value;
  if (!visible) save();
  tick();
}

const commands = {
  visible: setVisibility,
  save: () => save(),
  export: exportWorld,
  import: importWorld,
  reset,
  tree: (id) => review('tree', id),
  species: (id) => review('species', id),
  history: (open) => review('history', open),
  allowExtinction: (value) => changeSetting('allowExtinction', Boolean(value)),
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
