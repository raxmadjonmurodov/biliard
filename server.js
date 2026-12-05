// Biliard server: npm i && node server.js
const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const srv=http.createServer((q,s)=>{if(q.url=='/health')return s.end('ok');
 fs.readFile(path.join(__dirname,'biliard.html'),(e,d)=>{s.writeHead(e?500:200,{'Content-Type':'text/html; charset=utf-8'});s.end(e?'error':d)})});
const wss=new WebSocketServer({server:srv,path:'/ws'}),rooms=new Map(),users=new Map();let nid=1;
const send=(w,m)=>w&&w.readyState==1&&w.send(JSON.stringify(m));
const list=()=>({t:'rooms',rooms:[...rooms.values()].filter(r=>!r.priv).map(r=>({id:r.id,name:r.name,type:r.type,lock:!!r.code,n:r.p.length}))});
const bcast=()=>{const m=list();wss.clients.forEach(c=>send(c,m))};
function leave(w){const r=w.room;if(!r)return;rooms.delete(r.id);r.p.forEach(x=>{x.room=null;if(x!==w)send(x,{t:'left'})});bcast()}
function begin(r){const seed=Math.floor(Math.random()*2**31);r.p.forEach((x,i)=>{x.room=r;send(x,{t:'start',type:r.type,seed,you:i,names:r.names})});bcast()}
const num=v=>typeof v=='number'&&isFinite(v),key=n=>String(n||'').trim().toLowerCase();
wss.on('connection',w=>{w.alive=true;w.on('pong',()=>w.alive=true);send(w,list());
 w.on('message',raw=>{let m;try{m=JSON.parse(raw)}catch(e){return}
  if(m.t=='hello'){const n=String(m.name||'').trim().slice(0,20);if(n.length<3)return;const k=key(n),o=users.get(k);
   if(o&&o!==w&&o.readyState==1)return send(w,{t:'err',c:'taken'});if(w.name)users.delete(key(w.name));w.name=n;users.set(k,w);return}
  if(m.t=='list')return send(w,list());
  if(m.t=='create'){if(w.room)return;const code=String(m.code||'');if(code&&!/^\d{5}$/.test(code))return send(w,{t:'err',c:'badc'});
   const r={id:nid++,name:String(m.name||'Xona').slice(0,24),type:m.type=='e'?'e':'r',code,p:[w],names:[w.name||String(m.user||'?').slice(0,20)]};rooms.set(r.id,r);w.room=r;send(w,{t:'joined',code});return bcast()}
  if(m.t=='join'){if(w.room)return;const r=rooms.get(m.id);if(!r||r.priv)return send(w,{t:'err',c:'gone'});if(r.p.length>=2)return send(w,{t:'err',c:'full'});
   if(r.code&&r.code!==String(m.code))return send(w,{t:'err',c:'wrongc'});r.p.push(w);r.names.push(w.name||String(m.user||'?').slice(0,20));return begin(r)}
  if(m.t=='invite'){const o=users.get(key(m.to));if(!o||o.readyState!=1)return send(w,{t:'err',c:'offline'});if(o===w)return send(w,{t:'err',c:'selfi'});
   if(o.room||w.room)return send(w,{t:'err',c:'busy'});o.inv={from:key(w.name),type:m.type=='e'?'e':'r'};send(o,{t:'invited',from:w.name,type:o.inv.type});return send(w,{t:'invsent',to:o.name})}
  if(m.t=='answer'){const inv=w.inv;w.inv=null;if(!inv||key(m.from)!==inv.from)return;const a=users.get(inv.from);if(!a||a.readyState!=1||a.room||w.room)return send(w,{t:'err',c:'gone'});
   if(!m.ok)return send(a,{t:'declined',from:w.name});const r={id:nid++,name:a.name+' vs '+w.name,type:inv.type,code:'',priv:1,p:[a,w],names:[a.name,w.name]};rooms.set(r.id,r);return begin(r)}
  if(m.t=='leave')return leave(w);
  const r=w.room;if(!r)return;const o=r.p.find(x=>x!==w);
  if(m.t=='shot'&&num(m.a)&&num(m.sp)&&m.sp<40&&num(m.hx)&&num(m.hy))send(o,{t:'shot',a:m.a,sp:m.sp,hx:m.hx,hy:m.hy});
  if(m.t=='snap'&&Array.isArray(m.B)&&m.B.length==16)send(o,{t:'snap',B:m.B,turn:m.turn,sc:m.sc,grp:m.grp,win:m.win})});
 w.on('close',()=>{leave(w);if(w.name&&users.get(key(w.name))===w)users.delete(key(w.name))})});
setInterval(()=>wss.clients.forEach(w=>{if(!w.alive)return w.terminate();w.alive=false;w.ping()}),30000);
srv.listen(process.env.PORT||3000,()=>console.log('Biliard server on',process.env.PORT||3000));
