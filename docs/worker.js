import {createWorld, step, snapshot, SPEEDS, SIZE, MAX_AGE, MIN_AGE} from './world.js';
import {openDatabase, readSave, writeSave, pack, unpack} from './save.js';

const baseRate = 5;
let w, db, timer, credit = 0, visible = false, savedAt = 0;
const storageError = () => postMessage({type:'storageError'});

async function save() {
  if (!db) return;
  savedAt = performance.now();
  const t = w.t;
  try {
    await writeSave(db,w);
    postMessage({type:'saved',t});
  } catch { storageError(); }
}

function initialize() {
  credit = 0;
  postMessage({
    type:'init', size:SIZE, baseRate, rocks:w.rocks, history:w.history,
    config:{n_start:w.count, learning:w.learning, mutation:w.mutation, max_age:MAX_AGE, repro_min_age:MIN_AGE}
  });
}

function tick(advance = false) {
  clearTimeout(timer);
  if (!visible) return;
  const start = performance.now();
  const rate = baseRate * w.speed, fps = Math.min(20,rate);
  if (advance && !w.paused) {
    credit += rate;
    const steps = Math.floor(credit/fps);
    credit %= fps;
    for (let i=0; i<steps; i++) {
      step(w);
      // Discard any backlog instead of catching up on a busy device.
      if (performance.now()-start >= 400/fps) break;
    }
  }
  postMessage(snapshot(w));
  if (db && start-savedAt >= 5000) save();
  if (!w.paused) {
    const delay = Math.max(600/fps, 1000/fps - (performance.now()-start));
    timer = setTimeout(()=>tick(true),delay);
  }
}

async function start() {
  try {
    db = await openDatabase();
    const data = await readSave(db);
    if (data) w = unpack(data);
  } catch {
    db = null;
    storageError();
  }
  w ??= createWorld();
  initialize();
  save();
}
const ready = start();

self.onmessage = async ({data:{cmd,value}}) => {
  await ready;
  switch (cmd) {
    case 'visible':
      visible = value;
      if (!visible) save();
      break;
    case 'pause': w.paused = value; save(); break;
    case 'speed':
      if (!SPEEDS.includes(value)) return;
      w.speed = value;
      credit = 0;
      save();
      break;
    case 'learning': w.learning = value; save(); break;
    case 'mutation': w.mutation = value; save(); break;
    case 'save': save(); return;
    case 'export':
      postMessage({type:'download', t:w.t, file:new Blob([JSON.stringify(pack(w))],{type:'application/json'})});
      return;
    case 'import':
      try {
        const restored = unpack(JSON.parse(value));
        restored.paused = true;
        w = restored;
      } catch {
        postMessage({type:'importError'});
        return;
      }
      initialize();
      save();
      postMessage({type:'loaded'});
      break;
    case 'reset': {
      const {mutation,learning,speed,paused} = w;
      w = createWorld((w.seed+1)>>>0,value);
      Object.assign(w,{mutation,learning,speed,paused});
      initialize();
      save();
      break;
    }
    default: return;
  }
  tick();
};
