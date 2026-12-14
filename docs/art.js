// Small, reusable microscope textures. All the detail is painted once, in local coordinates.
const tau = Math.PI * 2;
function random(seed) {
  return () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
}

function surface(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d',{willReadFrequently:true});
}

function spot(g, x, y, r, color) {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, tau);
  g.fill();
}

function glow(g, x, y, r, color) {
  const light = g.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, color);
  light.addColorStop(1, 'transparent');
  spot(g, x, y, r, light);
}

// A single atlas keeps texture switches independent of population size.
// Map the full inherited hue circle to a palette distinct from green food.
const hues = [4,16,24,33,40,47,157,166,175,182,193,204,217,232,248,265,281,307,331,348];
const atlas = surface(224*10,112*7);
const small = surface(112*10,56*6);
small.imageSmoothingQuality='high';
const sprites = new Map();

export function tileIndex(hue, variant) {
  return Math.round(hue * hues.length / 360) % hues.length + variant * hues.length;
}

export function textureAtlas() {
  for (let i=0; i<60; i++) cell((i%20)*18, Math.floor(i/20));
  atlas.drawImage(bud,0,672);
  return atlas.canvas;
}

function cell(hue, variant) {
  const index = Math.round(hue * hues.length / 360) % hues.length;
  const h = hues[index];
  const key = tileIndex(hue,variant);
  if (sprites.has(key)) return sprites.get(key);
  const rand = random(943 + key);
  const tint = (l, a = 1, shift = 0) => 'hsla(' + (h + shift) + ',78%,' + l + '%,' + a + ')';
  const g = surface(224, 112);
  g.translate(144, 56);
  g.lineCap = 'round';
  g.scale(1, [1, .83, 1.15][variant]);
  glow(g, 0, 0, 51, tint(50, .25));
  // The pointed end trails behind the heading. Two fine, fading flagella.
  for (const sign of [-1, 1]) {
    const ink = g.createLinearGradient(-55, 0, -141, 0);
    ink.addColorStop(0, tint(92));
    ink.addColorStop(.4, tint(70, .83, sign * 25));
    ink.addColorStop(1, tint(60, 0));
    g.strokeStyle = ink;
    g.lineWidth = sign > 0 ? 1.5 : 2;
    g.beginPath();
    g.moveTo(-50, 0);
    g.bezierCurveTo(-76, sign * 11, -78, -13, -105, sign * 4);
    g.quadraticCurveTo(-127, 12, -143, sign * 21);
    g.stroke();
  }
  const body = new Path2D();
  body.moveTo(-59, 0);
  body.bezierCurveTo(-41, -21, 21, -32, 49, -14);
  body.bezierCurveTo(83, 9, 29, 30, -11, 21);
  body.bezierCurveTo(-34, 17, -56, 9, -59, 0);
  const gel = g.createLinearGradient(0, -25, 0, 24);
  for (const [t, c] of [[0,tint(91)], [.15,tint(62,.9,12)], [.47,tint(22,.69)],
    [.69,tint(35,.76,-16)], [.9,tint(62,.96)], [1,tint(96)]]) gel.addColorStop(t,c);
  g.fillStyle = gel;
  g.fill(body);
  g.save();
  g.clip(body);
  g.lineWidth = 9;
  g.strokeStyle = tint(82,.46);
  g.stroke(body);
  g.lineWidth = 5;
  g.strokeStyle = tint(24,.64);
  g.stroke(body);
  for (let i = 0; i < 310; i++) {
    const x = rand()*120-60, y = rand()*48-24;
    spot(g,x,y,rand()*1.5,rand()>.42 ? tint(87,rand()*.83,45) : '#00162080');
  }
  for (let i = 0; i < 18; i++) {
    const x = rand()*88-42, y = rand()*27-14, r = 1+rand()*3.8;
    spot(g,x,y,r,tint(80,.9,-25));
    spot(g,x+.35,y-.4,r*.79,tint(21,.93,24));
    spot(g,x-r*.3,y-r*.56,r*.31,'#fffada');
  }
  g.translate(3+rand()*13,-1);
  g.rotate(-.16);
  g.scale(1.16,1);
  const core = g.createRadialGradient(-4,-5,1,0,0,12);
  for (const [t, c] of [[0,'#fff'],[.25,tint(88)],[.64,tint(53,1,-17)],[.8,tint(38)],[.92,tint(93)],[1,tint(57)]]) core.addColorStop(t,c);
  spot(g,0,0,12,core);
  for (let i=0;i<42;i++) spot(g,rand()*14-7,rand()*14-7,rand(), '#fffff4aa');
  g.restore();
  g.strokeStyle = tint(89);
  g.lineWidth = 2.2;
  g.stroke(body);
  g.strokeStyle = '#fffefa';
  g.lineWidth = 2.8;
  g.beginPath();
  g.moveTo(-27,-16);
  g.quadraticCurveTo(-8,-24,18,-22);
  g.stroke();
  const x = key%10 * 224, y = Math.floor(key/10) * 112;
  atlas.drawImage(g.canvas,x,y);
  small.drawImage(g.canvas,x/2,y/2,112,56);
  const tile = {x,y};
  sprites.set(key, tile);
  return tile;
}

export function paintCell(g, organism, x, y, length, angle) {
  const tile = cell(organism.hue, organism.id % 3);
  const k = length < 52 ? .5 : 1;
  const scale = length / 118;
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.drawImage(k===1 ? atlas.canvas : small.canvas, tile.x*k,tile.y*k,224*k,112*k, -144*scale, -56*scale, 224*scale, 112*scale);
  g.restore();
}

function plantBud() {
  const g = surface(64,64);
  glow(g,32,32,32,'#8eff14a6');
  for (const [x,y,r] of [[22,36,10],[40,37,8],[32,22,12]]) {
    const gel = g.createRadialGradient(x-r*.35,y-r*.5,0,x,y,r);
    gel.addColorStop(0,'#f1ff97');
    gel.addColorStop(.4,'#a2ed2e');
    gel.addColorStop(1,'#306308');
    spot(g,x,y,r,gel);
  }
  return g.canvas;
}
export const bud = plantBud();

// Layer interpolated noise at different scales for water and porous stone.
function noise(seed) {
  const rand = random(seed);
  const data = Float32Array.from({ length: 256*256 }, rand);
  const sample = (x,y) => data[(x & 255) + ((y & 255)<<8)];
  return (x,y) => {
    const i=Math.floor(x), j=Math.floor(y);
    let u=x-i, v=y-j;
    u*=u*(3-2*u);
    v*=v*(3-2*v);
    return (1-v)*((1-u)*sample(i,j)+u*sample(i+1,j)) +
      v*((1-u)*sample(i,j+1)+u*sample(i+1,j+1));
  };
}

function seabed() {
  const w = 640, h = 480;
  const g = surface(w,h), image=g.createImageData(w,h);
  const n = noise(303), rand = random(7);
  for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
    const a=x/82, b=y/82;
    const cloud = n(a,b)+.6*n(a*3,b*3)+.3*n(a*10,b*10)+.14*n(a*32,b*32);
    const v = cloud*cloud*cloud + rand()*.22;
    const i = (y*w+x)*4;
    image.data[i]=1+v;
    image.data[i+1]=8+v*8;
    image.data[i+2]=10+v*9;
    image.data[i+3]=255;
  }
  g.putImageData(image,0,0);
  for (let i=0;i<2600;i++) {
    const x=rand()*w, y=rand()*h, r=.14+rand()**5*1.35;
    g.globalAlpha=.12+rand()*.48;
    glow(g,x,y,r*3.6, i%3 ? '#58cfff8a' : '#f29e488a');
    spot(g,x,y,r*.68, i%3 ? '#bcefff':'#ffe6b4');
  }
  return g.canvas;
}

function stone(seed) {
  const g=surface(224,224), n=noise(seed), rand=random(seed);
  const image=g.createImageData(224,224);
  const height = new Float32Array(224*224);
  for (let y=0;y<224;y++) for (let x=0;x<224;x++) {
    const r=Math.hypot(x-112,y-112);
    height[y*224+x] = Math.sqrt(Math.max(0, 10000-r*r))*.63 + 25*n(x/51,y/51)
      + 10*n(x/16,y/16) + 6*n(x/6,y/6) + 4*n(x/2,y/2) + rand()*3;
  }
  for (let y=1;y<223;y++) for (let x=1;x<223;x++) {
    const p=y*224+x, i=p*4, r=Math.hypot(x-112,y-112);
    if (r>84+20*n(x/32,y/32)+6*rand()) continue;
    const rim=Math.max(0, (r-72)/26);
    const slope=height[p]-height[p-225];
    const lit=Math.max(.08, (243-x-y)/157);
    const v= Math.max(0,slope+.72)*(3+lit*18+rim*lit*11);
    const warm=n(x/13,y/13)>.68;
    image.data[i]=4+v*(warm?1.27:.66);
    image.data[i+1]=12+v;
    image.data[i+2]=14+v*(warm?.52:1.13);
    image.data[i+3]=255;
  }
  g.putImageData(image,0,0);
  return g.canvas;
}
const floor = seabed();
const stones = [stone(12),stone(159),stone(462)];

export function environment(g, width, height, rocks, camera) {
  g.drawImage(floor,0,0,width,height);
  rocks.forEach(([x,y,r],i) => {
    const px = camera.x + x*camera.sx, py = camera.y + y*camera.sy;
    const rx = r*camera.sx, ry = r*camera.sy;
    glow(g,px+rx*.2,py+ry*.3,Math.max(rx,ry)*1.65,'#000');
    g.drawImage(stones[i%3],px-rx*1.15,py-ry*1.15,rx*2.3,ry*2.3);
  });
}
