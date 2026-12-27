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
const cubeBtn = document.querySelector('#cubeMode');
const shipBtn = document.querySelector('#shipMode');

const W = canvas.width, H = canvas.height;
const floor = 318, ceiling = 42;
let mode = 'ready', gameMode = 'cube', score = 0, best = Number(localStorage.getItem('opengd-best') || 0);
let player, obstacles, particles, speed, spawnIn, last = 0, raf = 0, thrustHeld = false;
bestEl.textContent = best;

function reset() {
  score = 0; speed = 5; spawnIn = gameMode === 'ship' ? 92 : 65;
  obstacles = []; particles = [];
  player = gameMode === 'ship'
    ? { x: 130, y: 180, size: 34, vy: 0, rotation: 0 }
    : { x: 120, y: floor - 34, size: 34, vy: 0, grounded: true, rotation: 0 };
  scoreEl.textContent = '0'; speedEl.textContent = '1.0×'; thrustHeld = false;
}
function selectMode(next) {
  gameMode = next;
  cubeBtn.classList.toggle('selected', next === 'cube');
  shipBtn.classList.toggle('selected', next === 'ship');
  hint.textContent = next === 'ship'
    ? 'Hold SPACE, ↑, W or touch to fly up. Release to descend.'
    : 'Press Space, ↑, W or tap to jump.';
  message.textContent = 'Ready?';
  startBtn.textContent = 'START ' + (next === 'ship' ? 'FLIGHT' : 'RUN');
  mode = 'ready'; reset(); draw(); overlay.classList.remove('hidden');
  stateEl.textContent = 'READY';
}
function begin() {
  cancelAnimationFrame(raf); reset(); mode = 'playing';
  overlay.classList.add('hidden'); stateEl.textContent = gameMode === 'ship' ? 'FLYING' : 'RUNNING';
  last = performance.now(); raf = requestAnimationFrame(loop);
}
function burst(x, y, n = 7) {
  for (let i = 0; i < n; i++) particles.push({ x, y, vx: (Math.random() - .5) * 4, vy: (Math.random() - .5) * 4, life: 25 });
}
function press() {
  if (gameMode === 'ship') { if (mode !== 'playing') begin(); thrustHeld = true; }
  else if (mode !== 'playing') begin();
  else if (player.grounded) { player.vy = -12.8; player.grounded = false; burst(player.x + 17, player.y + 30); }
}
function release() { thrustHeld = false; }
function end() {
  mode = 'over'; thrustHeld = false; stateEl.textContent = 'CRASHED';
  best = Math.max(best, Math.floor(score)); localStorage.setItem('opengd-best', best); bestEl.textContent = best;
  message.textContent = 'Run ended'; hint.textContent = 'Score: ' + Math.floor(score) + ' · Try again and beat your best.';
  startBtn.textContent = 'TRY AGAIN'; overlay.classList.remove('hidden');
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
  for (let x = -(score * 2 % 48); x < W; x += 48) {
    ctx.fillStyle = 'rgba(130,120,255,.18)'; ctx.fillRect(x, floor + 22, 24, 3); ctx.fillRect(x, ceiling - 22, 24, 3);
  }
}
function drawShip() {
  ctx.save(); ctx.translate(player.x + 17, player.y + 17); ctx.rotate(player.rotation);
  ctx.shadowColor = '#50eaff'; ctx.shadowBlur = 18;
  ctx.fillStyle = '#50eaff'; ctx.strokeStyle = '#071322'; ctx.lineWidth = 5; ctx.lineJoin = 'miter';
  ctx.beginPath(); ctx.moveTo(-19, -10); ctx.lineTo(5, -10); ctx.lineTo(19, 0); ctx.lineTo(5, 10); ctx.lineTo(-19, 10); ctx.lineTo(-12, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0; ctx.fillStyle = '#eaffff'; ctx.fillRect(-5, -5, 9, 10);
  ctx.fillStyle = thrustHeld ? '#ffb35c' : '#91f6ff';
  ctx.beginPath(); ctx.moveTo(-17, -5); ctx.lineTo(-29 - Math.random() * (thrustHeld ? 12 : 3), 0); ctx.lineTo(-17, 5); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function draw() {
  drawBackground();
  for (const o of obstacles) {
    ctx.shadowColor = '#ff4d9d'; ctx.shadowBlur = 16; ctx.fillStyle = '#ff4d9d';
    ctx.beginPath();
    if (o.side === 'floor') { ctx.moveTo(o.x, floor); ctx.lineTo(o.x + o.w / 2, floor - o.h); ctx.lineTo(o.x + o.w, floor); }
    else { ctx.moveTo(o.x, ceiling); ctx.lineTo(o.x + o.w / 2, ceiling + o.h); ctx.lineTo(o.x + o.w, ceiling); }
    ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
  }
  if (player) {
    if (gameMode === 'ship') drawShip();
    else {
      ctx.save(); ctx.translate(player.x + 17, player.y + 17); ctx.rotate(player.rotation);
      ctx.shadowColor = '#50eaff'; ctx.shadowBlur = 20; ctx.fillStyle = '#50eaff'; ctx.fillRect(-17, -17, 34, 34);
      ctx.shadowBlur = 0; ctx.strokeStyle = '#eaffff'; ctx.lineWidth = 3; ctx.strokeRect(-12, -12, 24, 24);
      ctx.fillStyle = '#102039'; ctx.fillRect(-8, -5, 5, 5); ctx.fillRect(4, -5, 5, 5); ctx.restore();
    }
  }
  for (const p of particles) { ctx.globalAlpha = Math.max(0, p.life / 25); ctx.fillStyle = '#71efff'; ctx.fillRect(p.x, p.y, 4, 4); ctx.globalAlpha = 1; }
}
function update(dt) {
  const step = Math.min(dt / 16.67, 2.2);
  score += step * .12; speed = Math.min(5 + score / 100, 10);
  speedEl.textContent = (speed / 5).toFixed(1) + '×'; scoreEl.textContent = Math.floor(score);
  if (gameMode === 'ship') {
    // Ship-style flight: gravity pulls down; holding thrust continuously accelerates upward.
    player.vy += (thrustHeld ? -.72 : .42) * step;
    player.vy = Math.max(-7.2, Math.min(7.2, player.vy));
    player.y += player.vy * step;
    player.rotation = Math.max(-.58, Math.min(.58, player.vy * .075));
    if (player.y < ceiling + 20 || player.y + player.size > floor - 20) { end(); return; }
    spawnIn -= step;
    if (spawnIn <= 0) {
      const side = Math.random() > .5 ? 'floor' : 'ceiling';
      obstacles.push({ x: W + 20, w: 42, h: 48 + Math.random() * 28, side });
      spawnIn = 80 + Math.random() * 40 - (speed - 5) * 3;
    }
    for (const o of obstacles) {
      o.x -= speed * step;
      const hitX = player.x + 25 > o.x + 5 && player.x + 9 < o.x + o.w - 5;
      const hitY = o.side === 'floor' ? player.y + 27 > floor - o.h + 5 : player.y + 7 < ceiling + o.h - 5;
      if (hitX && hitY) { end(); return; }
    }
  } else {
    player.vy += .68 * step; player.y += player.vy * step;
    if (player.y >= floor - player.size) { player.y = floor - player.size; player.vy = 0; player.grounded = true; player.rotation = Math.round(player.rotation / (Math.PI / 2)) * (Math.PI / 2); }
    else player.rotation += .09 * step;
    spawnIn -= step;
    if (spawnIn <= 0) { obstacles.push({ x: W + 20, w: 30, h: Math.random() > .72 ? 58 : 38, side: 'floor' }); spawnIn = 75 + Math.random() * 55 - (speed - 5) * 5; }
    for (const o of obstacles) {
      o.x -= speed * step;
      if (player.x + 29 > o.x + 5 && player.x + 5 < o.x + o.w - 5 && player.y + 29 > floor - o.h + 8) { end(); return; }
    }
  }
  obstacles = obstacles.filter(o => o.x + o.w > 0);
  for (const p of particles) { p.x += p.vx * step; p.y += p.vy * step; p.life -= step; }
  particles = particles.filter(p => p.life > 0);
}
function loop(now) {
  const dt = now - last; last = now;
  if (mode === 'playing') update(dt);
  draw(); if (mode === 'playing') raf = requestAnimationFrame(loop);
}
window.addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'KeyW', 'KeyR'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyR') { begin(); return; }
  if (e.repeat) return;
  if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) press();
});
window.addEventListener('keyup', e => { if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) release(); });
canvas.addEventListener('pointerdown', e => { e.preventDefault(); press(); });
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);
startBtn.addEventListener('click', begin);
cubeBtn.addEventListener('click', () => selectMode('cube'));
shipBtn.addEventListener('click', () => selectMode('ship'));
selectMode('cube');
