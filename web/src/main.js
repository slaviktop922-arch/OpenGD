import './style.css';

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const scoreEl = document.querySelector('#score');
const bestEl = document.querySelector('#best');
const stateEl = document.querySelector('#state');
const speedEl = document.querySelector('#speed');
const overlay = document.querySelector('#overlay');
const message = document.querySelector('#message');
const hint = document.querySelector('#hint');
const startBtn = document.querySelector('#start');
const prevBtn = document.querySelector('#previousLevel');
const nextBtn = document.querySelector('#nextLevel');
const levelNameEl = document.querySelector('#levelName');
const levelDifficultyEl = document.querySelector('#levelDifficulty');

const W = canvas.width, H = canvas.height;
const floor = 318, ceiling = 42, LEVEL_LENGTH = 6200;
const levels = [
  ['Stereo Madness','Easy'],['Back On Track','Easy'],['Polargeist','Normal'],['Dry Out','Normal'],
  ['Base After Base','Hard'],["Can’t Let Go",'Hard'],['Jumper','Hard'],['Time Machine','Harder'],
  ['Cycles','Harder'],['xStep','Harder'],['Clutterfunk','Insane'],['Theory of Everything','Insane'],
  ['Electroman Adventures','Insane'],['Clubstep','Demon'],['Electrodynamix','Insane'],['Hexagon Force','Insane'],
  ['Blast Processing','Harder'],['Theory of Everything 2','Demon'],['Geometrical Dominator','Harder'],
  ['Deadlocked','Demon'],['Fingerdash','Insane'],['Dash','Insane']
];
let levelIndex = 0, mode = 'ready', gameMode = 'cube', score = 0;
let best = Number(localStorage.getItem('opengd-best') || 0);
let player, obstacles = [], portals = [], particles = [], speed = 5, distance = 0;
let last = 0, raf = 0, thrustHeld = false, course = [];

bestEl.textContent = best;

function seeded(seed) {
  let n = seed >>> 0;
  return () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
}
function makeCourse(index) {
  const random = seeded(9127 + index * 7919);
  const shipStart = index % 3 === 2;
  const portalList = [
    { x: 1450, to: shipStart ? 'cube' : 'ship' },
    { x: 3450, to: shipStart ? 'ship' : 'cube' }
  ];
  const hazards = [];
  let x = 520;
  while (x < LEVEL_LENGTH - 220) {
    const portalCount = portalList.filter(p => p.x < x).length;
    const inShip = Boolean(shipStart) !== (portalCount % 2 === 1);
    const gap = 250 + random() * (index < 4 ? 130 : 85);
    const h = 34 + random() * Math.min(48, 18 + index * 1.5);
    if (inShip) {
      const side = random() > .5 ? 'floor' : 'ceiling';
      hazards.push({ x, w: 42, h, side });
      if (index > 8 && random() > .7) hazards.push({ x: x + 105, w: 38, h: 35 + random() * 25, side: side === 'floor' ? 'ceiling' : 'floor' });
    } else {
      hazards.push({ x, w: 34, h: random() > .75 ? h + 16 : h, side: 'floor' });
      if (index > 6 && random() > .76) hazards.push({ x: x + 110, w: 34, h: 34, side: 'floor' });
    }
    x += gap;
  }
  return { hazards, portals: portalList, shipStart };
}
function updateLevelLabel() {
  const [name, difficulty] = levels[levelIndex];
  levelNameEl.textContent = name;
  levelDifficultyEl.textContent = difficulty;
}
function chooseLevel(delta) {
  if (mode === 'playing') return;
  levelIndex = (levelIndex + delta + levels.length) % levels.length;
  updateLevelLabel();
  mode = 'ready'; setup(); draw();
  message.textContent = levels[levelIndex][0];
  hint.textContent = 'Press START, then pass through the portals to change form.';
  startBtn.textContent = 'PLAY LEVEL';
  overlay.classList.remove('hidden');
  stateEl.textContent = 'READY';
}
function setup() {
  const data = makeCourse(levelIndex);
  course = data.hazards;
  portals = data.portals.map(p => ({ ...p, used: false }));
  obstacles = [];
  particles = [];
  gameMode = data.shipStart ? 'ship' : 'cube';
  player = gameMode === 'ship'
    ? { x: 130, y: 170, size: 34, vy: 0, rotation: 0 }
    : { x: 130, y: floor - 34, size: 34, vy: 0, grounded: true, rotation: 0 };
  score = 0; distance = 0; speed = 5; thrustHeld = false;
  scoreEl.textContent = '0'; speedEl.textContent = '1.0×';
}
function begin() {
  cancelAnimationFrame(raf); setup(); mode = 'playing';
  overlay.classList.add('hidden');
  stateEl.textContent = gameMode === 'ship' ? 'SHIP' : 'CUBE';
  last = performance.now(); raf = requestAnimationFrame(loop);
}
function burst(x, y, color = '#71efff', n = 8) {
  for (let i = 0; i < n; i++) particles.push({ x, y, vx: (Math.random() - .5) * 4, vy: (Math.random() - .5) * 4, life: 25, color });
}
function press() {
  if (mode !== 'playing') { begin(); if (gameMode === 'ship') thrustHeld = true; return; }
  if (gameMode === 'ship') thrustHeld = true;
  else if (player.grounded) { player.vy = -12.5; player.grounded = false; burst(player.x + 17, player.y + 30); }
}
function release() { thrustHeld = false; }
function finish(success = false) {
  mode = success ? 'complete' : 'over'; thrustHeld = false;
  if (!success) {
    best = Math.max(best, Math.floor(score));
    localStorage.setItem('opengd-best', best); bestEl.textContent = best;
  }
  stateEl.textContent = success ? 'COMPLETE' : 'CRASHED';
  message.textContent = success ? 'Level complete!' : 'Try again';
  hint.textContent = success ? 'You cleared ' + levels[levelIndex][0] + '.' : 'Progress: ' + Math.floor(distance / LEVEL_LENGTH * 100) + '%';
  startBtn.textContent = success ? 'PLAY AGAIN' : 'RETRY';
  overlay.classList.remove('hidden');
}
function drawBackground() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#101a36'); g.addColorStop(1, '#101025');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(100,130,255,.12)';
  for (let x = 0; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 22; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.fillStyle = '#171d3a'; ctx.fillRect(0, floor, W, H - floor); ctx.fillRect(0, 0, W, ceiling);
  ctx.fillStyle = '#7b6cff'; ctx.fillRect(0, floor, W, 3); ctx.fillRect(0, ceiling, W, 3);
  for (let x = -(distance % 48); x < W; x += 48) {
    ctx.fillStyle = 'rgba(130,120,255,.18)'; ctx.fillRect(x, floor + 22, 24, 3); ctx.fillRect(x, ceiling - 22, 24, 3);
  }
}
function drawPortal(p) {
  const x = p.x - distance, color = p.to === 'ship' ? '#ff69c9' : '#59ed87';
  if (x < -50 || x > W + 50) return;
  ctx.save(); ctx.shadowColor = color; ctx.shadowBlur = 18;
  ctx.strokeStyle = color; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.ellipse(x, 180, 15, 66, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(x, 180, 8, 56, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = color;
  for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 24, 180 + Math.sin(a) * 72, 3, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
function drawShip() {
  ctx.save(); ctx.translate(player.x + 17, player.y + 17); ctx.rotate(player.rotation);
  ctx.shadowColor = '#50eaff'; ctx.shadowBlur = 18;
  ctx.fillStyle = '#50eaff'; ctx.strokeStyle = '#071322'; ctx.lineWidth = 5; ctx.lineJoin = 'miter';
  ctx.beginPath(); ctx.moveTo(-19,-10); ctx.lineTo(5,-10); ctx.lineTo(19,0); ctx.lineTo(5,10); ctx.lineTo(-19,10); ctx.lineTo(-12,0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0; ctx.fillStyle = '#eaffff'; ctx.fillRect(-5,-5,9,10);
  ctx.fillStyle = thrustHeld ? '#ffb35c' : '#91f6ff';
  ctx.beginPath(); ctx.moveTo(-17,-5); ctx.lineTo(-29-Math.random()*(thrustHeld?12:3),0); ctx.lineTo(-17,5); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function draw() {
  drawBackground();
  for (const p of portals) drawPortal(p);
  for (const o of course) {
    const x = o.x - distance; if (x < -60 || x > W + 60) continue;
    ctx.shadowColor = '#ff4d9d'; ctx.shadowBlur = 14; ctx.fillStyle = '#ff4d9d';
    ctx.beginPath();
    if (o.side === 'floor') { ctx.moveTo(x,floor); ctx.lineTo(x+o.w/2,floor-o.h); ctx.lineTo(x+o.w,floor); }
    else { ctx.moveTo(x,ceiling); ctx.lineTo(x+o.w/2,ceiling+o.h); ctx.lineTo(x+o.w,ceiling); }
    ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
  }
  if (player) {
    if (gameMode === 'ship') drawShip();
    else {
      ctx.save(); ctx.translate(player.x+17,player.y+17); ctx.rotate(player.rotation);
      ctx.shadowColor='#50eaff'; ctx.shadowBlur=20; ctx.fillStyle='#50eaff'; ctx.fillRect(-17,-17,34,34);
      ctx.shadowBlur=0; ctx.strokeStyle='#eaffff'; ctx.lineWidth=3; ctx.strokeRect(-12,-12,24,24);
      ctx.fillStyle='#102039'; ctx.fillRect(-8,-5,5,5); ctx.fillRect(4,-5,5,5); ctx.restore();
    }
  }
  for (const p of particles) { ctx.globalAlpha=Math.max(0,p.life/25); ctx.fillStyle=p.color; ctx.fillRect(p.x,p.y,4,4); ctx.globalAlpha=1; }
}
function update(dt) {
  const step = Math.min(dt / 16.67, 2.2);
  speed = Math.min(5 + levelIndex * .12 + distance / 1600, 9);
  distance += speed * step; score = distance / 10;
  scoreEl.textContent = Math.floor(score); speedEl.textContent = (speed / 5).toFixed(1) + '×';
  for (const p of portals) {
    if (!p.used && p.x - distance <= player.x + 18) {
      p.used = true; gameMode = p.to;
      if (gameMode === 'ship') { player.vy = 0; player.y = Math.max(ceiling + 30, Math.min(floor - 64, player.y)); }
      else { player.vy = 0; player.y = floor - player.size; player.grounded = true; player.rotation = 0; }
      burst(player.x + 17, player.y + 17, p.to === 'ship' ? '#ff69c9' : '#59ed87', 18);
      stateEl.textContent = gameMode.toUpperCase();
    }
  }
  if (gameMode === 'ship') {
    player.vy += (thrustHeld ? -.72 : .42) * step;
    player.vy = Math.max(-7.2, Math.min(7.2, player.vy));
    player.y += player.vy * step;
    player.rotation = Math.max(-.58, Math.min(.58, player.vy * .075));
    // Standard ship mode has a ceiling and floor; touching either is a crash.
    if (player.y < ceiling + 20 || player.y + player.size > floor - 20) { finish(); return; }
  } else {
    player.vy += .68 * step; player.y += player.vy * step;
    if (player.y >= floor - player.size) { player.y=floor-player.size; player.vy=0; player.grounded=true; player.rotation=Math.round(player.rotation/(Math.PI/2))*(Math.PI/2); }
    else player.rotation += .09 * step;
  }
  for (const o of course) {
    const x = o.x - distance;
    if (x > player.x + 50 || x + o.w < player.x) continue;
    const hitX = player.x + 28 > x + 5 && player.x + 6 < x + o.w - 5;
    const hitY = o.side === 'floor' ? player.y + 29 > floor - o.h + 7 : player.y + 5 < ceiling + o.h - 7;
    if (hitX && hitY) { finish(); return; }
  }
  for (const p of particles) { p.x+=p.vx*step; p.y+=p.vy*step; p.life-=step; }
  particles=particles.filter(p=>p.life>0);
  if (distance >= LEVEL_LENGTH) finish(true);
}
function loop(now) {
  const dt=now-last; last=now;
  if (mode==='playing') update(dt);
  draw(); if (mode==='playing') raf=requestAnimationFrame(loop);
}
window.addEventListener('keydown',e=>{
  if(['Space','ArrowUp','KeyW','KeyR'].includes(e.code)) e.preventDefault();
  if(e.code==='KeyR'){begin();return;}
  if(e.repeat)return;
  if(['Space','ArrowUp','KeyW'].includes(e.code)) press();
});
window.addEventListener('keyup',e=>{if(['Space','ArrowUp','KeyW'].includes(e.code))release();});
canvas.addEventListener('pointerdown',e=>{e.preventDefault();press();});
window.addEventListener('pointerup',release); window.addEventListener('pointercancel',release);
startBtn.addEventListener('click',begin);
prevBtn.addEventListener('click',()=>chooseLevel(-1)); nextBtn.addEventListener('click',()=>chooseLevel(1));
updateLevelLabel(); setup(); draw();
message.textContent=levels[levelIndex][0]; hint.textContent='Press START, then pass through the portals to change form.';
