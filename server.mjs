import {createServer} from 'node:http';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {stat,mkdir} from 'node:fs/promises';
import {dirname,resolve,sep,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {Chess} from './dist/chess.mjs';

const root=fileURLToPath(new URL('./dist',import.meta.url));
const database=resolve(process.env.ARENA_DATABASE??'data/rooms.sqlite');
await mkdir(dirname(database),{recursive:true});
const db=new DatabaseSync(database);
db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS rooms (id TEXT PRIMARY KEY, state TEXT NOT NULL)');
const find=db.prepare('SELECT state FROM rooms WHERE id=?');
const insert=db.prepare('INSERT INTO rooms VALUES (?,?)');
const update=db.prepare('UPDATE rooms SET state=? WHERE id=?');
const types={'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.txt':'text/plain; charset=utf-8','.svg':'image/svg+xml'};
const times=[0,3,5,10,15];
const other=color=>color==='w'?'b':'w';
const roomKey=()=>randomBytes(5).toString('hex').toUpperCase();
const token=()=>randomBytes(24).toString('hex');
function error(code,message){return Object.assign(new Error(message),{code});}
function auth(request,state){
  const value=request.headers.authorization?.match(/^Bearer ([a-f0-9]{48})$/)?.[1];
  for(const color of ['w','b'])if(value&&state.players[color]&&timingSafeEqual(Buffer.from(value),Buffer.from(state.players[color])))return color;
  throw error(403,'Xonaga kirish huquqi yo‘q.');
}
function transaction(action){
  db.exec('BEGIN IMMEDIATE');
  try{const result=action();db.exec('COMMIT');return result;}
  catch(e){db.exec('ROLLBACK');throw e;}
}
function gameFrom(state){
  const game=new Chess();
  for(const san of state.moves)game.move(san);
  return game;
}
function snapshot(state,game,side,now){
  return {side,moves:state.moves,version:state.version,ready:!!state.players.b,
    time:state.time,clock:state.clock,tick:state.tick,now,flag:state.flag??null,turn:game.turn()};
}
function json(response,code,value){
  response.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  response.end(JSON.stringify(value));
}
async function body(request){
  let data='';
  for await(const chunk of request){
    data+=chunk;
    if(data.length>4096)throw error(413,'So‘rov juda katta.');
  }
  try{return JSON.parse(data||'{}')??{};}catch{throw error(400,'So‘rov formati noto‘g‘ri.');}
}
function flagTime(state,game,now){
  if(!state.tick||state.flag||game.isGameOver())return false;
  const side=game.turn();
  if(now-state.tick<state.clock[side])return false;
  state.clock[side]=0;
  state.flag=side;
  state.tick=null;
  state.version++;
  return true;
}
function room(request,id,action,data){
  return transaction(()=>{
    const row=find.get(id);
    if(!row)throw error(404,'Xona topilmadi.');
    const state=JSON.parse(row.state);
    const game=gameFrom(state);
    const now=Date.now();
    if(action==='join'){
      if(state.players.b)throw error(409,'Xona to‘lgan.');
      const key=token();
      state.players.b=key;
      state.version++;
      if(state.time)state.tick=now;
      update.run(JSON.stringify(state),id);
      return {id,token:key,...snapshot(state,game,'b',now)};
    }
    const side=auth(request,state);
    let changed=flagTime(state,game,now);
    if(action==='move'&&!state.flag&&!game.isGameOver()){
      if(!state.players.b||game.turn()!==side||data.version!==state.version)throw error(409,'Navbat yoki doska holati o‘zgargan.');
      if(!/^[a-h][1-8]$/.test(data.from)||!/^[a-h][1-8]$/.test(data.to)||
        (data.promotion!=null&&!['q','r','b','n'].includes(data.promotion)))throw error(400,'Yurish formati noto‘g‘ri.');
      let move;
      try{move=game.move({from:data.from,to:data.to,promotion:data.promotion});}
      catch{throw error(400,'Bu yurishga ruxsat berilmaydi.');}
      state.moves.push(move.san);
      if(state.tick)state.clock[side]-=now-state.tick;
      state.tick=state.time&&!game.isGameOver()?now:null;
      state.version++;
      changed=true;
    }
    if(changed)update.run(JSON.stringify(state),id);
    return snapshot(state,game,side,now);
  });
}
const server=createServer(async(request,response)=>{
  try{
    const url=new URL(request.url,'http://localhost');
    if(url.pathname.startsWith('/api/')){
      if(request.method==='POST'&&url.pathname==='/api/rooms'){
        const {time}=await body(request);
        if(!times.includes(time))throw error(400,'Soat variantini tanlang.');
        const key=token();
        const now=Date.now();
        const id=roomKey();
        const state={players:{w:key,b:null},moves:[],version:0,time,clock:{w:time*60000,b:time*60000},tick:null,flag:null};
        insert.run(id,JSON.stringify(state));
        return json(response,201,{id,token:key,...snapshot(state,new Chess(),'w',now)});
      }
      const route=url.pathname.match(/^\/api\/rooms\/([A-F0-9]{10})(?:\/(join|move))?$/);
      if(route&&((request.method==='GET'&&!route[2])||(request.method==='POST'&&route[2]))){
        return json(response,200,room(request,route[1],route[2],route[2]==='move'?await body(request):{}));
      }
      throw error(404,'Manzil topilmadi.');
    }
    if(!['GET','HEAD'].includes(request.method))throw error(405,'So‘rov turi qo‘llanmaydi.');
    const file=resolve(root,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));
    if(!file.startsWith(root+sep)||!types[extname(file)])throw error(404,'Fayl topilmadi.');
    const info=await stat(file).catch(()=>null);
    if(!info?.isFile())throw error(404,'Fayl topilmadi.');
    response.writeHead(200,{'Content-Type':types[extname(file)],'Content-Length':info.size,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'});
    if(request.method==='HEAD')response.end();
    else createReadStream(file).on('error',()=>response.destroy()).pipe(response);
  }catch(e){
    const code=Number.isInteger(e.code)?e.code:500;
    if(code===500)console.error(e);
    if(!response.headersSent)json(response,code,{error:code===500?'Serverda xatolik yuz berdi.':e.message});
    else response.destroy();
  }
});
server.listen(Number(process.env.PORT??3000),process.env.HOST??'0.0.0.0',()=>console.log('Shaxmat Arena port',server.address().port));
