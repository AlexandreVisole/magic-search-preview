/* Motor local de interpretação: sem serviços de IA. */
(function(root){
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const genres=[['dark ambient','dark ambient'],['doom metal','doom metal'],['progressive metal','progressive metal'],['metal progressivo','progressive metal'],['metal pesado','heavy metal'],['post rock','post rock'],['synthwave','synthwave'],['trip hop','trip hop'],['lofi','lo-fi'],['musica classica','classical'],['heavy metal','heavy metal'],['black metal','black metal'],['death metal','death metal'],['rock classico','classic rock'],['hip hop','hip hop'],['reggaeton','reggaeton'],['rap','rap'],['jazz','jazz'],['blues','blues'],['ambient','ambient'],['metal','metal'],['rock','rock'],['latinas','latin'],['latin','latin'],['focus','focus'],['workout','workout'],['lo-fi','lo-fi'],['pop','pop']];
function parse(input){
 const raw=String(input||'').trim(), n=normalize(raw);
 const explicitDepth=/\b(underground|pouco conhecid[oa]s?|desconhecid[oa]s?|popular|famos[oa]s?|conhecid[oa]s?|explorar|explorador|alternativ[oa]s?)\b/.test(n);
 const depth=/\b(underground|pouco conhecid[oa]s?|desconhecid[oa]s?)\b/.test(n)?'underground':/\b(popular|famos[oa]s?|conhecid[oa]s?)\b/.test(n)?'popular':'explorer';
 const similar=n.match(/(?:parecid[oa]s?|semelhantes?)\s+(?:com|a|ao|aos)\s+(.+)/);
 const artist=similar?raw.slice(similar.index+similar[0].length-similar[1].length).replace(/\s+(?:mas|com pouca|pouco conhecid|underground).*$/i,'').trim():null;
 const genre=genres.find(([k])=>new RegExp('(?:^|\\W)'+k+'(?:$|\\W)').test(n))?.[1];
 const context=/\b(trabalhar|concentracao|estudar|foco)\b/.test(n)?'focus':/\b(treino|treinar|academia)\b/.test(n)?'workout':null;
 const unsupported=[];
 if(/\b(anos|decada|\d{4})\b/.test(n))unsupported.push('época');
 if(/\b(instrumental|instrumentais|sem vocais|poucos vocais)\b/.test(n))unsupported.push('vocais');
 if(/\b(americano|americana|brasileiro|brasileira|idioma)\b/.test(n))unsupported.push('origem/idioma');
 const mood=/\b(dormir|sono|relaxar|relaxante|calm[oa]s?)\b/.test(n)?'relaxing':/\b(sombri[oa]s?|escur[oa]s?|dark)\b/.test(n)?'dark':/\b(agressiv[oa]s?|intens[oa]s?)\b/.test(n)?'intense':null;
 const base=genre||context||mood;
 const query=base?[base,genre&&context,genre&&mood&&!(genre.includes(mood))?mood:null].filter(Boolean).join(' '):raw.replace(/^(?:quero\s+)?(?:descobrir|encontrar|ouvir|buscar)\s+/i,'').replace(/\s+underground$/i,'').trim();
 const purpose=/\b(dormir|sono|adormecer)\b/.test(n)?'sleep':mood==='relaxing'?'relax':context||null;
 return {query:genre||query,genre,context,mood,purpose,artist,depth,explicitDepth,unsupported};
}
function rank(candidates,depth,random=Math.random){
 const scored=candidates.map(c=>({c,tie:random(),rank:Number.isFinite(c[2])&&c[2]>0?c[2]:null}));
 return scored.sort((a,b)=>{if(depth==='explorer')return a.tie-b.tie;if(a.rank===null||b.rank===null){if(a.rank===b.rank)return a.tie-b.tie;return a.rank===null?1:-1;}return (depth==='popular'?b.rank-a.rank:a.rank-b.rank)||a.tie-b.tie;}).map(x=>x.c);
}
function select(pool,blocked,key,artistKey,limit=15){const out=[],seen=new Set(),counts=new Map();for(const cap of [1,2]){for(const row of pool){const k=key(row[0],row[1]),a=artistKey(row[0]);if(blocked(k)||seen.has(k)||(counts.get(a)||0)>=cap)continue;out.push(row);seen.add(k);counts.set(a,(counts.get(a)||0)+1);if(out.length>=limit)return out;}}return out;}
root.MagicEngine={parse,rank,select};
})(globalThis);
