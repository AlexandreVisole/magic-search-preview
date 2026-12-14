let spotifyUntil=Number(get('spotifyUntil',0))||0;
const searchCache=new Map();
const dbReady=new Promise(resolve=>{try{const r=indexedDB.open('magic-preview-cache',1);r.onupgradeneeded=()=>r.result.createObjectStore('entries');r.onsuccess=()=>resolve(r.result);r.onerror=()=>resolve(null);r.onblocked=()=>resolve(null);}catch{resolve(null);}});
async function cacheRead(key,ttl){try{const db=await dbReady;if(!db)return null;return await new Promise(resolve=>{const r=db.transaction('entries').objectStore('entries').get(key);r.onsuccess=()=>resolve(r.result&&Date.now()-r.result.time<ttl?r.result.value:null);r.onerror=()=>resolve(null);});}catch{return null;}}
async function cacheWrite(key,value){try{const db=await dbReady;if(db)db.transaction('entries','readwrite').objectStore('entries').put({time:Date.now(),value},key);}catch{}}
let accountKey=get('accountKey','');
async function cachedRead(key,load,ttl=300000){const k=accountKey+'|'+key;const cached=accountKey?await cacheRead(k,ttl):null;if(cached!==null)return cached;const value=await load();if(accountKey)await cacheWrite(k,value);return value;}
