// RAWA PAGI — The Peat-Swamp Fisher.
// One day on blackwater: cast from a dugout canoe among mangrove roots,
// read the shadows under the surface, hook on the bite, then fight the fish
// on a tension line that snaps if you are greedy and goes slack if you are
// timid. Everything you land goes in the basket, the journal and the log;
// at the warung (dockside shop) the day is weighed, sold and spent on bait
// and better gear. Original game, art, names and sounds; no assets, no network.

import { SPECIES, BAITS, GEAR, SPOTS, QUESTS, speciesById, fmtCoins } from './fish.js';
import { audioInit, audioToggleMute, audioMuted, audioAmbience, sfx } from './audio.js';

const W = 1280, H = 720;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas(){
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = (W * s) + 'px';
  canvas.style.height = (H * s) + 'px';
}
window.addEventListener('resize', fitCanvas); fitCanvas();

// ---------- seeded random (screenshot staging is reproducible) ----------
const params = new URLSearchParams(location.search);
let seed = parseInt(params.get('seed') || '20261213', 10) || 20261213;
function rnd(){ seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function rr(a, b){ return a + rnd() * (b - a); }
function pick(arr){ return arr[Math.floor(rnd() * arr.length)]; }
function clamp(v, a, b){ return v < a ? a : v > b ? b : v; }
function lerp(a, b, t){ return a + (b - a) * t; }

// ---------- layout ----------
const WATER_Y = 392;          // surface line
const BED_Y = 692;            // swamp bed
const BOAT_X = 300;           // fisher sits here
const ROD_TIP = { x: 452, y: 300 };

// ---------- game state ----------
const G = {
  mode: 'title',              // title | aim | casting | waiting | bite | fight | landed | shop | journal | dayend
  prevMode: 'aim',
  t: 0,                       // seconds since load (animation clock)
  dayMin: 6 * 60,             // clock: 06:00 -> 18:00
  day: 1,
  spot: 0,
  coins: 60,
  earned: 0,
  baitId: 'cacing',
  baitCount: { cacing: 12, jangkrik: 0, udanghidup: 0, katak: 0 },
  gear: { line: 0, rod: 0, net: 0, box: 0 },
  basket: [],                 // landed fish not yet sold
  journal: {},                // speciesId -> {count, bestKg}
  log: [],                    // newest first, strings
  questsDone: {},
  totalCaught: 0,
  combo: 0,
  bestKg: 0,
  aim: { x: 820, y: WATER_Y },
  cast: null,                 // {x,y,vx,vy,tx}
  bobber: null,               // {x, depth, state}
  hooked: null,               // fighting fish object
  tension: 0, slack: 0, fishDist: 0, fishStamina: 0,
  reeling: false,
  message: '', messageT: 0,
  banner: null,               // {title, sub, t}
  raining: false, rainT: 40,
  shake: 0,
  paused: false, help: false,
  shot: params.get('shot') || '',
};

let shadows = [];             // fish shadows swimming under the surface
let ripples = [], splashes = [], bubbles = [], dragonflies = [], reeds = [], roots = [], lilies = [];

function logLine(s){ G.log.unshift(s); if (G.log.length > 40) G.log.pop(); }
function say(s, secs=3.2){ G.message = s; G.messageT = secs; }
function banner(title, sub){ G.banner = { title, sub, t: 0 }; }

// ---------- scenery generation (per spot) ----------
function buildScenery(){
  reeds = []; roots = []; lilies = []; dragonflies = [];
  for (let i = 0; i < 90; i++)
    reeds.push({ x: rr(-20, W + 20), h: rr(40, 150), lean: rr(-14, 14), ph: rr(0, 6.28), back: rnd() < 0.88 });
  for (let i = 0; i < 9; i++)
    roots.push({ x: 560 + i * 82 + rr(-24, 24), w: rr(26, 54), ph: rr(0, 6.28) });
  for (let i = 0; i < 26; i++)
    lilies.push({ x: rr(430, W - 30), y: WATER_Y + rr(6, 120), r: rr(12, 34), ph: rr(0, 6.28), flower: rnd() < 0.22 });
  for (let i = 0; i < 7; i++)
    dragonflies.push({ x: rr(200, W - 100), y: rr(180, WATER_Y - 40), ph: rr(0, 6.28), hue: pick(['#3fa7a0','#c65b39','#7a9a3c','#b03a6e']) });
}

// ---------- fish shadows ----------
function spawnShadow(forceSpecies){
  const bait = BAITS.find(b => b.id === G.baitId);
  let sp = forceSpecies;
  if (!sp){
    let total = 0; const weights = SPECIES.map(s => {
      let w = s.rare;
      if (G.spot === 1 && (s.id === 'toman' || s.id === 'gabus')) w *= 1.9;
      if (G.spot === 2 && (s.id === 'sepat' || s.id === 'betok' || s.id === 'wader')) w *= 2.0;
      if (G.raining && (s.id === 'lele' || s.id === 'baung')) w *= 1.8;
      w *= 1 + bait.big * (s.fight > 1 ? 1.4 : -0.25);
      total += w; return w;
    });
    let r = rnd() * total;
    for (let i = 0; i < SPECIES.length; i++){ r -= weights[i]; if (r <= 0){ sp = SPECIES[i]; break; } }
    sp = sp || SPECIES[0];
  }
  const depth = rr(sp.depth[0], sp.depth[1]);
  const size = lerp(0.55, 1.5, clamp((sp.kg[1]) / 4, 0, 1)) * rr(0.8, 1.25);
  return {
    sp, x: rr(520, W - 60), depth, dir: rnd() < 0.5 ? -1 : 1,
    speed: rr(14, 42) * (sp.fight > 1.2 ? 0.7 : 1), ph: rr(0, 6.28),
    size, kg: rr(sp.kg[0], sp.kg[1]) * (0.75 + size * 0.3),
    interest: 0, state: 'swim', waitT: 0,
  };
}
function ensureShadows(){
  while (shadows.length < 11) shadows.push(spawnShadow());
}

// ---------- sky / light by clock ----------
function dayPhase(){ return clamp((G.dayMin - 360) / 720, 0, 1); } // 06:00..18:00
function skyColors(){
  const p = dayPhase();
  const stops = [
    [0.00, '#2b3a5e', '#e8906a', '#f7c873'],
    [0.18, '#5e8fb8', '#bcd9e8', '#f2e3b8'],
    [0.50, '#6fb3d9', '#cfe9ef', '#fdf3cf'],
    [0.82, '#7a7fb0', '#e8b07a', '#f9d976'],
    [1.00, '#33294f', '#c65b39', '#e8906a'],
  ];
  for (let i = 0; i < stops.length - 1; i++){
    const [p0, ...a] = stops[i], [p1, ...b] = stops[i + 1];
    if (p >= p0 && p <= p1){
      const t = (p - p0) / (p1 - p0);
      return a.map((c, j) => mixColor(c, b[j], t));
    }
  }
  return stops[stops.length - 1].slice(1);
}
function mixColor(a, b, t){
  const pa = [1,3,5].map(i => parseInt(a.slice(i, i+2), 16));
  const pb = [1,3,5].map(i => parseInt(b.slice(i, i+2), 16));
  return 'rgb(' + pa.map((v, i) => Math.round(lerp(v, pb[i], t))).join(',') + ')';
}

function drawSky(){
  const [top, mid, glow] = skyColors();
  const g = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  g.addColorStop(0, top); g.addColorStop(0.62, mid); g.addColorStop(1, glow);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, WATER_Y);
  // sun travelling its arc
  const p = dayPhase(), sx = lerp(150, W - 150, p), sy = WATER_Y - 40 - Math.sin(p * Math.PI) * 250;
  const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, 150);
  sg.addColorStop(0, 'rgba(255,244,200,0.95)'); sg.addColorStop(0.18, 'rgba(255,220,140,0.55)');
  sg.addColorStop(1, 'rgba(255,220,140,0)');
  ctx.fillStyle = sg; ctx.fillRect(sx - 160, sy - 160, 320, 320);
  ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(sx, sy, 26, 0, 6.29); ctx.fill();
  // distant treeline: layered mangrove silhouettes
  for (const [base, amp, col, f] of [[WATER_Y-6, 66, 'rgba(38,74,58,0.55)', 0.011],
                                     [WATER_Y-2, 44, 'rgba(26,56,42,0.8)', 0.017]]){
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, WATER_Y);
    for (let x = 0; x <= W; x += 16){
      const y = base - amp * (0.55 + 0.45 * Math.sin(x * f + f * 900)) - 18 * Math.sin(x * f * 3.1);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, WATER_Y); ctx.closePath(); ctx.fill();
  }
  // stilt hut on the far bank
  drawHut(1058, WATER_Y - 118);
  drawHut(120, WATER_Y - 96, 0.72);
  // birds
  ctx.strokeStyle = 'rgba(30,40,40,0.7)'; ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++){
    const bx = ((G.t * 22 + i * 260) % (W + 200)) - 100, by = 92 + i * 26 + Math.sin(G.t * 2 + i) * 6;
    const flap = Math.sin(G.t * 7 + i * 1.7) * 6;
    ctx.beginPath(); ctx.moveTo(bx - 11, by + flap); ctx.quadraticCurveTo(bx, by - 4, bx + 1, by);
    ctx.quadraticCurveTo(bx + 3, by - 4, bx + 13, by + flap); ctx.stroke();
  }
  if (G.raining){
    ctx.fillStyle = 'rgba(40,60,80,0.28)'; ctx.fillRect(0, 0, W, WATER_Y);
    ctx.strokeStyle = 'rgba(210,230,240,0.5)'; ctx.lineWidth = 1.4; ctx.beginPath();
    for (let i = 0; i < 130; i++){
      const x = ((i * 97 + G.t * 420) % (W + 60)) - 30, y = (i * 61 + G.t * 640) % WATER_Y;
      ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 15);
    }
    ctx.stroke();
  }
}
function drawHut(x, y, s=1){
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#4a3626';
  for (const dx of [-34, 30]) ctx.fillRect(dx, 44, 7, 78);
  ctx.fillStyle = '#7a5a38'; ctx.fillRect(-52, 0, 110, 48);
  ctx.fillStyle = '#8f6c42';
  for (let i = 0; i < 5; i++) ctx.fillRect(-52, i * 10, 110, 3);
  ctx.fillStyle = '#3a2a1c'; ctx.fillRect(-14, 14, 26, 34);
  ctx.fillStyle = '#f7c873'; ctx.fillRect(24, 12, 18, 16);
  ctx.fillStyle = '#5c452a';
  ctx.beginPath(); ctx.moveTo(-68, 4); ctx.lineTo(3, -38); ctx.lineTo(74, 4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(58,42,28,0.8)'; ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++){ ctx.beginPath(); ctx.moveTo(-60 + i * 20, 2); ctx.lineTo(3, -36); ctx.stroke(); }
  ctx.restore();
}

function drawWater(){
  const g = ctx.createLinearGradient(0, WATER_Y, 0, H);
  g.addColorStop(0, '#2e6e63'); g.addColorStop(0.25, '#1f544e');
  g.addColorStop(0.7, '#143b3a'); g.addColorStop(1, '#0c2a2c');
  ctx.fillStyle = g; ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // sun glitter path
  const p = dayPhase(), sx = lerp(150, W - 150, p);
  for (let i = 0; i < 46; i++){
    const y = WATER_Y + 8 + i * 6.4, wob = Math.sin(G.t * 2.2 + i * 1.3) * (10 + i);
    const w = 26 + i * 3.2 * (0.6 + 0.4 * Math.sin(G.t * 3 + i));
    ctx.fillStyle = `rgba(255,226,150,${0.20 - i * 0.0035})`;
    ctx.fillRect(sx + wob - w / 2, y, w, 2.6);
  }
  // drifting current streaks
  ctx.strokeStyle = 'rgba(190,230,215,0.13)'; ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++){
    const y = WATER_Y + 18 + (i * 37) % 280;
    const x = ((i * 173 + G.t * (14 + i % 5 * 6)) % (W + 160)) - 80;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 34, y - 3, x + 72, y); ctx.stroke();
  }
  // swamp bed
  ctx.fillStyle = '#0a201e'; ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 32) ctx.lineTo(x, BED_Y + Math.sin(x * 0.02) * 7);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  // submerged roots (snags)
  for (const r of roots){
    ctx.strokeStyle = 'rgba(24,42,34,0.55)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let k = -1; k <= 1; k++){
      ctx.beginPath(); ctx.moveTo(r.x + k * 13, WATER_Y + 2);
      ctx.quadraticCurveTo(r.x + k * 16, WATER_Y + 90, r.x + k * 26, BED_Y - 12 + Math.abs(k) * 16);
      ctx.stroke();
    }
  }
  // lily pads
  for (const l of lilies){
    const bob = Math.sin(G.t * 1.6 + l.ph) * 2;
    ctx.fillStyle = 'rgba(46,110,70,0.9)';
    ctx.beginPath(); ctx.ellipse(l.x, l.y + bob, l.r, l.r * 0.34, 0, 0.5, 5.9); ctx.fill();
    ctx.fillStyle = 'rgba(90,160,100,0.8)';
    ctx.beginPath(); ctx.ellipse(l.x - l.r * 0.25, l.y + bob - 2, l.r * 0.55, l.r * 0.18, 0, 0, 6.29); ctx.fill();
    if (l.flower){
      ctx.fillStyle = '#f2a7c3';
      for (let k = 0; k < 5; k++){
        const a = k / 5 * 6.28;
        ctx.beginPath(); ctx.ellipse(l.x + Math.cos(a) * 6, l.y + bob - 5 + Math.sin(a) * 3, 6, 3.4, a, 0, 6.29); ctx.fill();
      }
      ctx.fillStyle = '#f7d154'; ctx.beginPath(); ctx.arc(l.x, l.y + bob - 5, 3.4, 0, 6.29); ctx.fill();
    }
  }
  // surface line + ripples
  ctx.fillStyle = 'rgba(230,250,240,0.35)'; ctx.fillRect(0, WATER_Y - 1, W, 2);
  for (const r of ripples){
    ctx.strokeStyle = `rgba(220,245,235,${r.a})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(r.x, WATER_Y + 3, r.r, r.r * 0.24, 0, 0, 6.29); ctx.stroke();
  }
  if (G.raining) for (let i = 0; i < 8; i++)
    if (rnd() < 0.3) ripples.push({ x: rr(0, W), r: 3, a: 0.35, grow: 26 });
}

// ---------- drawing a fish (species shapes) ----------
function drawFish(sp, x, y, len, dir, opts={}){
  const alpha = opts.alpha ?? 1, wiggle = opts.wiggle ?? Math.sin(G.t * 6 + (opts.ph || 0));
  const hgt = len * (sp.shape === 'disc' ? 0.52 : sp.shape === 'knife' ? 0.30 :
                     sp.shape === 'prawn' ? 0.26 : sp.shape === 'slim' ? 0.24 : 0.34);
  ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1); ctx.globalAlpha = alpha;
  ctx.rotate((opts.tilt || 0) + wiggle * 0.04);
  const body = opts.shadow ? 'rgba(10,34,32,0.85)' : sp.body;
  const belly = opts.shadow ? 'rgba(10,34,32,0.85)' : sp.belly;
  const fin = opts.shadow ? 'rgba(10,34,32,0.8)' : sp.fin;
  // tail, wagging
  const wag = wiggle * len * 0.10;
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.42, 0);
  ctx.quadraticCurveTo(-len * 0.62, -hgt * 0.75 + wag, -len * 0.70, -hgt * 0.95 + wag);
  ctx.quadraticCurveTo(-len * 0.58, wag * 0.6, -len * 0.70, hgt * 0.95 + wag);
  ctx.quadraticCurveTo(-len * 0.62, hgt * 0.75 + wag, -len * 0.42, 0);
  ctx.fill();
  // dorsal fin
  ctx.beginPath();
  ctx.moveTo(-len * 0.30, -hgt * 0.42);
  ctx.quadraticCurveTo(0, -hgt * (sp.shape === 'disc' ? 0.95 : 0.85), len * 0.26, -hgt * 0.40);
  ctx.quadraticCurveTo(0, -hgt * 0.52, -len * 0.30, -hgt * 0.42);
  ctx.fill();
  // body
  const bg = ctx.createLinearGradient(0, -hgt / 2, 0, hgt / 2);
  bg.addColorStop(0, body); bg.addColorStop(0.62, body); bg.addColorStop(1, belly);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(-len * 0.46, 0);
  ctx.quadraticCurveTo(-len * 0.10, -hgt * 0.62, len * 0.30, -hgt * 0.34);
  ctx.quadraticCurveTo(len * 0.52, -hgt * 0.10, len * 0.50, 0);
  ctx.quadraticCurveTo(len * 0.52, hgt * 0.14, len * 0.28, hgt * 0.38);
  ctx.quadraticCurveTo(-len * 0.12, hgt * 0.62, -len * 0.46, 0);
  ctx.fill();
  if (!opts.shadow){
    // flank stripes / spots by family
    ctx.save(); ctx.clip();
    ctx.fillStyle = sp.stripe; ctx.globalAlpha = alpha * 0.5;
    if (sp.shape === 'snakehead' || sp.shape === 'arowana'){
      for (let i = 0; i < 6; i++){
        ctx.beginPath();
        ctx.ellipse(-len * 0.34 + i * len * 0.14, (i % 2 ? -1 : 1) * hgt * 0.10,
                    len * 0.055, hgt * 0.30, 0.4, 0, 6.29); ctx.fill();
      }
    } else if (sp.shape === 'knife'){
      for (let i = 0; i < 7; i++){
        ctx.beginPath(); ctx.arc(-len * 0.36 + i * len * 0.11, hgt * 0.22, hgt * 0.11, 0, 6.29); ctx.fill();
      }
    } else if (sp.shape === 'disc'){
      for (let i = 0; i < 4; i++) ctx.fillRect(-len * 0.30 + i * len * 0.19, -hgt / 2, len * 0.05, hgt);
    } else {
      ctx.fillRect(-len * 0.46, -hgt * 0.06, len * 0.96, hgt * 0.13);
    }
    // scale sheen
    ctx.globalAlpha = alpha * 0.20; ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(len * 0.05, -hgt * 0.22, len * 0.34, hgt * 0.16, -0.12, 0, 6.29); ctx.fill();
    ctx.restore(); ctx.globalAlpha = alpha;
    // pectoral fin
    ctx.fillStyle = fin;
    ctx.beginPath();
    ctx.moveTo(len * 0.16, hgt * 0.10);
    ctx.quadraticCurveTo(len * 0.02, hgt * 0.55 + wag * 0.4, -len * 0.10, hgt * 0.42);
    ctx.quadraticCurveTo(len * 0.04, hgt * 0.16, len * 0.16, hgt * 0.10);
    ctx.fill();
    // gill + eye + mouth
    ctx.strokeStyle = 'rgba(20,30,25,0.45)'; ctx.lineWidth = Math.max(1.4, len * 0.016);
    ctx.beginPath(); ctx.arc(len * 0.26, 0, hgt * 0.34, -1.1, 1.1); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(len * 0.38, -hgt * 0.14, hgt * 0.085, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#14201c'; ctx.beginPath(); ctx.arc(len * 0.40, -hgt * 0.14, hgt * 0.05, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(20,30,25,0.6)';
    ctx.beginPath(); ctx.moveTo(len * 0.50, hgt * 0.06); ctx.quadraticCurveTo(len * 0.42, hgt * 0.14, len * 0.34, hgt * 0.12); ctx.stroke();
    if (sp.shape === 'catfish'){
      ctx.strokeStyle = 'rgba(30,30,30,0.75)'; ctx.lineWidth = Math.max(1.2, len * 0.014);
      for (const s of [-1, 1]){
        ctx.beginPath(); ctx.moveTo(len * 0.47, hgt * 0.08);
        ctx.quadraticCurveTo(len * 0.62, hgt * (0.08 + 0.22 * s) + wag * 0.3, len * 0.72, hgt * (0.16 + 0.34 * s) + wag * 0.5);
        ctx.stroke();
      }
    }
    if (sp.shape === 'prawn'){
      ctx.strokeStyle = sp.stripe; ctx.lineWidth = Math.max(1.6, len * 0.02);
      for (const s of [-1, 1]){
        ctx.beginPath(); ctx.moveTo(len * 0.44, -hgt * 0.1);
        ctx.quadraticCurveTo(len * 0.75, -hgt * (0.5 + 0.3 * s), len * 0.95, -hgt * (0.2 + 0.5 * s));
        ctx.stroke();
        ctx.beginPath(); ctx.moveTo(len * 0.30, hgt * 0.2);
        ctx.quadraticCurveTo(len * 0.55, hgt * 0.6, len * 0.72, hgt * (0.4 + 0.25 * s));
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function depthY(depth){ return WATER_Y + 26 + depth * (BED_Y - WATER_Y - 60); }

function drawShadows(){
  for (const f of shadows){
    const y = depthY(f.depth) + Math.sin(G.t * 1.8 + f.ph) * 5;
    const near = G.bobber && Math.abs(f.x - G.bobber.x) < 190;
    drawFish(f.sp, f.x, y, 74 * f.size, f.dir,
             { shadow: !near, alpha: near ? 0.92 : 0.62, ph: f.ph });
    if (f.state === 'nibble' || f.state === 'bite'){
      ctx.fillStyle = f.state === 'bite' ? '#ffd94d' : '#ffffff';
      ctx.font = 'bold 30px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText(f.state === 'bite' ? '!' : '·', f.x, y - 44 * f.size);
    }
  }
}

// ---------- canoe + fisher ----------
function drawBoatAndFisher(){
  const bob = Math.sin(G.t * 1.5) * 3, lean = G.mode === 'fight' ? -0.06 - G.tension * 0.05 : 0;
  ctx.save(); ctx.translate(0, bob);
  // reflection
  ctx.fillStyle = 'rgba(12,40,38,0.35)';
  ctx.beginPath(); ctx.ellipse(BOAT_X + 10, WATER_Y + 26, 190, 15, 0, 0, 6.29); ctx.fill();
  // dugout canoe
  const hull = ctx.createLinearGradient(0, WATER_Y - 46, 0, WATER_Y + 22);
  hull.addColorStop(0, '#8a5f36'); hull.addColorStop(0.6, '#6b4526'); hull.addColorStop(1, '#4a2f1a');
  ctx.fillStyle = hull;
  ctx.beginPath();
  ctx.moveTo(BOAT_X - 205, WATER_Y - 34);
  ctx.quadraticCurveTo(BOAT_X - 150, WATER_Y + 16, BOAT_X - 40, WATER_Y + 18);
  ctx.lineTo(BOAT_X + 150, WATER_Y + 18);
  ctx.quadraticCurveTo(BOAT_X + 215, WATER_Y + 8, BOAT_X + 238, WATER_Y - 44);
  ctx.quadraticCurveTo(BOAT_X + 120, WATER_Y - 22, BOAT_X, WATER_Y - 24);
  ctx.quadraticCurveTo(BOAT_X - 130, WATER_Y - 24, BOAT_X - 205, WATER_Y - 34);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,24,12,0.55)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++){
    ctx.beginPath();
    ctx.moveTo(BOAT_X - 185 + i * 14, WATER_Y - 12 + i * 10);
    ctx.quadraticCurveTo(BOAT_X, WATER_Y + 2 + i * 9, BOAT_X + 205 - i * 10, WATER_Y - 20 + i * 10);
    ctx.stroke();
  }
  ctx.fillStyle = '#a87c48'; ctx.fillRect(BOAT_X - 60, WATER_Y - 30, 130, 9); // thwart
  // basket with the day's catch, visibly filling
  drawBasket(BOAT_X - 128, WATER_Y - 62);
  // paddle resting
  ctx.save(); ctx.translate(BOAT_X - 178, WATER_Y - 40); ctx.rotate(0.7);
  ctx.fillStyle = '#7a5636'; ctx.fillRect(-4, -66, 8, 96);
  ctx.beginPath(); ctx.ellipse(0, 48, 13, 26, 0, 0, 6.29); ctx.fill(); ctx.restore();
  // fisher
  ctx.save(); ctx.translate(BOAT_X, WATER_Y - 28); ctx.rotate(lean);
  ctx.fillStyle = '#31556e'; // trousers, seated cross-legged
  ctx.beginPath(); ctx.ellipse(6, 2, 46, 17, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#b5452f'; // shirt
  ctx.beginPath();
  ctx.moveTo(-24, 2); ctx.quadraticCurveTo(-30, -58, -8, -76);
  ctx.lineTo(22, -76); ctx.quadraticCurveTo(36, -40, 30, 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8f3524'; ctx.fillRect(-24, -30, 56, 7);
  ctx.fillStyle = '#c98a5a'; // head
  ctx.beginPath(); ctx.arc(7, -92, 17, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#2c2118'; ctx.beginPath(); ctx.arc(2, -100, 15, 3.4, 6.1); ctx.fill();
  // conical hat (caping)
  ctx.fillStyle = '#d9b96a';
  ctx.beginPath(); ctx.moveTo(-34, -104); ctx.lineTo(8, -132); ctx.lineTo(52, -104);
  ctx.quadraticCurveTo(8, -94, -34, -104); ctx.fill();
  ctx.strokeStyle = 'rgba(140,110,50,0.8)'; ctx.lineWidth = 1.6;
  for (let i = -2; i <= 2; i++){ ctx.beginPath(); ctx.moveTo(8, -130); ctx.lineTo(8 + i * 19, -102); ctx.stroke(); }
  // arms to the rod
  const pull = G.mode === 'fight' ? G.tension * 14 : 0;
  ctx.strokeStyle = '#c98a5a'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(18, -64); ctx.quadraticCurveTo(52, -52, 78 - pull, -40); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, -58); ctx.quadraticCurveTo(38, -36, 58 - pull, -26); ctx.stroke();
  ctx.fillStyle = '#b5452f';
  ctx.beginPath(); ctx.arc(20, -63, 13, 0, 6.29); ctx.fill();
  ctx.restore();
  // rod, bending under load
  const bend = G.mode === 'fight' ? 26 + G.tension * 90 : G.mode === 'casting' ? -30 : 12;
  const grip = { x: BOAT_X + 74, y: WATER_Y - 66 };
  ROD_TIP.x = BOAT_X + 236; ROD_TIP.y = WATER_Y - 150 + bend * 0.55;
  ctx.strokeStyle = '#5c4023'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(grip.x - 26, grip.y + 14);
  ctx.quadraticCurveTo(grip.x + 96, grip.y - 74 + bend * 0.3, ROD_TIP.x, ROD_TIP.y); ctx.stroke();
  ctx.strokeStyle = '#7a5636'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(grip.x + 60, grip.y - 48 + bend * 0.18);
  ctx.quadraticCurveTo(grip.x + 130, grip.y - 84 + bend * 0.4, ROD_TIP.x, ROD_TIP.y); ctx.stroke();
  // reel
  ctx.fillStyle = '#33414a'; ctx.beginPath(); ctx.arc(grip.x + 8, grip.y + 12, 11, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#c9d4d8'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(grip.x + 8, grip.y + 12, 7, G.t * (G.reeling ? 14 : 0.6), G.t * (G.reeling ? 14 : 0.6) + 4); ctx.stroke();
  ctx.restore();
}
function drawBasket(x, y){
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = '#9a743f';
  ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(34, 0); ctx.lineTo(26, 34); ctx.lineTo(-26, 34); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,62,28,0.85)'; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++){ ctx.beginPath(); ctx.moveTo(-33 + i * 3, 8 + i * 8); ctx.lineTo(33 - i * 3, 8 + i * 8); ctx.stroke(); }
  for (let i = -2; i <= 2; i++){ ctx.beginPath(); ctx.moveTo(i * 13, 0); ctx.lineTo(i * 10, 34); ctx.stroke(); }
  // tails sticking out of the basket — the counted catch, made visible
  const shown = G.basket.slice(-4);
  shown.forEach((f, i) => {
    ctx.save(); ctx.translate(-18 + i * 12, -2); ctx.rotate(-0.7 + i * 0.35);
    ctx.fillStyle = f.sp.fin;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-9, -20); ctx.lineTo(3, -15); ctx.lineTo(11, -22); ctx.closePath(); ctx.fill();
    ctx.restore();
  });
  ctx.restore();
}

// ---------- HUD ----------
function panel(x, y, w, h, r=12){
  ctx.fillStyle = 'rgba(10,28,24,0.78)';
  ctx.strokeStyle = 'rgba(247,200,115,0.55)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}
function text(s, x, y, size=16, col='#f4ecd8', align='left', bold=false, font='Georgia, serif'){
  ctx.fillStyle = col; ctx.font = (bold ? 'bold ' : '') + size + 'px ' + font;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y);
}
function clockStr(){
  const h = Math.floor(G.dayMin / 60), m = Math.floor(G.dayMin % 60);
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}
function basketValue(){
  return G.basket.reduce((a, f) => a + f.kg * f.sp.price, 0) * (G.gear.box ? 1 : 0.92);
}
function drawHUD(){
  panel(16, 14, 430, 64);
  text('RAWA PAGI', 34, 36, 25, '#f7c873', 'left', true);
  text(SPOTS[G.spot].name + ' · Day ' + G.day, 34, 62, 14.5, '#cfe3d4');
  text('☀ ' + clockStr(), 428, 36, 21, '#fff3cf', 'right', true);
  // day progress bar
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.roundRect(300, 56, 128, 7, 3); ctx.fill();
  ctx.fillStyle = '#f7c873'; ctx.beginPath(); ctx.roundRect(300, 56, 128 * dayPhase(), 7, 3); ctx.fill();
  if (G.raining) text('🌧 rain — lele are feeding', 428, 62, 13, '#a8d4e8', 'right');

  panel(462, 14, 402, 64);
  const bait = BAITS.find(b => b.id === G.baitId);
  text('🐟 Caught ' + G.totalCaught, 480, 36, 19, '#ffffff', 'left', true);
  text('🧺 Basket ' + G.basket.length + ' · ≈' + fmtCoins(basketValue()) + ' coins', 480, 62, 14.5, '#cfe3d4');
  text('🪙 ' + fmtCoins(G.coins), 846, 36, 20, '#ffd94d', 'right', true);
  text(bait.name + ' ×' + G.baitCount[G.baitId] + '  [1-4]', 846, 62, 14, '#ffe9b8', 'right');

  panel(880, 14, 384, 64);
  const q = QUESTS.find(q => !G.questsDone[q.id]);
  text('📜 ' + (q ? q.text : 'Every quest done — fish for glory'), 898, 36, 14.5, '#f4ecd8');
  text('Best ' + G.bestKg.toFixed(2) + ' kg · Journal ' +
       Object.keys(G.journal).length + '/' + SPECIES.length +
       (G.combo > 1 ? ' · 🔥 combo ×' + G.combo : ''), 898, 62, 14.5, '#cfe3d4');

  // mini log, bottom-left: what the day was worth so far
  if (G.log.length){
    const lines = G.log.slice(0, 4);
    panel(16, H - 26 - lines.length * 21, 470, 16 + lines.length * 21);
    lines.forEach((s, i) => text(s, 32, H - 34 - (lines.length - 1 - i) * 21, 13.5,
                                 i === 0 ? '#ffe9b8' : 'rgba(220,235,220,0.75)'));
  }
  // controls hint, bottom-right
  panel(W - 486, H - 46, 470, 32);
  text('Mouse aim · hold SPACE / mouse to cast & reel · S shop · J journal · ←→ spot · M mute',
       W - 251, H - 30, 12.5, '#d8e8da', 'center');

  if (G.messageT > 0){
    ctx.globalAlpha = clamp(G.messageT, 0, 1);
    panel(W / 2 - 330, 92, 660, 40, 20);
    text(G.message, W / 2, 112, 17, '#fff3cf', 'center', true);
    ctx.globalAlpha = 1;
  }
  if (G.banner){
    const a = clamp(Math.min(G.banner.t * 3, 3.4 - G.banner.t), 0, 1);
    ctx.globalAlpha = a;
    panel(W / 2 - 320, 150, 640, 92, 16);
    text(G.banner.title, W / 2, 182, 30, '#ffd94d', 'center', true);
    text(G.banner.sub, W / 2, 218, 16.5, '#f4ecd8', 'center');
    ctx.globalAlpha = 1;
  }
}

// tension meter during the fight — the heart of the game
function drawTension(){
  if (G.mode !== 'fight' || !G.hooked) return;
  const x = W / 2 - 260, y = 236, w = 520, h = 28;
  panel(x - 14, y - 40, w + 28, 118);
  text('🎣 ' + G.hooked.sp.name + ' · ' + G.hooked.kg.toFixed(2) + ' kg — ' +
       Math.max(0, G.fishDist).toFixed(1) + ' m out', W / 2, y - 20, 17, '#fff3cf', 'center', true);
  const safeHi = 0.72 + G.gear.line * 0.05;
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 8); ctx.fill();
  ctx.fillStyle = 'rgba(90,200,120,0.75)';
  ctx.beginPath(); ctx.roundRect(x + w * 0.18, y, w * (safeHi - 0.18), h, 8); ctx.fill();
  ctx.fillStyle = 'rgba(230,70,50,0.85)';
  ctx.beginPath(); ctx.roundRect(x + w * safeHi, y, w * (1 - safeHi), h, 8); ctx.fill();
  const tx = x + clamp(G.tension, 0, 1) * w;
  ctx.fillStyle = '#fff'; ctx.fillRect(tx - 3, y - 6, 6, h + 12);
  ctx.fillStyle = '#14201c'; ctx.beginPath(); ctx.arc(tx, y + h / 2, 7, 0, 6.29); ctx.fill();
  text('slack — it will shake free', x + 4, y + h + 16, 12.5, '#a8d4e8');
  text('SNAP!', x + w - 4, y + h + 16, 12.5, '#ff9a8a', 'right', true);
  // fish stamina
  ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.beginPath(); ctx.roundRect(x, y + h + 26, w, 9, 4); ctx.fill();
  ctx.fillStyle = '#f2a7c3'; ctx.beginPath();
  ctx.roundRect(x, y + h + 26, w * clamp(G.fishStamina, 0, 1), 9, 4); ctx.fill();
}

// ---------- line, bobber, cast ----------
function drawLine(){
  ctx.strokeStyle = 'rgba(245,250,245,0.9)'; ctx.lineWidth = 1.8;
  if (G.mode === 'casting' && G.cast){
    ctx.beginPath(); ctx.moveTo(ROD_TIP.x, ROD_TIP.y);
    ctx.quadraticCurveTo((ROD_TIP.x + G.cast.x) / 2, Math.min(ROD_TIP.y, G.cast.y) - 60,
                         G.cast.x, G.cast.y); ctx.stroke();
    ctx.fillStyle = '#e8e0c8'; ctx.beginPath(); ctx.arc(G.cast.x, G.cast.y, 5, 0, 6.29); ctx.fill();
  } else if (G.bobber && (G.mode === 'waiting' || G.mode === 'bite')){
    const dip = G.mode === 'bite' ? 14 : Math.sin(G.t * 3) * 3;
    const bx = G.bobber.x, by = WATER_Y + dip;
    ctx.beginPath(); ctx.moveTo(ROD_TIP.x, ROD_TIP.y);
    ctx.quadraticCurveTo((ROD_TIP.x + bx) / 2, WATER_Y - 70, bx, by); ctx.stroke();
    // sinking bait line + bait
    ctx.strokeStyle = 'rgba(245,250,245,0.55)';
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.sin(G.t * 2) * 6, depthY(G.bobber.depth)); ctx.stroke();
    ctx.fillStyle = '#d9b96a';
    ctx.beginPath(); ctx.arc(bx + Math.sin(G.t * 2) * 6, depthY(G.bobber.depth), 4.5, 0, 6.29); ctx.fill();
    // bobber: red-white pelampung
    ctx.fillStyle = '#e23b2e'; ctx.beginPath(); ctx.arc(bx, by - 4, 9, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(bx, by - 4, 9, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#e23b2e'; ctx.fillRect(bx - 1.6, by - 24, 3.2, 12);
    if (G.mode === 'bite'){
      text('TARIK!  SPACE!', bx, by - 52, 24, '#ffd94d', 'center', true);
    }
  } else if (G.mode === 'fight' && G.hooked){
    const f = G.hooked;
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = G.tension > 0.85 ? 'rgba(255,120,100,0.95)' : 'rgba(245,250,245,0.92)';
    ctx.beginPath(); ctx.moveTo(ROD_TIP.x, ROD_TIP.y);
    const sag = (1 - G.tension) * 70;
    ctx.quadraticCurveTo((ROD_TIP.x + f.x) / 2, (ROD_TIP.y + f.y) / 2 + sag, f.x + f.dir * 30, f.y - 6);
    ctx.stroke();
  } else if (G.mode === 'aim'){
    // aim marker + dotted cast arc preview
    const ax = clamp(G.aim.x, 520, W - 40);
    ctx.strokeStyle = 'rgba(255,217,77,0.9)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(ax, WATER_Y + 4, 26 + Math.sin(G.t * 4) * 4, 8, 0, 0, 6.29); ctx.stroke();
    ctx.setLineDash([5, 8]); ctx.strokeStyle = 'rgba(255,243,207,0.65)';
    ctx.beginPath(); ctx.moveTo(ROD_TIP.x, ROD_TIP.y);
    ctx.quadraticCurveTo((ROD_TIP.x + ax) / 2, ROD_TIP.y - 130 - (ax - ROD_TIP.x) * 0.12, ax, WATER_Y);
    ctx.stroke(); ctx.setLineDash([]);
    text('hold SPACE to cast here', ax, WATER_Y - 34, 14, '#fff3cf', 'center', true);
  }
}

function drawParticles(){
  for (const s of splashes){
    ctx.fillStyle = `rgba(230,248,240,${s.a})`;
    ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.29); ctx.fill();
  }
  for (const b of bubbles){
    ctx.strokeStyle = `rgba(210,240,230,${b.a})`; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.29); ctx.stroke();
  }
  // foreground reeds framing the shot
  for (const r of reeds){
    if (r.back) continue;
    const sway = Math.sin(G.t * 1.3 + r.ph) * 7 + r.lean;
    ctx.strokeStyle = 'rgba(22,52,38,0.92)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(r.x, H);
    ctx.quadraticCurveTo(r.x + sway * 0.4, H - r.h * 0.6, r.x + sway, H - r.h); ctx.stroke();
    ctx.fillStyle = 'rgba(122,90,52,0.95)';
    ctx.beginPath(); ctx.ellipse(r.x + sway, H - r.h - 8, 4.5, 13, sway * 0.02, 0, 6.29); ctx.fill();
  }
  for (const d of dragonflies){
    const x = d.x + Math.sin(G.t * 0.7 + d.ph) * 60, y = d.y + Math.cos(G.t * 1.9 + d.ph) * 16;
    ctx.fillStyle = d.hue; ctx.beginPath(); ctx.ellipse(x, y, 6, 1.8, 0.3, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    const flap = Math.sin(G.t * 40 + d.ph) * 6;
    ctx.beginPath(); ctx.ellipse(x - 2, y - 4 - flap * 0.3, 7, 2, -0.5, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 4, y - 4 + flap * 0.3, 7, 2, 0.5, 0, 6.29); ctx.fill();
  }
}

// ---------- panels: title / landed card / warung shop / journal / day end ----------
function dim(a=0.45){ ctx.fillStyle = `rgba(6,18,16,${a})`; ctx.fillRect(0, 0, W, H); }

function drawTitle(){
  dim(0.30);
  panel(W / 2 - 430, 96, 860, 470, 20);
  text('RAWA PAGI', W / 2, 168, 74, '#f7c873', 'center', true);
  text('— The Peat-Swamp Fisher —', W / 2, 222, 24, '#ffe9b8', 'center');
  text('Dawn on blackwater. Read the shadows under the lilies, cast where they circle,', W / 2, 272, 17.5, '#f4ecd8', 'center');
  text('strike when the pelampung dives, then fight on a line that snaps for the greedy', W / 2, 300, 17.5, '#f4ecd8', 'center');
  text('and goes slack for the timid. Twelve swamp species — sepat to golden arwana —', W / 2, 328, 17.5, '#f4ecd8', 'center');
  text('a journal to fill, quests to finish, and the warung to weigh the day at dusk.', W / 2, 356, 17.5, '#f4ecd8', 'center');
  // species parade
  SPECIES.slice(0, 6).forEach((sp, i) =>
    drawFish(sp, W / 2 - 330 + i * 132, 424 + (i % 2) * 16, 104, 1, { ph: i * 1.3 }));
  text('🖱 Mouse aim  ·  hold SPACE / mouse: cast & reel  ·  release to ease tension', W / 2, 484, 16, '#cfe3d4', 'center');
  text('1–4 bait  ·  ← → fishing spot  ·  S warung shop  ·  J journal  ·  H help  ·  M mute', W / 2, 512, 16, '#cfe3d4', 'center');
  const pulse = 0.75 + Math.sin(G.t * 4) * 0.25;
  ctx.globalAlpha = pulse;
  text('▶  Press SPACE or click to push off at dawn', W / 2, 548, 21, '#ffd94d', 'center', true);
  ctx.globalAlpha = 1;
}

function drawLanded(){
  const f = G.lastCatch; if (!f) return;
  dim(0.38);
  panel(W / 2 - 340, 128, 680, 430, 20);
  text(f.isNew ? '✨ NEW JOURNAL PAGE ✨' : '🎣 LANDED!', W / 2, 176, 30, '#ffd94d', 'center', true);
  // the fish, big and proud, over a ripple ring
  ctx.strokeStyle = 'rgba(190,230,215,0.6)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(W / 2, 322, 240, 34, 0, 0, 6.29); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(W / 2, 322, 170, 23, 0, 0, 6.29); ctx.stroke();
  drawFish(f.sp, W / 2, 300, 430, 1, { ph: G.t * 2, wiggle: Math.sin(G.t * 9) * 0.7 });
  text(f.sp.name, W / 2, 392, 36, '#ffffff', 'center', true);
  text(f.sp.tag + ' · ' + f.kg.toFixed(2) + ' kg · ' + f.cm + ' cm', W / 2, 428, 18, '#cfe3d4', 'center');
  text('Warung price ≈ ' + fmtCoins(f.kg * f.sp.price) + ' coins' +
       (f.kg >= G.bestKg - 0.001 && f.kg > 0.5 ? '  ·  🏆 your heaviest yet' : ''),
       W / 2, 460, 18, '#ffe9b8', 'center');
  text('Basket: ' + G.basket.length + ' fish · ≈' + fmtCoins(basketValue()) +
       ' coins · Caught today: ' + G.totalCaught, W / 2, 492, 16.5, '#f4ecd8', 'center');
  text('SPACE / click — cast again      S — sell at the warung', W / 2, 528, 15.5, '#a8d4e8', 'center');
}

const shopRows = [];
function drawShop(){
  dim(0.55);
  panel(150, 66, 980, 588, 20);
  text('🏪 WARUNG BU SARI — dockside shop', W / 2, 112, 32, '#f7c873', 'center', true);
  text('“Tangkapan hari ini, Nak? Let me weigh the basket.”', W / 2, 146, 16.5, '#ffe9b8', 'center');
  // basket ledger
  panel(186, 172, 430, 300, 14);
  text('🧺 Basket ledger', 210, 198, 19, '#ffffff', 'left', true);
  if (!G.basket.length) text('Empty — the swamp is still out there.', 210, 234, 15, '#cfe3d4');
  const bySpecies = {};
  for (const f of G.basket){
    bySpecies[f.sp.id] = bySpecies[f.sp.id] || { n: 0, kg: 0, val: 0 };
    bySpecies[f.sp.id].n++; bySpecies[f.sp.id].kg += f.kg; bySpecies[f.sp.id].val += f.kg * f.sp.price;
  }
  Object.entries(bySpecies).slice(0, 8).forEach(([id, v], i) => {
    const sp = speciesById(id);
    drawFish(sp, 260, 238 + i * 30, 56, 1, { ph: i });
    text(sp.name + ' ×' + v.n, 300, 238 + i * 30, 14.5, '#f4ecd8');
    text(v.kg.toFixed(2) + ' kg · ' + fmtCoins(v.val), 592, 238 + i * 30, 14.5, '#ffe9b8', 'right');
  });
  text('Total ≈ ' + fmtCoins(basketValue()) + ' coins' + (G.gear.box ? '' : ' (no ice box: −8%)'),
       210, 448, 16, '#ffd94d', 'left', true);
  // sell button
  shopRows.length = 0;
  const sell = { x: 210, y: 486, w: 382, h: 52, act: 'sell' };
  shopRows.push(sell);
  ctx.fillStyle = G.basket.length ? '#2e7d4f' : 'rgba(90,110,100,0.6)';
  ctx.beginPath(); ctx.roundRect(sell.x, sell.y, sell.w, sell.h, 12); ctx.fill();
  text('💰 SELL THE BASKET  [Enter]', sell.x + sell.w / 2, sell.y + 26, 19, '#ffffff', 'center', true);
  text('🪙 Your coins: ' + fmtCoins(G.coins) + '   ·   Earned all days: ' + fmtCoins(G.earned),
       210, 572, 16, '#ffe9b8', 'left', true);
  text('Day ' + G.day + ' · ' + clockStr() + ' · caught ' + G.totalCaught + ' · best ' + G.bestKg.toFixed(2) + ' kg',
       210, 602, 14.5, '#cfe3d4');
  // bait + gear shelves
  panel(648, 172, 446, 382, 14);
  text('🎒 Bait shelf (click to buy 5)', 672, 198, 18, '#ffffff', 'left', true);
  BAITS.forEach((b, i) => {
    const y = 232 + i * 46;
    const row = { x: 664, y: y - 20, w: 414, h: 42, act: 'bait:' + b.id };
    shopRows.push(row);
    ctx.fillStyle = G.baitId === b.id ? 'rgba(247,200,115,0.20)' : 'rgba(255,255,255,0.05)';
    ctx.beginPath(); ctx.roundRect(row.x, row.y, row.w, row.h, 9); ctx.fill();
    text((i + 1) + '. ' + b.name + ' ×' + G.baitCount[b.id], 680, y - 4, 15.5, '#f4ecd8', 'left', true);
    text(b.note, 680, y + 14, 12.5, '#a9c4b2');
    text(fmtCoins(b.cost * 5) + ' 🪙', 1062, y, 15, '#ffd94d', 'right', true);
  });
  text('🛠 Gear (click to upgrade)', 672, 432, 18, '#ffffff', 'left', true);
  GEAR.forEach((g, i) => {
    const y = 464 + i * 0; // two columns below
    const col = i % 2, rowI = Math.floor(i / 2);
    const x = 664 + col * 212, yy = 452 + rowI * 52;
    const lvl = G.gear[g.id], cost = Math.round(g.base * (1 + lvl * 0.9));
    const row = { x, y: yy, w: 202, h: 46, act: 'gear:' + g.id };
    shopRows.push(row);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.beginPath(); ctx.roundRect(x, yy, 202, 46, 9); ctx.fill();
    text(g.name + ' ' + '★'.repeat(lvl) + '☆'.repeat(Math.max(0, 3 - lvl)), x + 10, yy + 15, 13.5, '#f4ecd8', 'left', true);
    text(lvl >= 3 ? 'MAX' : fmtCoins(cost) + ' 🪙', x + 192, yy + 15, 13, '#ffd94d', 'right', true);
    text(g.note, x + 10, yy + 34, 10.5, '#a9c4b2');
  });
  text('S / Esc — back to the water', W / 2, 632, 15, '#a8d4e8', 'center');
}

function drawJournal(){
  dim(0.55);
  panel(120, 56, 1040, 608, 20);
  text('📖 JURNAL IKAN RAWA — the swamp fish journal', W / 2, 102, 30, '#f7c873', 'center', true);
  text(Object.keys(G.journal).length + ' of ' + SPECIES.length + ' species landed · best fish ' +
       G.bestKg.toFixed(2) + ' kg · ' + G.totalCaught + ' caught in all', W / 2, 136, 16, '#ffe9b8', 'center');
  SPECIES.forEach((sp, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 156 + col * 336, y = 168 + row * 112;
    const got = G.journal[sp.id];
    panel(x, y, 316, 98, 12);
    if (got){
      drawFish(sp, x + 76, y + 42, 98, 1, { ph: i * 1.7 });
      text(sp.name, x + 162, y + 28, 16.5, '#ffffff', 'left', true);
      text(sp.tag, x + 162, y + 50, 12.5, '#a9c4b2');
      text('×' + got.count + ' · best ' + got.bestKg.toFixed(2) + ' kg', x + 162, y + 72, 13.5, '#ffe9b8');
      text(sp.price + ' 🪙/kg', x + 300, y + 84, 12, '#ffd94d', 'right');
    } else {
      drawFish(sp, x + 76, y + 42, 98, 1, { shadow: true, alpha: 0.8, ph: i });
      text('? ? ?', x + 162, y + 32, 17, '#8aa294', 'left', true);
      text('not yet landed', x + 162, y + 56, 13, '#7d968a');
      text(sp.depth[1] < 0.4 ? 'swims near the surface' :
           sp.depth[0] > 0.6 ? 'hugs the swamp bed' : 'cruises mid-water',
           x + 162, y + 76, 12.5, '#a9c4b2');
    }
  });
  text('J / Esc — close the journal', W / 2, 640, 15, '#a8d4e8', 'center');
}

function drawDayEnd(){
  dim(0.5);
  panel(W / 2 - 380, 110, 760, 500, 20);
  text('🌇 SENJA — the day is weighed', W / 2, 170, 36, '#f7c873', 'center', true);
  text('Day ' + G.day + ' at ' + SPOTS[G.spot].name, W / 2, 212, 18, '#ffe9b8', 'center');
  const rows = [
    ['Fish caught today', String(G.dayCaught || 0)],
    ['Heaviest fish', G.bestKg.toFixed(2) + ' kg'],
    ['Journal pages', Object.keys(G.journal).length + ' / ' + SPECIES.length],
    ['Basket still unsold', G.basket.length + ' fish ≈ ' + fmtCoins(basketValue()) + ' coins'],
    ['Coins in pocket', fmtCoins(G.coins)],
    ['Earned at the warung, all days', fmtCoins(G.earned)],
    ['Quests finished', Object.keys(G.questsDone).length + ' / ' + QUESTS.length],
  ];
  rows.forEach(([k, v], i) => {
    text(k, W / 2 - 300, 266 + i * 40, 17.5, '#cfe3d4');
    text(v, W / 2 + 300, 266 + i * 40, 17.5, '#ffffff', 'right', true);
  });
  text('SPACE — sell up, sleep, and push off again at dawn (Day ' + (G.day + 1) + ')',
       W / 2, 566, 17, '#ffd94d', 'center', true);
}

function drawHelp(){
  dim(0.55);
  panel(W / 2 - 400, 110, 800, 500, 20);
  text('How to fish the rawa', W / 2, 162, 32, '#f7c873', 'center', true);
  const lines = [
    '1. Aim with the mouse — shadows under the surface are real fish.',
    '   Bigger shadow, deeper water, richer bait: bigger fish.',
    '2. Hold SPACE (or mouse) to cast; the pelampung lands where you aimed.',
    '   Fish circle the bait. Small nibbles are warnings — wait for the dive!',
    '3. When it plunges and TARIK! flashes, press SPACE to strike.',
    '4. The fight: HOLD to reel in, RELEASE to ease off. Keep the needle',
    '   in the green. Red snaps the line; slack lets the fish shake free.',
    '   A running fish spikes tension — let it run, then reel it tired.',
    '   Roots snag: a fish dragged through mangrove roots may break off.',
    '5. Land fish into the basket, fill the journal, finish quests, and',
    '   sell at Bu Sari\u2019s warung (S) for bait and gear. Dusk ends the day.',
    '',
    'Keys: 1–4 bait · ←→ spot · S shop · J journal · P pause · M mute · H help',
  ];
  lines.forEach((s, i) => text(s, W / 2 - 340, 214 + i * 30, 16.5, '#f4ecd8'));
  text('H / Esc — back', W / 2, 576, 15, '#a8d4e8', 'center');
}

// ---------- gameplay ----------
function splashAt(x, y, n=16, power=1){
  for (let i = 0; i < n; i++)
    splashes.push({ x: x + rr(-14, 14), y, vx: rr(-90, 90) * power, vy: rr(-260, -60) * power,
                    r: rr(2, 5), a: 0.9 });
  ripples.push({ x, r: 8, a: 0.7, grow: 70 });
}

function startCast(){
  if (G.mode !== 'aim') return;
  if (G.baitCount[G.baitId] <= 0){
    say('Out of ' + BAITS.find(b => b.id === G.baitId).name + ' — press S for the warung, or 1–4 to switch bait');
    sfx.click(); return;
  }
  G.baitCount[G.baitId]--;
  const tx = clamp(G.aim.x, 520, W - 40);
  G.cast = { x: ROD_TIP.x, y: ROD_TIP.y, tx, t: 0, dur: 0.55 + (tx - ROD_TIP.x) / 1600 };
  G.mode = 'casting'; sfx.cast();
}

function landBobber(){
  const bait = BAITS.find(b => b.id === G.baitId);
  G.bobber = { x: G.cast.tx, depth: rr(0.25, 0.8), t: 0, biteAt: rr(2.2, 6.5) / bait.lure, nibbled: 0 };
  G.cast = null; G.mode = 'waiting';
  splashAt(G.bobber.x, WATER_Y, 12, 0.7); sfx.plop();
  // nearest shadow claims the bait; depth match decides who is tempted
  let best = null, bestScore = 1e9;
  for (const f of shadows){
    const score = Math.abs(f.x - G.bobber.x) + Math.abs(f.depth - G.bobber.depth) * 420;
    if (score < bestScore){ bestScore = score; best = f; }
  }
  G.bobber.fish = best;
  if (best) best.state = 'approach';
}

function strike(){
  if (G.mode !== 'bite' || !G.bobber || !G.bobber.fish) return;
  const f = G.bobber.fish;
  shadows = shadows.filter(s => s !== f);
  f.x = G.bobber.x; f.y = depthY(f.depth);
  G.hooked = f; G.bobber = null; G.mode = 'fight';
  G.fishDist = clamp((f.x - BOAT_X) / 62, 3, 16);
  G.fishStamina = 1; G.tension = 0.42; G.slack = 0;
  f.runT = rr(0.8, 1.8); f.running = false;
  splashAt(f.x, WATER_Y, 22, 1.1); sfx.bite(); G.shake = 5;
  say('Hooked! ' + (f.sp.fight > 1.3 ? 'Something heavy — ease off when it runs!' : 'Reel it in — hold SPACE, watch the needle'));
}

function loseFish(why){
  const f = G.hooked;
  G.hooked = null; G.mode = 'aim'; G.combo = 0; G.reeling = false;
  if (why === 'snap'){ sfx.snap(); banner('💥 LINE SNAPPED!', 'Too much tension — the ' + f.sp.name + ' keeps your hook'); }
  else if (why === 'snag'){ sfx.snap(); banner('🌿 SNAGGED ON ROOTS!', 'The ' + f.sp.name + ' wrapped the line round a mangrove root'); }
  else { banner('🫧 IT SHOOK FREE', 'Too much slack — strike and reel with conviction'); }
  logLine('✗ Lost a ' + f.sp.name + ' (' + why + ') at ' + clockStr());
  ensureShadows();
}

function landFish(){
  const f = G.hooked;
  const cm = Math.round(18 + f.kg * 26 + rr(-3, 3));
  const isNew = !G.journal[f.sp.id];
  G.journal[f.sp.id] = G.journal[f.sp.id] || { count: 0, bestKg: 0 };
  G.journal[f.sp.id].count++;
  G.journal[f.sp.id].bestKg = Math.max(G.journal[f.sp.id].bestKg, f.kg);
  G.basket.push({ sp: f.sp, kg: f.kg });
  G.totalCaught++; G.dayCaught = (G.dayCaught || 0) + 1; G.combo++;
  G.bestKg = Math.max(G.bestKg, f.kg);
  G.lastCatch = { sp: f.sp, kg: f.kg, cm, isNew };
  G.hooked = null; G.mode = 'landed'; G.reeling = false;
  splashAt(BOAT_X + 190, WATER_Y, 30, 1.3);
  sfx.splash(f.kg > 1.5); sfx.landed(isNew || f.sp.id === 'arwana');
  logLine('🐟 ' + clockStr() + ' ' + f.sp.name + ' ' + f.kg.toFixed(2) + ' kg ≈' +
          fmtCoins(f.kg * f.sp.price) + ' coins' + (isNew ? ' · NEW!' : ''));
  if (f.sp.id === 'arwana') banner('🌟 ARWANA EMAS!', 'The golden dragon fish of the rawa — Bu Sari will pay a fortune');
  checkQuests(f);
  ensureShadows();
}

function checkQuests(justCaught){
  for (const q of QUESTS){
    if (G.questsDone[q.id]) continue;
    const n = q.need; let done = false;
    if (n.count && G.dayCaught >= n.count) done = true;
    if (n.species && justCaught && justCaught.sp.id === n.species && justCaught.kg >= (n.kg || 0)) done = true;
    if (n.journal && Object.keys(G.journal).length >= n.journal) done = true;
    if (n.earned && G.earned >= n.earned) done = true;
    if (n.kg && !n.species && justCaught && justCaught.kg >= n.kg) done = true;
    if (done){
      G.questsDone[q.id] = true; G.coins += q.reward;
      banner('📜 QUEST DONE +' + q.reward + ' coins', q.text);
      logLine('📜 Quest: ' + q.text + ' (+' + q.reward + ')');
      sfx.quest();
    }
  }
}

function sellBasket(){
  if (!G.basket.length){ say('The basket is empty'); return; }
  const val = Math.round(basketValue());
  G.coins += val; G.earned += val;
  logLine('💰 Sold ' + G.basket.length + ' fish for ' + fmtCoins(val) + ' coins');
  G.basket = []; sfx.coin();
  say('Bu Sari pays ' + fmtCoins(val) + ' coins. “Datang lagi besok, Nak!”');
  checkQuests(null);
}

function buyBait(id){
  const b = BAITS.find(x => x.id === id), cost = b.cost * 5;
  if (G.coins < cost){ say('Not enough coins for ' + b.name); return; }
  G.coins -= cost; G.baitCount[id] += 5; G.baitId = id; sfx.buy();
  say('+5 ' + b.name + ' — now using it');
}
function buyGear(id){
  const g = GEAR.find(x => x.id === id), lvl = G.gear[id];
  if (lvl >= 3){ say(g.name + ' is already the best in the rawa'); return; }
  const cost = Math.round(g.base * (1 + lvl * 0.9));
  if (G.coins < cost){ say('Not enough coins for ' + g.name + ' (' + cost + ')'); return; }
  G.coins -= cost; G.gear[id]++; sfx.buy();
  say(g.name + ' upgraded to level ' + G.gear[id]);
}

function endDay(){
  G.mode = 'dayend'; G.hooked = null; G.bobber = null;
  logLine('🌇 Day ' + G.day + ' ended · caught ' + (G.dayCaught || 0));
}
function nextDay(){
  if (G.basket.length) sellBasket();
  G.day++; G.dayMin = 360; G.dayCaught = 0; G.mode = 'aim';
  G.baitCount.cacing += 6;
  buildScenery(); shadows = []; ensureShadows();
  banner('🌅 DAY ' + G.day, 'Dawn again — +6 cacing from Bu Sari, the shadows are circling');
  logLine('🌅 Day ' + G.day + ' begins');
}
function changeSpot(d){
  G.spot = (G.spot + d + SPOTS.length) % SPOTS.length;
  buildScenery(); shadows = []; ensureShadows();
  G.bobber = null; if (G.mode === 'waiting' || G.mode === 'bite') G.mode = 'aim';
  say('🚣 ' + SPOTS[G.spot].name + ' — ' + SPOTS[G.spot].note);
  logLine('🚣 Moved to ' + SPOTS[G.spot].name);
}

// ---------- update ----------
function update(dt){
  G.t += dt;
  if (G.messageT > 0) G.messageT -= dt;
  if (G.banner){ G.banner.t += dt; if (G.banner.t > 3.6) G.banner = null; }
  G.shake = Math.max(0, G.shake - dt * 14);
  audioAmbience(dt, G.raining);

  const playing = ['aim','casting','waiting','bite','fight','landed'].includes(G.mode);
  if (playing && !G.shot){
    G.dayMin += dt * 2.2;                    // a day in about five and a half minutes
    G.rainT -= dt;
    if (G.rainT <= 0){ G.raining = !G.raining; G.rainT = rr(35, 80);
      if (G.raining) say('🌧 Rain on the rawa — lele and baung come up to feed'); }
    if (G.dayMin >= 18 * 60) endDay();
  }

  // shadows swim, turn at the edges, gather round a landed bait
  for (const f of shadows){
    f.ph += dt * 2;
    if (G.bobber && f === G.bobber.fish && (G.mode === 'waiting' || G.mode === 'bite')){
      const tx = G.bobber.x + Math.sin(G.t * 1.7) * 46;
      f.dir = tx > f.x ? 1 : -1;
      f.x += clamp(tx - f.x, -1, 1) * Math.min(Math.abs(tx - f.x), dt * 90);
      f.depth += (G.bobber.depth - f.depth) * dt * 0.8;
    } else {
      f.x += f.dir * f.speed * dt;
      if (f.x < 500) f.dir = 1;
      if (f.x > W - 50) f.dir = -1;
      if (rnd() < dt * 0.05) f.dir *= -1;
    }
    if (rnd() < dt * 0.25)
      bubbles.push({ x: f.x + f.dir * 30, y: depthY(f.depth), r: rr(2, 4.5), a: 0.7 });
  }

  if (G.mode === 'casting' && G.cast){
    G.cast.t += dt / G.cast.dur;
    const t = Math.min(1, G.cast.t);
    G.cast.x = lerp(ROD_TIP.x, G.cast.tx, t);
    G.cast.y = lerp(ROD_TIP.y, WATER_Y, t) - Math.sin(t * Math.PI) * 150;
    if (t >= 1) landBobber();
  }

  if (G.mode === 'waiting' && G.bobber){
    G.bobber.t += dt;
    const f = G.bobber.fish;
    // nibbles before the real bite
    if (f && G.bobber.t > G.bobber.biteAt * 0.55 && G.bobber.nibbled === 0){
      G.bobber.nibbled = 1; f.state = 'nibble'; sfx.nibble();
      ripples.push({ x: G.bobber.x, r: 6, a: 0.6, grow: 46 });
      say('…a nibble. Wait for the dive.', 1.6);
      setTimeout(() => { if (f.state === 'nibble') f.state = 'approach'; }, 700);
    }
    if (G.bobber.t >= G.bobber.biteAt){
      G.mode = 'bite'; G.bobber.biteT = 0;
      if (f) f.state = 'bite';
      splashAt(G.bobber.x, WATER_Y, 14, 0.9); sfx.bite();
    }
    if (G.bobber.t > 22){ // nothing came: reel in empty
      say('Nothing biting there — cast where the shadows circle');
      if (f) f.state = 'swim';
      G.bobber = null; G.mode = 'aim';
    }
  }
  if (G.mode === 'bite' && G.bobber){
    G.bobber.biteT += dt;
    if (G.bobber.biteT > 1.15){ // too slow
      say('Too slow — it spat the hook and is gone');
      if (G.bobber.fish){ G.bobber.fish.state = 'swim'; G.bobber.fish.dir = -1; }
      G.bobber = null; G.mode = 'aim'; G.combo = 0;
    }
  }

  if (G.mode === 'fight' && G.hooked){
    const f = G.hooked;
    // the fish runs in bursts; a run spikes tension if you keep reeling
    f.runT -= dt;
    if (f.runT <= 0){
      f.running = !f.running;
      f.runT = f.running ? rr(0.7, 1.6) * (0.6 + f.sp.fight * 0.4) : rr(0.9, 2.0);
      if (f.running){ splashAt(f.x, WATER_Y, 18, 1.1); sfx.splash(f.kg > 1.5); G.shake = Math.max(G.shake, 3); }
    }
    const safeHi = 0.72 + G.gear.line * 0.05;
    if (G.reeling){
      G.tension += dt * (f.running ? 0.62 * f.sp.fight : 0.30);
      const gain = (0.85 + G.gear.rod * 0.30) * (G.tension > safeHi ? 0.35 : 1);
      G.fishDist -= dt * gain * (f.running ? 0.25 : 1);
      G.fishStamina -= dt * 0.055 * (1.6 - f.sp.fight * 0.35);
      if (rnd() < dt * 9) sfx.reel();
    } else {
      G.tension -= dt * (f.running ? 0.10 : 0.42);
      G.fishDist += dt * (f.running ? 0.55 * f.sp.fight : 0.10);
      G.fishStamina = Math.min(1, G.fishStamina + dt * 0.012);
    }
    G.tension = clamp(G.tension, 0, 1.12);
    // slack for too long and it shakes free
    if (G.tension < 0.10){ G.slack += dt; if (G.slack > 1.6) loseFish('slack'); }
    else G.slack = Math.max(0, G.slack - dt * 2);
    if (G.mode === 'fight' && G.tension >= 1.08) loseFish('snap');
    // root snag: fighting through the mangrove roots is a gamble
    if (G.mode === 'fight'){
      const inRoots = roots.some(r => Math.abs(r.x - f.x) < 30);
      if (inRoots && G.reeling && rnd() < dt * 0.10) loseFish('snag');
    }
    if (G.mode === 'fight'){
      const targetX = BOAT_X + 120 + G.fishDist * 58;
      f.x += (targetX - f.x) * Math.min(1, dt * 3.2);
      f.dir = f.running ? 1 : -1;
      f.y = WATER_Y + 34 + Math.sin(G.t * 5) * 10 + (1 - G.fishStamina) * 26;
      if (rnd() < dt * 3) splashAt(f.x, WATER_Y, 6, 0.7);
      const landAt = 1.15 - G.gear.net * 0.22;
      if (G.fishDist <= landAt || (G.fishStamina <= 0.02 && G.fishDist <= 2.4)) landFish();
    }
  }

  // particles
  ripples = ripples.filter(r => { r.r += r.grow * dt; r.a -= dt * 0.55; return r.a > 0; });
  splashes = splashes.filter(s => {
    s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 620 * dt; s.a -= dt * 1.5;
    return s.a > 0 && s.y < WATER_Y + 16;
  });
  bubbles = bubbles.filter(b => { b.y -= dt * 34; b.a -= dt * 0.5; return b.a > 0 && b.y > WATER_Y + 8; });
}

// ---------- input ----------
let mouse = { x: 820, y: WATER_Y };
function toGame(e){
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}
canvas.addEventListener('mousemove', e => { mouse = toGame(e); G.aim.x = mouse.x; });
canvas.addEventListener('mousedown', e => { audioInit(); mouse = toGame(e); press(mouse); });
window.addEventListener('mouseup', () => { G.reeling = false; });

function press(m){
  if (G.help){ G.help = false; return; }
  if (G.mode === 'title'){ G.mode = 'aim'; say('Aim at a shadow, hold SPACE to cast'); return; }
  if (G.mode === 'landed'){ G.mode = 'aim'; return; }
  if (G.mode === 'dayend'){ nextDay(); return; }
  if (G.mode === 'shop'){
    for (const row of shopRows){
      if (m.x >= row.x && m.x <= row.x + row.w && m.y >= row.y && m.y <= row.y + row.h){
        if (row.act === 'sell') sellBasket();
        else if (row.act.startsWith('bait:')) buyBait(row.act.slice(5));
        else if (row.act.startsWith('gear:')) buyGear(row.act.slice(5));
        return;
      }
    }
    return;
  }
  if (G.mode === 'journal') return;
  if (G.mode === 'aim'){ G.aim.x = m.x; startCast(); G.reeling = true; return; }
  if (G.mode === 'bite'){ strike(); G.reeling = true; return; }
  if (G.mode === 'fight'){ G.reeling = true; return; }
  if (G.mode === 'waiting'){ // reel in early
    say('Reeled in — cast again where they circle');
    if (G.bobber && G.bobber.fish) G.bobber.fish.state = 'swim';
    G.bobber = null; G.mode = 'aim';
  }
}

window.addEventListener('keydown', e => {
  audioInit();
  const k = e.key.toLowerCase();
  if (e.code === 'Space'){
    e.preventDefault();
    if (e.repeat) return;
    if (G.help){ G.help = false; return; }
    if (G.mode === 'title'){ G.mode = 'aim'; say('Aim at a shadow, hold SPACE to cast'); }
    else if (G.mode === 'landed') G.mode = 'aim';
    else if (G.mode === 'dayend') nextDay();
    else if (G.mode === 'aim'){ startCast(); G.reeling = true; }
    else if (G.mode === 'bite'){ strike(); G.reeling = true; }
    else if (G.mode === 'fight') G.reeling = true;
    return;
  }
  if (k === 'arrowleft') changeSpot(-1);
  else if (k === 'arrowright') changeSpot(1);
  else if (k >= '1' && k <= '4'){
    const b = BAITS[Number(k) - 1]; G.baitId = b.id;
    say('Bait: ' + b.name + ' ×' + G.baitCount[b.id] + ' — ' + b.note);
  }
  else if (k === 's'){
    if (G.mode === 'shop') G.mode = G.prevMode === 'shop' ? 'aim' : G.prevMode;
    else if (['aim','landed','waiting'].includes(G.mode)){ G.prevMode = 'aim'; G.mode = 'shop'; G.bobber = null; }
  }
  else if (k === 'j'){
    if (G.mode === 'journal') G.mode = 'aim';
    else if (['aim','landed'].includes(G.mode)) G.mode = 'journal';
  }
  else if (k === 'enter' && G.mode === 'shop') sellBasket();
  else if (k === 'h') G.help = !G.help;
  else if (k === 'm'){ say(audioToggleMute() ? '🔇 muted' : '🔊 sound on'); }
  else if (k === 'p'){ G.paused = !G.paused; say(G.paused ? '⏸ paused' : '▶ resumed'); }
  else if (k === 'escape'){
    if (G.help) G.help = false;
    else if (G.mode === 'shop' || G.mode === 'journal') G.mode = 'aim';
  }
});
window.addEventListener('keyup', e => { if (e.code === 'Space') G.reeling = false; });

// ---------- screenshot staging (?shot=fight|landed|shop|journal) ----------
function stage(shot){
  buildScenery(); shadows = []; ensureShadows();
  G.dayMin = shot === 'shop' ? 16 * 60 + 40 : 7 * 60 + 20;
  G.coins = 184; G.earned = 326; G.totalCaught = 9; G.dayCaught = 9; G.combo = 3;
  G.bestKg = 2.31; G.gear = { line: 1, rod: 1, net: 0, box: 1 };
  G.baitId = 'katak'; G.baitCount = { cacing: 7, jangkrik: 5, udanghidup: 4, katak: 6 };
  const basketSpec = [['gabus',1.84],['lele',1.12],['gurami',0.96],['betok',0.28],['sepat',0.14],['baung',1.47]];
  G.basket = basketSpec.map(([id, kg]) => ({ sp: speciesById(id), kg }));
  for (const [id, kg] of [...basketSpec, ['wader',0.06],['patin',2.31],['belida',0.88]])
    G.journal[id] = { count: 1 + Math.floor(rnd() * 3), bestKg: kg };
  G.log = [
    '🐟 07:12 Gabus Haruan 1.84 kg ≈96 coins',
    '💰 Sold 4 fish for 141 coins',
    '📜 Quest: Catch 5 fish before the sun is high (+40)',
    '🐟 06:48 Patin Sungai 2.31 kg ≈106 coins · NEW!',
  ];
  G.questsDone = { q1: true };
  if (shot === 'fight'){
    G.mode = 'fight';
    const toman = spawnShadow(speciesById('toman'));
    toman.kg = 3.42; toman.size = 1.55; toman.x = 905; toman.y = WATER_Y + 40; toman.dir = 1;
    G.hooked = toman; G.tension = 0.58; G.fishDist = 7.4; G.fishStamina = 0.62;
    toman.running = true;
    say('Hooked! Something heavy — ease off when it runs!', 9);
    splashAt(905, WATER_Y, 26, 1.2);
  } else if (shot === 'landed'){
    G.mode = 'landed';
    G.lastCatch = { sp: speciesById('arwana'), kg: 2.18, cm: 74, isNew: true };
    G.journal.arwana = { count: 1, bestKg: 2.18 };
    G.basket.push({ sp: speciesById('arwana'), kg: 2.18 });
    G.totalCaught = 10; G.bestKg = 2.31;
  } else if (shot === 'shop'){
    G.mode = 'shop';
  } else if (shot === 'journal'){
    G.mode = 'journal';
    G.journal.arwana = { count: 1, bestKg: 2.18 };
  } else if (shot === 'title'){
    G.mode = 'title'; G.basket = []; G.log = [];
  } else {
    G.mode = 'aim'; G.aim.x = 860;
    G.bobber = null;
  }
}

// ---------- render ----------
function render(){
  ctx.save();
  if (G.shake > 0) ctx.translate(rr(-G.shake, G.shake), rr(-G.shake, G.shake));
  drawSky();
  drawWater();
  drawShadows();
  // hooked fish, thrashing at the surface on the line
  if (G.mode === 'fight' && G.hooked){
    const f = G.hooked;
    drawFish(f.sp, f.x, f.y, 118 * f.size, f.dir,
             { ph: G.t * 3, wiggle: Math.sin(G.t * 11) * 0.9, tilt: Math.sin(G.t * 7) * 0.16 });
  }
  drawBoatAndFisher();
  drawLine();
  drawParticles();
  ctx.restore();
  drawHUD();
  drawTension();
  if (G.mode === 'title') drawTitle();
  else if (G.mode === 'landed') drawLanded();
  else if (G.mode === 'shop') drawShop();
  else if (G.mode === 'journal') drawJournal();
  else if (G.mode === 'dayend') drawDayEnd();
  if (G.help) drawHelp();
  if (G.paused && !G.shot){ dim(0.4); text('⏸ PAUSED — P to resume', W / 2, H / 2, 34, '#fff3cf', 'center', true); }
}

// ---------- boot ----------
buildScenery(); ensureShadows();
logLine('🌅 Day 1 begins — shadows are circling the lilies');
if (G.shot) stage(G.shot);

let last = performance.now();
function frame(now){
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!G.paused) update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
