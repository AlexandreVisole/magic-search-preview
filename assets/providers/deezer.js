globalThis.MagicArtwork={
meta(a){a=a||{};return {cover:a.cover_medium||a.cover_big||a.cover_xl||a.cover||a.cover_small||'',covers:[a.cover_small,a.cover_medium,a.cover_big,a.cover_xl].filter(Boolean)};},
urls(t,size=250){const raw=[...(t?.meta?.covers||[]),t?.meta?.cover,...(t?.album?.images||[]).map(x=>x.url)].filter(v=>typeof v==='string'&&/^https:\/\/[^/\s]+\/[^\s]*$/i.test(v));const hd=raw.filter(v=>/^https:\/\/(?:[a-z0-9-]+\.)*dzcdn\.net\//i.test(v)).map(v=>v.replace(/\/\d+x\d+-/,'/'+size+'x'+size+'-'));return [...new Set([...hd,...raw])];},
image(el,t,size,lazy=false){const urls=this.urls(t,size);let i=0;el.loading=lazy?'lazy':'eager';el.decoding='async';el.onerror=()=>{if(++i<urls.length)el.src=urls[i];else{el.onerror=null;el.removeAttribute('src');el.classList.add('artwork-missing');}};el.classList.remove('artwork-missing');if(urls.length)el.src=urls[0];else{el.removeAttribute('src');el.classList.add('artwork-missing');}}
};
/* Precision: curated seed artists, exact artist identity and corroborated playlist evidence. */
const precisionSeeds={
'dark ambient':['Lustmord','Atrium Carceri','Raison d’être','Kammarheit','Desiderii Marginis','Cities Last Broadcast','Cryo Chamber','Inade','Sabled Sun','Mount Shrine','Phelios','Sleep Research Facility'],
'classic rock':['Led Zeppelin','Deep Purple','The Rolling Stones','Fleetwood Mac','Dire Straits','Pink Floyd','The Who','Boston','Creedence Clearwater Revival','The Doors','Eagles','Thin Lizzy'],
'progressive metal':['Dream Theater','Haken','Opeth','Symphony X','Fates Warning','Pain of Salvation','Between the Buried and Me','Leprous','TesseracT','Caligula’s Horse','Riverside','Threshold']
};
const similarSeeds={'gojira':['Meshuggah','Mastodon','Lamb of God','Strapping Young Lad','Fit for an Autopsy','The Ocean','Sepultura','Decapitated','Car Bomb','Dyscarnate','Textures','Revocation']};
const precisionNorm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const precisionRow=x=>[x.artist.name,x.title,x.rank,{...MagicArtwork.meta(x.album),preview:x.preview}];
const precisionValid=x=>x.artist?.name&&x.title;
async function seedTracks(names,request,mix){const out=[];for(const name of mix(names.slice())){const s=await request('/search/artist',{q:name,limit:5});const a=(s.data||[]).find(x=>precisionNorm(x.name)===precisionNorm(name));if(!a)continue;const j=await request('/artist/'+a.id+'/top',{limit:15});out.push(...(j.data||[]).filter(x=>precisionValid(x)&&x.artist.id===a.id).map(precisionRow));}return out;}
/* Context evidence is editorial, not acoustic analysis. */
const sleepSeeds=['Mount Shrine','Sleep Research Facility','36','Hotel Neon','Hilyard','Warmth','Purl','The Green Kingdom','Bing Satellites','Celer','Loscil','Chihei Hatakeyama'];
const sleepTerms=/\b(sleep|sleeping|slumber|rest|calm|relax|relaxing|peaceful|soft|gentle|dormir|sono|relaxante)\b/;
const harshTerms=/\b(horror|terror|nightmare|industrial|noise|scream|disturbing|scary|aggressive|vocals|vocal|remix|metal|techno|trance|hardcore)\b/;
async function contextualSleep(query,request,mix){
const evidence=new Map(),lists=new Map();
for(const q of [query+' sleep',query+' relaxing',query+' soft']){const s=await request('/search/playlist',{q,limit:25});for(const p of s.data||[]){const title=precisionNorm(p.title);if((' '+title+' ').includes(' '+precisionNorm(query)+' ')&&sleepTerms.test(title)&&!harshTerms.test(title))lists.set(p.id,p);}}
for(const p of [...lists.values()].slice(0,8)){const j=await request('/playlist/'+p.id+'/tracks',{limit:100});const seen=new Set();for(const x of (j.data||[]).filter(precisionValid)){if(harshTerms.test(precisionNorm(x.title+' '+(x.album?.title||''))))continue;const k=precisionNorm(x.artist.name)+'|'+precisionNorm(x.title);if(seen.has(k))continue;seen.add(k);const old=evidence.get(k);if(old)old.count++;else evidence.set(k,{row:precisionRow(x),count:1});}}
const allowed=new Set(sleepSeeds.map(precisionNorm));return [...evidence.values()].filter(v=>v.count>=2||(query==='dark ambient'&&allowed.has(precisionNorm(v.row[0])))).map(v=>v.row);
}
globalThis.MagicDeezer={
async genre(query,request,mix,options={}){
if(options.purpose==='sleep'||options.purpose==='relax')return contextualSleep(query,request,mix);
const seeds=precisionSeeds[query];if(seeds)return seedTracks(seeds,request,mix);
const pls=await request('/search/playlist',{q:query,limit:25});const q=precisionNorm(query);const matches=(pls.data||[]).filter(p=>(' '+precisionNorm(p.title)+' ').includes(' '+q+' '));const out=[],evidence=new Map();
for(const p of mix(matches).slice(0,6)){const j=await request('/playlist/'+p.id+'/tracks',{limit:100});const seen=new Set();for(const x of (j.data||[]).filter(precisionValid)){const k=precisionNorm(x.artist.name)+'|'+precisionNorm(x.title);if(seen.has(k))continue;seen.add(k);const old=evidence.get(k);if(old)old.count++;else evidence.set(k,{row:precisionRow(x),count:1});}}
for(const v of evidence.values())if(v.count>=2)out.push(v.row);return out;
},
async related(artists,request,mix){
const out=[];for(const name of artists){const seeds=similarSeeds[precisionNorm(name)];if(seeds){out.push(...await seedTracks(seeds,request,mix));continue;}
const s=await request('/search/artist',{q:name,limit:5});const a=(s.data||[]).find(x=>precisionNorm(x.name)===precisionNorm(name));if(!a)continue;const r=await request('/artist/'+a.id+'/related',{limit:10});for(const b of (r.data||[]).filter(b=>b.id!==a.id).slice(0,artists.length===1?10:3)){const j=await request('/artist/'+b.id+'/top',{limit:15});out.push(...(j.data||[]).filter(x=>precisionValid(x)&&x.artist.id===b.id).map(precisionRow));}}
return out;}
};
