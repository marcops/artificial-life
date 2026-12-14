import {bud, environment, paintCell} from './art.js';

import {renderer} from './gl.js';

const layer = document.getElementById('sprites');
let gpu = renderer(layer);
layer.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  gpu = null;
  draw();
});
layer.addEventListener('webglcontextrestored', () => {
  gpu = renderer(layer);
  draw();
});

export const tag = id => '#' + String(id).padStart(3, '0');
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
const canvas = document.getElementById('life');
const water = document.getElementById('water').getContext('2d', {alpha:false});
const g = canvas.getContext('2d');
const overview = document.getElementById('overview');
let width, height, bottom, size, rocks, camera, selected, following, notify;
let bodies = new Map(), plants = [];
let zoom = 1, cx, cy, drag, animation, start, duration;

export function reset(world, onSelect) {
  clearTimeout(animation);
  notify = onSelect;
  size = world.size;
  rocks = world.rocks;
  selected = null;
  center();
  bodies.clear();
  camera = null;
  resize();
}

function resize() {
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  bottom = height - document.querySelector('.time').offsetTop + Math.min(32,width*.045);
  const dpr = Math.min(1.5, devicePixelRatio, Math.sqrt(2000000/(width*height)));
  layer.width = Math.round(width*dpr);
  layer.height = Math.round(height*dpr);
  for (const ctx of [g,water]) {
    ctx.canvas.width = Math.round(width*dpr);
    ctx.canvas.height = Math.round(height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
  }
  camera = null;
  draw();
}
new ResizeObserver(resize).observe(canvas);

function center() {
  cx = cy = size/2;
  zoom = 1;
  following = false;
}

function view(target) {
  const pad = Math.min(32, width*.045);

  const sx = (width-2*pad)*zoom/size, sy = Math.max(1,height-pad-bottom)*zoom/size;
  if (following && target) {
    cx = target.x;
    cy = target.y;
  }
  const edge = size/(2*zoom);
  cx = clamp(cx,edge,size-edge);
  cy = clamp(cy,edge,size-edge);
  const x = width/2 - sx*cx, y = (height+pad-bottom)/2 - sy*cy;
  if (!camera || x!==camera.x || y!==camera.y || sx!==camera.sx || sy!==camera.sy) {
    camera = {x,y,sx,sy};
    overview.hidden = zoom===1;
    environment(water,width,height,rocks,camera);
  }
}

export function update(frame, baseRate) {
  const next = new Map();
  for (const [id,x,y,angle,energy,hue,health,age,gen] of frame.orgs) {
    const old = bodies.get(id);
    const ox = old?.x ?? x, oy = old?.y ?? y, oa = old?.angle ?? angle;
    const turn = angle - oa;
    next.set(id, {id,energy,hue,health,age,gen,ox,oy,oa,
      dx:x-ox, dy:y-oy, da:Math.atan2(Math.sin(turn),Math.cos(turn))});
  }
  const first = !bodies.size;
  bodies = next;
  plants = frame.plants;
  if (selected == null && bodies.size) {
    let best = Infinity;
    for (const b of bodies.values()) {
      const d = Math.hypot(b.ox-size/2,b.oy-size/2);
      if (d<best) { best=d; selected=b.id; }
    }
  }
  if (following && !bodies.has(selected)) center();
  start = performance.now();
  duration = first || frame.paused ? 0 : 1000/(frame.speed*baseRate);
  clearTimeout(animation);
  animate(start);
  notify(bodies.get(selected),following);
}

function animate(now) {
  const fraction = duration<=50 ? 1 : Math.min(1,(now-start+50)/duration);
  for (const b of bodies.values()) {
    b.x=b.ox+b.dx*fraction;
    b.y=b.oy+b.dy*fraction;
    b.angle=b.oa+b.da*fraction;
  }
  draw();
  if (fraction<1) animation=setTimeout(() => animate(performance.now()),50);
}

function drawBody(b) {
  if (gpu) gpu.add(b.px,b.py,b.length,b);
  else paintCell(g,b,b.px,b.py,b.length,b.angle);
}

function draw() {
  if (!bodies.size || !width || !height || document.hidden) return;
  const target=bodies.get(selected);
  view(target);
  const {x,y,sx,sy} = camera;
  g.clearRect(0,0,width,height);
  const base = clamp(Math.sqrt(sx*sy)/zoom*4.4,19,54)*zoom;
  const d=base*.45;
  for (let i=0;i<plants.length;i+=2) {
    const px=x+plants[i]*sx, py=y+plants[i+1]*sy;
    if (px>=-d && px<width+d && py>=-d && py<height+d) {
      if (gpu) gpu.add(px,py,d);
      else g.drawImage(bud,px-d/2,py-d/2,d,d);
    }
  }
  for (const b of bodies.values()) {
    b.px=x+b.x*sx;
    b.py=y+b.y*sy;
    b.length=base*(.55+b.energy*.009)*(.83+(b.id*37%41)/120);
    if (b!==target && b.px>-base && b.py>-base && b.px<width+base && b.py<height+base)
      drawBody(b);
  }
  if (target) {
    const b=target;
    b.length*=1.55;
    drawBody(b);
    reticle(b.px,b.py,b.length*.68+5,tag(b.id));
  }
  gpu?.draw(width,height);
}

function reticle(x,y,r,label) {
  g.strokeStyle='#fffff2';
  g.lineWidth=1.2;
  g.beginPath();
  g.arc(x,y,r,0,Math.PI*2);
  for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    g.moveTo(x+(r-4)*dx,y+(r-4)*dy);
    g.lineTo(x+(r+4)*dx,y+(r+4)*dy);
  }
  g.font='600 13px system-ui';
  const w=g.measureText(label).width+14;
  const dx=x+r+w+10>width ? -1 : 1, dy=y<r+26 ? 1 : -1;
  const tx=x+dx*(r+5), ty=y+dy*(r+5);
  g.moveTo(x+dx*r*.707,y+dy*r*.707);
  g.lineTo(tx,ty);
  g.stroke();
  const left=dx<0 ? tx-w : tx;
  g.beginPath();
  g.roundRect(left,ty-11,w,22,5);
  g.fillStyle='#061211eb';
  g.fill();
  g.stroke();
  g.fillStyle='#fffef4';
  g.fillText(label,left+7,ty+4.5);
}

function refresh() {
  if (!bodies.size) return;
  draw();
  notify(bodies.get(selected),following);
}

export function follow() {
  if (!bodies.size) return;
  if (following) center();
  else if (bodies.has(selected)) {
    following=true;
    zoom=2.4;
  } else {
    selected=bodies.keys().next().value;
  }
  refresh();
}
overview.onclick=()=>{ center(); refresh(); };
canvas.onpointerdown = e => {
  if (!camera) return;
  canvas.setPointerCapture(e.pointerId);
  drag={x:e.clientX,y:e.clientY,cx,cy, moved:false};
};
canvas.onpointermove = e => {
  if (!drag) return;
  const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
  if (Math.hypot(dx,dy)>5) drag.moved=true;
  if (drag.moved && zoom>1) {
    following=false;
    cx=drag.cx-dx/camera.sx;
    cy=drag.cy-dy/camera.sy;
    refresh();
  }
};
canvas.onpointercancel=()=>{drag=null;};
canvas.onpointerup = e => {
  if (!drag) return;
  const moved=drag.moved;
  drag=null;
  if (moved) return;
  let best=Infinity;
  for (const b of bodies.values()) {
    const d=Math.hypot(e.offsetX-b.px,e.offsetY-b.py);
    if (d<Math.max(14,b.length*.56) && d<best) { selected=b.id; best=d; }
  }
  refresh();
};
canvas.onwheel = e => {
  if (!camera) return;
  e.preventDefault();
  const old=zoom;
  zoom=clamp(zoom*Math.exp(-e.deltaY*.002),1,4);
  if (!following) {
    cx+=(e.offsetX-width/2)*(1-old/zoom)/camera.sx;
    cy+=(e.offsetY-camera.y-cy*camera.sy)*(1-old/zoom)/camera.sy;
  }
  if (zoom===1) center();
  refresh();
};
canvas.onkeydown = e => {
  if (!bodies.size || !['ArrowRight','ArrowLeft'].includes(e.key)) return;
  e.preventDefault();
  const ids=[...bodies.keys()];
  selected=ids[(ids.indexOf(selected)+(e.key==='ArrowRight'?1:-1)+ids.length)%ids.length];
  refresh();
};
