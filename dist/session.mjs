import {Chess} from './chess.mjs';

export function replay(moves=[]){
  const board=new Chess();
  for(const san of moves)board.move(san);
  return board;
}

export function uci(move){
  return move.from+move.to+(move.promotion??'');
}

export function fromUci(move){
  return {from:move.slice(0,2),to:move.slice(2,4),promotion:move[4]};
}

export function clockAt(clock,tick,side,now){
  return Math.max(0,clock[side]-(tick===null?0:Math.max(0,now-tick)));
}

export function formatClock(ms){
  const seconds=Math.ceil(ms/1000);
  return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
}

export async function api(path,{method='GET',token,data}={}){
  const response=await fetch('./api/rooms'+path,{method,
    headers:{...(token?{Authorization:'Bearer '+token}:{}),...(data?{'Content-Type':'application/json'}:{})},
    body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(8000)});
  if(!(response.headers.get('content-type')??'').includes('application/json')){
    throw new Error('Onlayn rejim uchun o‘yin serverini ishga tushiring.');
  }
  const result=await response.json();
  if(!response.ok)throw Object.assign(new Error(result.error),{status:response.status});
  return result;
}
