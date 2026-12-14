import {MAX_AGE, MAX_POP, SPEEDS} from './world.js';

const format = 'artificial-life/1';
export const pack = world => ({format, world});

// Validate both file imports and browser data before replacing the running world.
export function unpack(data) {
  const check = valid => {
    if (!valid) throw new Error('Arquivo de evolução inválido ou incompatível.');
  };
  const number = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;
  const integer = (v, min=0, max=Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && number(v,min,max);
  const list = (a,min,max=min) => Array.isArray(a) && integer(a.length,min,max);
  const point = p => number(p.x,0,100) && number(p.y,0,100);
  check(data?.format === format && data.world);
  const w = data.world;
  for (const key of ['t','nextId','births','deaths','respawns','orgSteps','eaten']) check(integer(w[key]));
  check(integer(w.seed,0,0xffffffff) && integer(w.rng,0,0xffffffff));
  check(integer(w.count,10,MAX_POP) && SPEEDS.includes(w.speed));
  check(typeof w.paused==='boolean' && typeof w.learning==='boolean');
  check(number(w.foodRate,0,1000) && number(w.mutation,0,.3));
  check(list(w.rocks,7) && list(w.patches,5) && list(w.plants,0,320));
  for (const p of [...w.rocks,...w.patches]) check(list(p,3) && p.every(v=>number(v,0,100)) && p[2]<=7);
  check(w.plants.every(point));
  check(list(w.history,1,400));
  let last = -1;
  for (const p of w.history) {
    check(integer(p.t,last+1,w.t) && integer(p.gen_max,0,p.t) && number(p.gen,0,p.gen_max));
    last = p.t;
  }
  check(last===w.t-w.t%50);
  check(list(w.organisms,10,MAX_POP));
  const ids = new Set();
  for (const b of w.organisms) {
    check(integer(b.id,1,w.nextId-1) && !ids.has(b.id));
    ids.add(b.id);
    check(point(b) && number(b.angle,0,2*Math.PI) && number(b.hue,0,1));
    check(number(b.energy,0,120) && number(b.health,0,100) && number(b.baseline,-120,120));
    check(integer(b.age,0,MAX_AGE-1) && integer(b.gen,0,w.t));
    for (const v of [b.genome,b.trace,b.learned]) check(list(v,115) && v.every(n=>number(n,-1e8,1e8)));
  }
  return w;
}

export function openDatabase() {
  return new Promise((resolve,reject) => {
    const request = indexedDB.open('artificial-life',1);
    request.onupgradeneeded = () => request.result.createObjectStore('worlds');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function readSave(db) {
  return new Promise((resolve,reject) => {
    const request = db.transaction('worlds').objectStore('worlds').get('current');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function writeSave(db,w) {
  return new Promise((resolve,reject) => {
    const tx = db.transaction('worlds','readwrite');
    tx.objectStore('worlds').put(pack(w),'current');
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
}
