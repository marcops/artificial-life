import * as habitat from './habitat.js';
import {paintCell} from './art.js';

const $ = id => document.getElementById(id);
const number = new Intl.NumberFormat('en-US', {minimumIntegerDigits:1});
const format = n => number.format(n);
const speedButtons = document.querySelectorAll('[data-speed]');
let world, frame, selected, sample, history = [], lastUI = 0;
const extras = {
  births:'Births', deaths:'Deaths', respawns:'Random respawns',
  gen_avg:'Average generation', energy_avg:'Average energy', age_avg:'Average age',
  food_rate:'Food per organism per 1,000 steps',
  learned_avg:'Mean weight change |Δw|', params:'Parameters per network'
};
for (const [key,label] of Object.entries(extras)) {
  const row = document.createElement('div');
  row.className='row';
  row.textContent=label;
  const value = document.createElement('b');
  value.id=key;
  row.append(value);
  $('stats').append(row);
}

function status(text) {
  $('state').textContent=text;
  $('state').classList.toggle('live',text==='Live');
}

function inspect(b, following) {
  const now=performance.now();
  const changed=selected!==b?.id;
  if (changed) {
    const portrait=$('portrait').getContext('2d');
    portrait.clearRect(0,0,240,152);
    if (b) paintCell(portrait,b,132,76,166,-.46);
    $('name').textContent=b ? 'Organism '+habitat.tag(b.id) : 'Organism died';
    $('generation').textContent=b ? 'Generation '+format(b.gen) : 'Click another organism in the habitat';
    selected=b?.id;
  }
  if ($('follow').ariaPressed!==String(following)) $('follow').setAttribute('aria-pressed',following);
  const label=$('follow').querySelector('span');
  const action=!b ? 'Select another' : following ? 'Stop following' : 'Follow organism';
  if (label.textContent!==action) label.textContent=action;
  if (!changed && !frame.paused && now-lastUI<180) return;
  lastUI=now;
  for (const key of ['age','energy','health']) {
    $(key).value=b?.[key] ?? 0;
    $(key+'Text').textContent=b ? format(b[key])+(key==='age'?' / '+format(world.config.max_age)+' steps':'%') : '–';
  }
  $('step').textContent='Step '+format(frame.stats.t);
  for (const key of ['pop','plants','gen_max']) $(key).textContent=format(frame.stats[key]);
  if ($('settings').open) showExtras();
}
function showExtras() {
  if (frame) for (const key in extras) $(key).textContent=frame.stats[key].toLocaleString('en-US',{maximumFractionDigits:4});
}

const chart=$('graph'), g=chart.getContext('2d');
function plot() {
  const w=chart.clientWidth, h=chart.clientHeight;
  if (!history.length || !w || !h) return;
  const dpr=Math.min(2,devicePixelRatio);
  chart.width=w*dpr;
  chart.height=h*dpr;
  g.scale(dpr,dpr);
  const low=history[0].t, high=Math.max(low+200,history.at(-1).t);
  const tick=Math.max(1,Math.ceil(Math.max(...history.map(p=>p.gen_max))/4));
  g.font='11px system-ui';
  g.fillStyle='#c2d3d0';
  const left=g.measureText(format(tick*4)).width+9;
  const x=t=>left+(w-left-5)*(t-low)/(high-low), y=v=>9+(h-32)*(1-v/(tick*4));
  for (let i=0;i<5;i++) {
    g.textAlign='right';
    g.fillText(format(tick*i),left-7,y(tick*i)+4);
    g.fillStyle='#334643';
    g.fillRect(left,y(tick*i),w-left-5,1);
    g.fillStyle='#c2d3d0';
  }
  const marks=Math.max(2,Math.floor((w-left)/68));
  for (let i=0;i<=marks;i++) {
    const t=Math.round(low+(high-low)*i/marks);
    g.textAlign=i===0?'left':i===marks?'right':'center';
    g.fillText(format(t),x(t),h-3);
  }
  for (const [key,color] of [['gen_max','#91fac0'],['gen','#bca2ff']]) {
    g.beginPath();
    g.lineWidth=2;
    g.strokeStyle=color;
    let prev=history[0][key];
    for (const p of history) {
      if (key==='gen_max') g.lineTo(x(p.t),y(prev));
      g.lineTo(x(p.t),y(p[key]));
      prev=p[key];
    }
    g.stroke();
    g.beginPath();
    g.arc(x(history.at(-1).t),y(prev),3,0,Math.PI*2);
    g.fillStyle=color;
    g.fill();
  }
  if (history.at(-1).t<=world.config.repro_min_age && history.at(-1).gen_max===0) {
    g.textAlign='center';
    g.font='13px system-ui';
    g.fillStyle='#b9ccca';
    g.fillText('Births can begin after step '+format(world.config.repro_min_age), x((low+high)/2),y(tick*2)-6);
  }
  chart.setAttribute('aria-label','Highest generation '+history.at(-1).gen_max+', average '+format(history.at(-1).gen));
}
new ResizeObserver(plot).observe(chart);

function settings() {
  $('countValue').textContent=$('count').value;
  $('mutationValue').textContent=(+$('mutation').value).toFixed(2);
}
function initialize(msg) {
  lastUI=0;
  selected=null;
  $('count').value=msg.config.n_start;
  world=msg;
  frame=sample=null;
  $('rate').hidden=true;
  $('age').max=msg.config.max_age;
  $('base').textContent=msg.baseRate;
  $('mutation').value=msg.config.mutation;
  $('learning').checked=msg.config.learning;
  settings();
  history=msg.history;
  plot();
  habitat.reset(world,inspect);
}

function render(msg) {
  const now=performance.now(), step=msg.stats.t;
  if (msg.speed!==frame?.speed || msg.paused!==frame?.paused) {
    status(msg.paused?'Paused':'Live');
    $('playIcon').setAttribute('d',msg.paused?'M6 3l15 9-15 9z':'M5 4h5v16H5zm9 0h5v16h-5z');
    const label=msg.paused?'Resume':'Pause';
    $('pause').title=label+' (Space)';
    $('pause').setAttribute('aria-label',label);
    for (const el of speedButtons) el.setAttribute('aria-pressed',+el.dataset.speed===msg.speed);
    sample={now,step};
    $('rate').hidden=true;
  }
  if (!msg.paused && msg.speed>1 && now-sample.now>=1500) {
    const actual=(step-sample.step)*1000/(now-sample.now)/world.baseRate;
    $('rate').textContent='Actual speed '+format(Math.round(actual*10)/10)+'×';
    $('rate').hidden=actual>msg.speed*.93;
    sample={now,step};
  }
  if (frame?.stats.learning!==msg.stats.learning || frame?.stats.mutation!==msg.stats.mutation) {
    $('learning').checked=msg.stats.learning;
    $('mutation').value=msg.stats.mutation;
    settings();
  }
  frame=msg;
  if (msg.hist && history.at(-1)?.t!==msg.hist.t) {
    history.push(msg.hist);
    if (history.length>400) history.shift();
    plot();
  }
  habitat.update(msg,world.baseRate);
}

const worker = new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
function send(cmd,value) {
  worker.postMessage({cmd,value});
}

function fileError(message) {
  $('fileError').textContent=message;
  $('fileError').hidden=!message;
}

worker.onerror=()=>status('Could not start the simulation');
worker.onmessage=({data:msg})=>{
  switch (msg.type) {
    case 'init': initialize(msg); break;
    case 'frame': render(msg); break;
    case 'saved':
      $('saveStatus').textContent='Saved in this browser at step '+format(msg.t)+'.';
      $('files').classList.remove('warning');
      $('saveNow').disabled=false;
      break;
    case 'storageError':
      $('files').classList.add('warning');
      $('saveStatus').textContent='Your browser could not save this world. Download a copy to keep your progress.';
      $('saveNow').disabled=true;
      break;
    case 'download': {
      const link=document.createElement('a');
      link.href=URL.createObjectURL(msg.file);
      link.download='artificial-life-'+msg.t+'.json';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      break;
    }
    case 'loaded':
      $('saves').close();
      break;
    case 'importError':
      fileError('Invalid or incompatible save file. Your current world is unchanged.');
      break;
  }
};
$('files').onclick=()=>{
  fileError('');
  $('saves').showModal();
};
$('closeSaves').onclick=()=>$('saves').close();
$('download').onclick=()=>send('export');
$('saveNow').onclick=()=>{
  $('saveStatus').textContent='Saving…';
  send('save');
};
$('upload').onclick=()=>$('file').click();
$('file').onchange=()=>{
  const file=$('file').files[0];
  if (!file) return;
  if (file.size>8*1024*1024) {
    fileError('Choose a file up to 8 MB.');
    $('file').value='';
    return;
  }
  $('replace').returnValue='';
  $('replace').showModal();
};
$('replace').onclose=async()=>{
  const file=$('file').files[0];
  $('file').value='';
  if ($('replace').returnValue!=='load') return;
  try { send('import',await file.text()); }
  catch { fileError('Could not read the file.'); }
};
document.addEventListener('visibilitychange',()=>send('visible',!document.hidden));
window.addEventListener('pagehide',()=>send('visible',false));
window.addEventListener('pageshow',e=>{ if(e.persisted) send('visible',!document.hidden); });
$('pause').onclick=()=>send('pause',!frame?.paused);
for (const el of speedButtons) el.onclick=()=>send('speed',+el.dataset.speed);
$('follow').onclick=habitat.follow;
$('options').onclick=()=>{showExtras(); $('settings').showModal();};
$('count').oninput=settings;
$('mutation').oninput=settings;
$('mutation').onchange=e=>send('mutation',+e.target.value);
$('learning').onchange=e=>send('learning',e.target.checked);
$('reset').onclick=()=>{
  $('initialPop').textContent=$('count').value;
  $('restart').returnValue='';
  $('restart').showModal();
};
$('restart').onclose=()=>{
  if ($('restart').returnValue==='reset') send('reset',+$('count').value);
};
window.addEventListener('keydown',e=>{
  if (e.code==='Space' && !e.repeat && !e.target.closest('button,input,dialog')) {
    e.preventDefault();
    $('pause').click();
  }
});
send('visible',!document.hidden);
