/* Adaptador de descoberta Deezer. */
globalThis.MagicDeezer = {
 async genre(query,request,mix){
 const pls=await request('/search/playlist',{q:query,limit:10});const out=[];
 for(const p of mix(pls.data||[]).slice(0,3)){
 const j=await request('/playlist/'+p.id+'/tracks',{limit:100});
 out.push(...(j.data||[]).filter(x=>x.artist?.name&&x.title).map(x=>[x.artist.name,x.title,x.rank,{cover:x.album?.cover_small,preview:x.preview}]));
 }return out;
 },
 async related(artists,request,mix){
 const out=[];
 for(const a of artists){
 const s=await request('/search/artist',{q:a,limit:1});if(!s.data?.[0])continue;
 const r=await request('/artist/'+s.data[0].id+'/related',{limit:10});
 for(const b of mix(r.data||[]).filter(b=>b.id!==s.data[0].id).slice(0,artists.length===1?10:3)){
 const j=await request('/artist/'+b.id+'/top',{limit:15});
 out.push(...(j.data||[]).filter(x=>x.title).map(x=>[b.name,x.title,x.rank,{cover:x.album?.cover_small,preview:x.preview}]));
 }
 }return out;
 }
};
