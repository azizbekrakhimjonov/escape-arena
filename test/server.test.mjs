import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {replay,formatClock} from '../dist/session.mjs';
import {pieceSkins,setPieceSkin,currentPieceSkin} from '../dist/piece-skins.mjs';

async function start(database){
 const child=spawn(process.execPath,['server.mjs'],{cwd:new URL('..',import.meta.url),env:{...process.env,HOST:'127.0.0.1',PORT:'0',ARENA_DATABASE:database},stdio:['ignore','pipe','pipe']});
 const base=await new Promise((resolve,reject)=>{
  let output='', errors='';
  child.stderr.on('data',data=>{errors+=data;});
  child.stdout.on('data',data=>{output+=data;const port=output.match(/port (\d+)/);if(port)resolve('http://127.0.0.1:'+port[1]);});
  child.once('exit',code=>reject(new Error('Server exited: '+code+' '+errors)));
  child.once('error',reject);
 });
 return {base,async stop(){const exited=once(child,'exit');child.kill();await exited;}};
}
async function request(base,path,data,token){
 const response=await fetch(base+path,{method:data===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:data===undefined?undefined:JSON.stringify(data)});
 return {status:response.status,value:await response.json()};
}
test('online game validates turns, credentials, moves and preserves rooms after restart',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'escape-test-'));
 let server;
 try{
  const database=join(directory,'rooms.sqlite');server=await start(database);
  assert.equal((await fetch(server.base+'/')).status,200);
  assert.match((await fetch(server.base+'/piece-skins.mjs')).headers.get('content-type'),/javascript/);
  assert.equal((await request(server.base,'/api/rooms',{time:99})).status,400);
  const white=(await request(server.base,'/api/rooms',{time:0})).value;
  const path='/api/rooms/'+white.id;
  assert.equal((await request(server.base,path)).status,403);
  const black=(await request(server.base,path+'/join',{})).value;
  assert.equal((await request(server.base,path+'/join',{})).status,409);
  assert.equal((await request(server.base,path+'/move',{from:'e7',to:'e5',version:1},black.token)).status,409);
  assert.equal((await request(server.base,path+'/move',{from:'e2',to:'e5',version:1},white.token)).status,400);
  const move=await request(server.base,path+'/move',{from:'e2',to:'e4',version:1},white.token);
  assert.equal(move.status,200);assert.deepEqual(move.value.moves,['e4']);
  assert.equal((await request(server.base,path+'/move',{from:'e7',to:'e5',version:1},black.token)).status,409);
  const reply=await request(server.base,path+'/move',{from:'e7',to:'e5',version:move.value.version},black.token);
  assert.deepEqual(reply.value.moves,['e4','e5']);
  await server.stop();server=await start(database);
  assert.deepEqual((await request(server.base,path,undefined,white.token)).value.moves,['e4','e5']);
 }finally{if(server)await server.stop();await rm(directory,{recursive:true,force:true});}
});
test('checkmate, clocks and all six skins retain expected state',()=>{
 assert.equal(replay(['f3','e5','g4','Qh4#']).isCheckmate(),true);
 assert.equal(formatClock(60001),'01:01');assert.equal(formatClock(0),'00:00');
 assert.equal(pieceSkins.length,6);
 for(let i=0;i<pieceSkins.length;i++){setPieceSkin(i);assert.equal(currentPieceSkin().index,i);assert.notEqual(currentPieceSkin().w,currentPieceSkin().b);}
 setPieceSkin(-1);assert.equal(currentPieceSkin().index,0);
});
