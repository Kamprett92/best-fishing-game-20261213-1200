// RAWA PAGI — species of the blackwater peat swamp, baits and warung goods.
// Every fish is drawn from these numbers: body shape, colours, where it swims,
// how hard it fights and what the warung pays for a kilo of it.

export const SPECIES = [
  // id, name, latin-ish tag, depth band, weight kg range, price/kg, fight, rarity, colours
  { id:'sepat',  name:'Sepat Rawa',      tag:'Trichogaster', depth:[0.08,0.30], kg:[0.04,0.18], price:18,  fight:0.25, rare:1.00,
    body:'#9db8a4', belly:'#e8e4c8', fin:'#6f8f7a', stripe:'#5d7a68', shape:'disc' },
  { id:'betok',  name:'Betok Panjat',    tag:'Anabas',       depth:[0.10,0.35], kg:[0.08,0.35], price:26,  fight:0.45, rare:0.85,
    body:'#7d8f5e', belly:'#d9d3a8', fin:'#5c6e42', stripe:'#4c5c36', shape:'disc' },
  { id:'wader',  name:'Wader Pari',      tag:'Rasbora',      depth:[0.05,0.25], kg:[0.02,0.09], price:14,  fight:0.18, rare:1.10,
    body:'#c9c2a0', belly:'#f2ecd4', fin:'#a89e78', stripe:'#3e4a3a', shape:'slim' },
  { id:'lele',   name:'Lele Rawa',       tag:'Clarias',      depth:[0.65,0.95], kg:[0.30,1.60], price:34,  fight:0.85, rare:0.70,
    body:'#4a4a52', belly:'#9a958c', fin:'#36363e', stripe:'#2e2e36', shape:'catfish' },
  { id:'gabus',  name:'Gabus Haruan',    tag:'Channa',       depth:[0.35,0.70], kg:[0.40,2.40], price:52,  fight:1.15, rare:0.55,
    body:'#5e6e4e', belly:'#cfc9a4', fin:'#43543a', stripe:'#2f3d2c', shape:'snakehead' },
  { id:'toman',  name:'Toman Raksasa',   tag:'Channa micropeltes', depth:[0.40,0.80], kg:[1.20,5.50], price:88, fight:1.70, rare:0.22,
    body:'#6e5a7a', belly:'#e0d4b8', fin:'#4e3e5c', stripe:'#241a30', shape:'snakehead' },
  { id:'baung',  name:'Baung Kuning',    tag:'Hemibagrus',   depth:[0.70,0.98], kg:[0.50,3.20], price:64,  fight:1.30, rare:0.35,
    body:'#a88a4e', belly:'#efe0b4', fin:'#7d6335', stripe:'#5c4722', shape:'catfish' },
  { id:'patin',  name:'Patin Sungai',    tag:'Pangasius',    depth:[0.55,0.90], kg:[0.60,4.00], price:46,  fight:1.05, rare:0.40,
    body:'#8fa3ad', belly:'#eef2f0', fin:'#637a86', stripe:'#4c606c', shape:'catfish' },
  { id:'gurami', name:'Gurami Kaloi',    tag:'Osphronemus',  depth:[0.25,0.55], kg:[0.50,2.80], price:72,  fight:0.95, rare:0.38,
    body:'#8a7a5c', belly:'#e6dcc0', fin:'#b06a3c', stripe:'#5c4e38', shape:'disc' },
  { id:'belida', name:'Belida Pisau',    tag:'Chitala',      depth:[0.45,0.75], kg:[0.40,2.20], price:96,  fight:1.25, rare:0.26,
    body:'#b9c0b4', belly:'#f4f4e8', fin:'#8b958a', stripe:'#2c2c2c', shape:'knife' },
  { id:'arwana', name:'Arwana Emas',     tag:'Scleropages',  depth:[0.06,0.22], kg:[0.80,3.60], price:420, fight:1.90, rare:0.045,
    body:'#d9a83c', belly:'#f7e3a1', fin:'#b57f22', stripe:'#8a5f14', shape:'arowana' },
  { id:'udang',  name:'Udang Galah',     tag:'Macrobrachium',depth:[0.80,0.99], kg:[0.05,0.30], price:130, fight:0.55, rare:0.30,
    body:'#7a9a8e', belly:'#d8e6da', fin:'#527a6a', stripe:'#33544a', shape:'prawn' },
];

export const BAITS = [
  { id:'cacing', name:'Cacing Tanah', note:'earthworms — everything bites', cost:2,  lure:1.0, big:0.0 },
  { id:'jangkrik', name:'Jangkrik',   note:'crickets — surface hunters',    cost:5,  lure:1.15, big:0.15 },
  { id:'udanghidup', name:'Udang Hidup', note:'live shrimp — deep predators', cost:9, lure:1.25, big:0.35 },
  { id:'katak',  name:'Katak Kecil',  note:'small frog — gabus & toman',    cost:14, lure:1.35, big:0.60 },
];

export const GEAR = [
  { id:'line',  name:'Senar Kuat',   note:'stronger line, wider safe tension', base:60 },
  { id:'rod',   name:'Joran Bambu', note:'finer rod, faster reeling',  base:80 },
  { id:'net',   name:'Serok Besar',  note:'landing net — tired fish come in sooner', base:50 },
  { id:'box',   name:'Kotak Es',     note:'ice box — catch keeps its price',   base:45 },
];

export const SPOTS = [
  { id:'muara',  name:'Muara Kecil',  note:'the little mouth of the swamp', tint:0 },
  { id:'akar',   name:'Akar Bakau',   note:'mangrove roots, snags and toman', tint:1 },
  { id:'sawah',  name:'Sawah Banjir', note:'flooded rice, sepat and betok', tint:2 },
];

export const QUESTS = [
  { id:'q1', text:'Catch 5 fish before the sun is high', need:{count:5}, reward:40 },
  { id:'q2', text:'Land a Gabus Haruan over 1 kg', need:{species:'gabus', kg:1}, reward:70 },
  { id:'q3', text:'Fill 6 pages of the fish journal', need:{journal:6}, reward:90 },
  { id:'q4', text:'Earn 300 coins at the warung', need:{earned:300}, reward:120 },
  { id:'q5', text:'Land any fish over 3 kg', need:{kg:3}, reward:150 },
];

export function speciesById(id){ return SPECIES.find(s=>s.id===id); }
export function fmtCoins(n){ return Math.round(n).toLocaleString('en-US'); }
