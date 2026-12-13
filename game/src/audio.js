// Synthesized WebAudio for RAWA PAGI — no audio files.
// Water laps, cast whoosh, bobber plop, reel clicks, splash fights,
// a soft gamelan-ish pluck when a fish is landed, warung coin chime.

let ctx = null, master = null, muted = false, ambTimer = 0;

export function audioInit(){
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  } catch(e){ ctx = null; }
}
export function audioToggleMute(){ muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; }
export function audioMuted(){ return muted; }

function env(g, t, a, peak, d){
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak,0.0002), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}
function tone(freq, type, dur, vol, slideTo){
  if (!ctx || muted) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  env(g, t, 0.01, vol, dur); o.connect(g); g.connect(master);
  o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol, filterFreq, type='lowpass'){
  if (!ctx || muted) return;
  const t = ctx.currentTime, len = Math.max(1, (dur * ctx.sampleRate)|0);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i=0;i<len;i++) d[i] = (Math.random()*2-1) * (1 - i/len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = filterFreq;
  const g = ctx.createGain(); env(g, t, 0.015, vol, dur);
  src.connect(f); f.connect(g); g.connect(master); src.start(t);
}

export const sfx = {
  cast(){ noise(0.35, 0.18, 1800, 'bandpass'); },
  plop(){ tone(320, 'sine', 0.16, 0.22, 90); noise(0.12, 0.10, 900); },
  nibble(){ tone(880, 'sine', 0.07, 0.10, 660); },
  bite(){ tone(520, 'square', 0.10, 0.14, 980); noise(0.2, 0.16, 1200); },
  reel(){ noise(0.05, 0.05, 3200, 'highpass'); },
  splash(big){ noise(big?0.5:0.28, big?0.30:0.18, 700); tone(big?140:200,'sine',0.25,0.12,60); },
  snap(){ noise(0.08, 0.25, 4000, 'highpass'); tone(1200,'sawtooth',0.12,0.08,300); },
  landed(rare){
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const n = rare ? 6 : 4;
    for (let i=0;i<n;i++) setTimeout(()=>tone(scale[i], 'triangle', 0.5, 0.16), i*95);
  },
  coin(){ tone(1318,'square',0.09,0.07); setTimeout(()=>tone(1760,'square',0.16,0.07),70); },
  buy(){ tone(784,'triangle',0.12,0.12); setTimeout(()=>tone(1046,'triangle',0.2,0.12),90); },
  quest(){ [659,784,988,1318].forEach((f,i)=>setTimeout(()=>tone(f,'triangle',0.45,0.14), i*110)); },
  click(){ tone(660,'sine',0.05,0.06); },
  frog(){ tone(180,'sine',0.14,0.05,120); },
  bird(){ tone(1900+Math.random()*700,'sine',0.12,0.035,2400); },
};

// Gentle swamp ambience, driven from the game loop.
export function audioAmbience(dt, raining){
  if (!ctx || muted) return;
  ambTimer -= dt;
  if (ambTimer <= 0){
    ambTimer = 1.6 + Math.random()*2.6;
    if (raining) noise(1.4, 0.05, 1400);
    else if (Math.random() < 0.45) sfx.frog();
    else if (Math.random() < 0.5) sfx.bird();
    else noise(0.8, 0.035, 500);
  }
}
