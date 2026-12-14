globalThis.MagicArtwork={
meta(a){a=a||{};return {cover:a.cover_medium||a.cover_big||a.cover_xl||a.cover||a.cover_small||'',covers:[a.cover_small,a.cover_medium,a.cover_big,a.cover_xl].filter(Boolean)};},
urls(t,size=250){const raw=[...(t?.meta?.covers||[]),t?.meta?.cover,...(t?.album?.images||[]).map(x=>x.url)].filter(v=>typeof v==='string'&&/^https:\/\/[^/\s]+\/[^\s]*$/i.test(v));const hd=raw.filter(v=>/^https:\/\/(?:[a-z0-9-]+\.)*dzcdn\.net\//i.test(v)).map(v=>v.replace(/\/\d+x\d+-/,'/'+size+'x'+size+'-'));return [...new Set([...hd,...raw])];},
image(el,t,size,lazy=false){const urls=this.urls(t,size);let i=0;el.loading=lazy?'lazy':'eager';el.decoding='async';el.onerror=()=>{if(++i<urls.length)el.src=urls[i];else{el.onerror=null;el.removeAttribute('src');el.classList.add('artwork-missing');}};el.classList.remove('artwork-missing');if(urls.length)el.src=urls[0];else{el.removeAttribute('src');el.classList.add('artwork-missing');}}
};
/* Adaptador de descoberta Deezer. */
globalThis.MagicDeezer = {
 async genre(query,request,mix){
 const pls=await request('/search/playlist',{q:query,limit:10});const out=[];
 for(const p of mix(pls.data||[]).slice(0,3)){
 const j=await request('/playlist/'+p.id+'/tracks',{limit:100});
 out.push(...(j.data||[]).filter(x=>x.artist?.name&&x.title).map(x=>[x.artist.name,x.title,x.rank,{...MagicArtwork.meta(x.album),preview:x.preview}]));
 }return out;
 },
 async related(artists,request,mix){
 const out=[];
 for(const a of artists){
 const s=await request('/search/artist',{q:a,limit:1});if(!s.data?.[0])continue;
 const r=await request('/artist/'+s.data[0].id+'/related',{limit:10});
 for(const b of mix(r.data||[]).filter(b=>b.id!==s.data[0].id).slice(0,artists.length===1?10:3)){
 const j=await request('/artist/'+b.id+'/top',{limit:15});
 out.push(...(j.data||[]).filter(x=>x.title).map(x=>[b.name,x.title,x.rank,{...MagicArtwork.meta(x.album),preview:x.preview}]));
 }
 }return out;
 }
};
