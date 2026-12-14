// One step is one unit of age. Rendering and playback speed don't affect the rules.
export const SIZE = 100;
export const MAX_AGE = 2500;
export const MIN_AGE = 150;
export const MAX_POP = 400;
export const SPEEDS = [1, 2, 5, 10, 20, 40];
const TAU = Math.PI * 2;
const PARAMS = 115;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const bound = x => clamp(x, .5, SIZE - .5);
const vector = () => Array(PARAMS).fill(0);

function uniform(w) {
  w.rng = (Math.imul(1664525, w.rng) + 1013904223) >>> 0;
  return w.rng / 4294967296;
}

function gaussian(w) {
  return Math.sqrt(-2 * Math.log(1 - uniform(w))) * Math.cos(TAU * uniform(w));
}

function avoidRocks(b, rocks) {
  let hit = false;
  for (const [x, y, radius] of rocks) {
    const dx = b.x - x, dy = b.y - y, distance = Math.sqrt(dx*dx + dy*dy);
    if (distance < radius + .5) {
      const k = (radius + .5) / Math.max(distance, 1e-6);
      b.x = x + dx*k;
      b.y = y + dy*k;
      hit = true;
    }
  }
  return hit;
}

function spawn(w, parent) {
  const b = {
    id: w.nextId++, age: 0, health: 100, angle: TAU * uniform(w),
    x: parent ? bound(parent.x + gaussian(w)) : 3 + 94 * uniform(w),
    y: parent ? bound(parent.y + gaussian(w)) : 3 + 94 * uniform(w),
    energy: parent ? .4 * parent.energy : 60,
    hue: parent ? (parent.hue + .03 * gaussian(w) + 1) % 1 : uniform(w),
    gen: parent ? parent.gen + 1 : 0,
    genome: vector(), learned: vector(), trace: vector(), baseline: 0
  };
  if (!parent) avoidRocks(b, w.rocks);
  for (let i = 0; i < PARAMS; i++) {
    b.genome[i] = parent ? parent.genome[i] + w.mutation * gaussian(w) : .5 * gaussian(w);
  }
  w.organisms.push(b);
}

function grow(w) {
  function plant(x, y) {
    x = clamp(x, 1, 99);
    y = clamp(y, 1, 99);
    if (w.plants.length < 320 && w.rocks.every(([a,b,r]) => Math.hypot(x-a,y-b) > r+.3))
      w.plants.push({x,y});
  }
  for (const [x,y,phase] of w.patches) {
    const season = .5 + .5 * Math.sin(TAU * w.t / 2000 + phase);
    if (uniform(w) < .35 * season) plant(x + 7 * gaussian(w), y + 7 * gaussian(w));
  }
  if (uniform(w) < .08) plant(SIZE * uniform(w), SIZE * uniform(w));
}

export function createWorld(seed = 1, count = 100) {
  const w = {
    seed, rng: seed, count, t: 0, nextId: 1, births: 0, deaths: 0, respawns: 0,
    eaten: 0, orgSteps: 0, foodRate: 0, learning: true, mutation: .06,
    speed: 1, paused: false, rocks: [], patches: [], plants: [], organisms: [],
    history: [{t:0, gen:0, gen_max:0}]
  };
  while (w.rocks.length < 7) {
    const r = 2.5 + 3.5 * uniform(w);
    const x = 10 + 80 * uniform(w), y = 10 + 80 * uniform(w);
    if (w.rocks.every(([a,b,s]) => Math.hypot(x-a,y-b) > r+s+4)) w.rocks.push([x,y,r]);
  }
  for (let i=0; i<5; i++) w.patches.push([15+70*uniform(w),15+70*uniform(w),TAU*uniform(w)]);
  for (let i=0; i<150; i++) grow(w);
  for (let i=0; i<count; i++) spawn(w);
  return w;
}

function nearest(b, points, range) {
  let best = range * range, target;
  for (const p of points) {
    if (p === b) continue;
    const dx = p.x - b.x, dy = p.y - b.y;
    const d = dx*dx + dy*dy;
    if (d < best) { best = d; target = p; }
  }
  return target;
}

// Scratch space for a single network. All agents sense the same pre-move positions.
const input = new Float64Array(10), hidden = new Float64Array(8);
const weights = new Float64Array(PARAMS), delta = new Float64Array(3);
function sense(b, target, offset, distance) {
  if (!target || distance >= 15) {
    input.fill(0, offset, offset+3);
    return;
  }
  const dx = target.x - b.x, dy = target.y - b.y;
  const a = Math.atan2(dy,dx) - b.angle;
  input[offset] = Math.sin(a);
  input[offset+1] = Math.cos(a);
  input[offset+2] = 1 - (distance ?? Math.sqrt(dx*dx + dy*dy)) / 15;
}

function decide(w, b) {
  sense(b, nearest(b,w.plants,15), 0);
  sense(b, nearest(b,w.organisms,15), 3);
  const wall = Math.min(b.x, SIZE-b.x, b.y, SIZE-b.y);
  let obstacle = wall === b.x ? {x:0,y:b.y} : wall === SIZE-b.x ? {x:SIZE,y:b.y}
    : wall === b.y ? {x:b.x,y:0} : {x:b.x,y:SIZE};
  let distance = wall;
  for (const [x,y,r] of w.rocks) {
    const d = Math.hypot(x-b.x,y-b.y) - r;
    if (d < distance) { obstacle = {x,y}; distance = d; }
  }
  sense(b, obstacle, 6, Math.max(0,distance));
  input[9] = b.energy / 120;

  // Parameter layout: input weights [0,80), hidden biases [80,88),
  // output weights [88,112), output biases [112,115).
  for (let i=0; i<PARAMS; i++) weights[i] = b.genome[i] + (w.learning ? b.learned[i] : 0);
  for (let j=0; j<8; j++) {
    let v = weights[80+j];
    for (let i=0; i<10; i++) v += weights[8*i+j] * input[i];
    hidden[j] = Math.tanh(v);
  }
  const actions = [];
  for (let k=0; k<3; k++) {
    let v = weights[112+k];
    for (let j=0; j<8; j++) v += weights[88+3*j+k] * hidden[j];
    const mu = Math.tanh(v), noise = gaussian(w);
    actions.push(clamp(mu + .3*noise,-1,1));
    delta[k] = noise / .3 * (1-mu*mu);
  }
  if (w.learning) {
    // Backpropagate the Gaussian policy's log probability into eligibility traces.
    const trace = b.trace;
    for (let k=0; k<3; k++) trace[112+k] = .9*trace[112+k] + delta[k];
    for (let j=0; j<8; j++) {
      let grad = 0;
      for (let k=0; k<3; k++) {
        const p = 88+3*j+k;
        grad += weights[p]*delta[k];
        trace[p] = .9*trace[p] + hidden[j]*delta[k];
      }
      grad *= 1-hidden[j]*hidden[j];
      trace[80+j] = .9*trace[80+j] + grad;
      for (let i=0; i<10; i++) {
        const p = 8*i+j;
        trace[p] = .9*trace[p] + input[i]*grad;
      }
    }
  }
  return actions;
}

export function step(w) {
  w.t++;
  grow(w);
  const bodies = w.organisms;
  const moves = bodies.map(b => decide(w,b));
  for (let i=0; i<bodies.length; i++) {
    const b = bodies[i], m = moves[i];
    b.angle = (b.angle + .35*m[0] + TAU) % TAU;
    const speed = .4*(m[1]+1);
    b.x = bound(b.x + speed*Math.cos(b.angle));
    b.y = bound(b.y + speed*Math.sin(b.angle));
    m.hit = avoidRocks(b,w.rocks);
    m.dx = m.dy = 0;
  }
  // Apply both halves of a collision together so iteration order has no effect.
  for (let i=0; i<bodies.length; i++) {
    for (let j=0; j<i; j++) {
      const dx = bodies[i].x-bodies[j].x, dy = bodies[i].y-bodies[j].y;
      const d2 = dx*dx + dy*dy;
      if (d2 >= 1) continue;
      const d = Math.sqrt(d2), k = .5*(1-d)/Math.max(d,.001);
      moves[i].dx += k*dx; moves[i].dy += k*dy;
      moves[j].dx -= k*dx; moves[j].dy -= k*dy;
    }
  }
  const eaters = new Map();
  for (let i=0; i<bodies.length; i++) {
    const b = bodies[i], m = moves[i];
    b.x = bound(b.x+m.dx);
    b.y = bound(b.y+m.dy);
    if (m[2] > 0) m.food = nearest(b,w.plants,1.6);
    if (m.food) eaters.set(m.food, (eaters.get(m.food) ?? 0)+1);
  }
  if (eaters.size) w.plants = w.plants.filter(p => !eaters.has(p));
  for (let i=0; i<bodies.length; i++) {
    const b = bodies[i], m = moves[i], before = b.energy;
    const cost = .06*(1+b.age/MAX_AGE) + .12*((m[1]+1)/2)**2 + (m[2]>0 ? .03 : 0);
    const gain = m.food ? 18/eaters.get(m.food) : 0;
    if (gain) w.eaten++;
    b.energy = clamp(before-cost+gain,0,120);
    b.health = Math.min(100,b.health - (b.energy===0 ? 1 : 0) - (m.hit ? 2 : 0) + (b.energy>30 ? .1 : 0));
    b.age++;
    if (w.learning) {
      const reward = b.energy-before, rate = .01*(reward-b.baseline)/18;
      b.baseline = .95*b.baseline + .05*reward;
      for (let j=0; j<PARAMS; j++) b.learned[j] = clamp(b.learned[j] + rate*b.trace[j],-2,2);
    }
  }
  w.orgSteps += bodies.length;
  w.organisms = bodies.filter(b => b.health>0 && b.age<MAX_AGE);
  w.deaths += bodies.length-w.organisms.length;
  for (const b of w.organisms) {
    if (w.organisms.length >= MAX_POP) break;
    if (b.energy>90 && b.age>MIN_AGE) {
      spawn(w,b);
      b.energy *= .5;
      w.births++;
    }
  }
  while (w.organisms.length < 10) { spawn(w); w.respawns++; }
  if (w.t%50===0) {
    w.foodRate = 1000*w.eaten/w.orgSteps;
    w.eaten = w.orgSteps = 0;
    const generations = w.organisms.map(b=>b.gen);
    w.history.push({t:w.t, gen:generations.reduce((a,b)=>a+b)/generations.length, gen_max:Math.max(...generations)});
    if (w.history.length>400) w.history.shift();
  }
}

export function snapshot(w) {
  const stats = {
    t:w.t, pop:w.organisms.length, plants:w.plants.length, births:w.births, deaths:w.deaths,
    respawns:w.respawns, food_rate:w.foodRate, params:PARAMS, learning:w.learning, mutation:w.mutation,
    gen_max:0, gen_avg:0, energy_avg:0, age_avg:0, learned_avg:0
  };
  const orgs = w.organisms.map(b => {
    stats.gen_max = Math.max(stats.gen_max,b.gen);
    stats.gen_avg += b.gen / stats.pop;
    stats.energy_avg += b.energy / stats.pop;
    stats.age_avg += b.age / stats.pop;
    for (const v of b.learned) stats.learned_avg += Math.abs(v);
    return [b.id,b.x,b.y,b.angle,Math.round(b.energy/1.2),b.hue*360,Math.round(b.health),b.age,b.gen];
  });
  stats.learned_avg /= stats.pop * PARAMS;
  const plants = [];
  for (const p of w.plants) plants.push(p.x,p.y);
  return {type:'frame', paused:w.paused, speed:w.speed, stats, orgs, plants, hist:w.history.at(-1)};
}
