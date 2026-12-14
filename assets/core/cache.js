let spotifyUntil=Number(get('spotifyUntil',0))||0;
const searchCache=new Map();
const dbReady=new Promise(resolve=>{try{const r=indexedDB.open('magic-preview-cache',1);r.onupgradeneeded=()=>r.result.createObjectStore('entries');r.onsuccess=()=>resolve(r.result);r.onerror=()=>resolve(null);r.onblocked=()=>resolve(null);}catch{resolve(null);}});
async function cacheRead(key,ttl){try{const db=await dbReady;if(!db)return null;return await new Promise(resolve=>{const r=db.transaction('entries').objectStore('entries').get(key);r.onsuccess=()=>resolve(r.result&&Date.now()-r.result.time<ttl?r.result.value:null);r.onerror=()=>resolve(null);});}catch{return null;}}
async function cacheWrite(key,value){try{const db=await dbReady;if(db)db.transaction('entries','readwrite').objectStore('entries').put({time:Date.now(),value},key);}catch{}}
let accountKey=get('accountKey','');
async function cachedRead(key,load,ttl=300000){const k=accountKey+'|'+key;const cached=accountKey?await cacheRead(k,ttl):null;if(cached!==null)return cached;const value=await load();if(accountKey)await cacheWrite(k,value);return value;}

const pendingReads=new Map();
async function playlistTracksCached(id){
 const key=accountKey+'|playlist:'+id;
 if(!accountKey)return faixas(id);
 if(pendingReads.has(key))return pendingReads.get(key);
 const job=(async()=>{const old=await cacheRead(key,60000);if(old!==null)return old;const tracks=await faixas(id);await cacheWrite(key,tracks);return tracks;})();
 pendingReads.set(key,job);try{return await job;}finally{pendingReads.delete(key);}
}
async function invalidatePlaylist(id){try{const db=await dbReady;if(db)await new Promise(resolve=>{const tx=db.transaction('entries','readwrite');tx.objectStore('entries').delete(accountKey+'|playlist:'+id);tx.oncomplete=tx.onerror=tx.onabort=resolve;});}catch{}}
