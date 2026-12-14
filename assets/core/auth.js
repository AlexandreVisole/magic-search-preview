async function login(){
 const cid=$('cid').value.trim();if(!cid)return say('Informe o Client ID do Spotify.');put('cid',cid);
  const v=[...crypto.getRandomValues(new Uint8Array(48))].map(x=>x.toString(16).padStart(2,'0')).join('');
  const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v));
  const c=btoa(String.fromCharCode(...new Uint8Array(h))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=/g,'');
  put('verifier',v);
  location='https://accounts.spotify.com/authorize?'+new URLSearchParams({client_id:get('cid',''),response_type:'code',redirect_uri:URI,code_challenge_method:'S256',code_challenge:c,
  scope:'playlist-read-private playlist-read-collaborative playlist-modify-public playlist-modify-private user-modify-playback-state user-read-playback-state user-read-recently-played user-top-read'});
}
async function token(p){
  const r=await fetch('https://accounts.spotify.com/api/token',{method:'POST',body:new URLSearchParams({client_id:get('cid',''),...p})});
  const j=await r.json();
  if(!r.ok)throw Error('Falha no login. Conecte de novo.');
  put('tok',{a:j.access_token,r:j.refresh_token||p.refresh_token,exp:Date.now()+(j.expires_in-60)*1000});
}
