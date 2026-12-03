import {Chess} from './chess.mjs';
const values={p:100,n:315,b:335,r:510,q:950,k:0};
const files='abcdefgh';
const levels=[
  {depth:1,time:90,noise:155},
  {depth:2,time:150,noise:75},
  {depth:3,time:350,noise:20},
  {depth:5,time:850,noise:0},
  {depth:8,time:1800,noise:0}
];

const boardSquares=Array.from({length:64},(_,i)=>(i>>3)*16+(i&7));
const positionScores={w:[],b:[]};
for(const square of boardSquares){
  const x=square&7,y=square>>4;
  const center=7-Math.abs(x-3.5)-Math.abs(y-3.5);
  for(const color of ['w','b']){
    const advance=color==='w'?6-y:y-1;
    positionScores[color][square]={p:advance*9+center*4,n:center*12,b:center*8,r:advance*3,q:center*3,k:-center*7};
  }
}
function evaluate(game){
  let score=0,heavy=0,kingCenter=0;
  for(const square of boardSquares){
    const p=game._board[square];
    if(!p)continue;
    const position=positionScores[p.color][square][p.type];
    const sign=p.color==='w'?1:-1;
    score+=sign*(values[p.type]+position);
    if(p.type==='q'||p.type==='r')heavy++;
    if(p.type==='k')kingCenter-=sign*position;
  }
  if(heavy<3)score+=kingCenter*16/7;
  return game.turn()==='w'?score:-score;
}

function priority(move){
  return (move.promotion?values[move.promotion]+700:0)+(move.captured?10*values[move.captured]-values[move.piece]:0);
}

export function analyze(fen,level){
  const game=new Chess(fen);
  const {depth,time,noise}=levels[level-1];
  const stop=performance.now()+time;
  const timeout=Symbol();
  // chess.js 1.4.0 is vendored. Its internal move representation avoids SAN conversion at every node.
  const roots=game._moves().sort((a,b)=>priority(b)-priority(a));
  const variation=[];
  const cache=new Map();
  let nodes=0;
  function search(ply,alpha,beta,distance,quiet){
    if((++nodes&127)===0&&performance.now()>stop)throw timeout;
    variation[distance]=[];
    if(game.isDrawByFiftyMoves()||game.isInsufficientMaterial())return 0;
    const key=ply>0?game._hash:null;
    const old=key===null?null:cache.get(key);
    const initialAlpha=alpha;
    if(old&&old.depth>=ply&&(old.bound==='exact'||(old.bound==='low'&&old.score>=beta)||(old.bound==='high'&&old.score<=alpha))){
      variation[distance]=old.move?[old.move]:[];
      return old.score;
    }
    let moves=game._moves();
    const check=game.isCheck();
    if(!moves.length)return check?-100000+distance:0;
    if(ply<=0){
      const score=evaluate(game);
      if(quiet<=0)return score;
      if(!check){
        if(score>=beta)return score;
        alpha=Math.max(alpha,score);
        moves=moves.filter(move=>move.captured||move.promotion);
      }
    }
    const order=move=>(old?.move&&move.from===old.move.from&&move.to===old.move.to&&move.promotion===old.move.promotion?10000:0)+priority(move);
    moves.sort((a,b)=>order(b)-order(a));
    for(const move of moves){
      game._makeMove(move);
      const score=-search(ply-1,-beta,-alpha,distance+1,ply>0?quiet:quiet-1);
      game._undoMove();
      if(score>alpha){
        alpha=score;
        variation[distance]=[move,...variation[distance+1]];
      }
      if(alpha>=beta)break;
    }
    if(key!==null&&Math.abs(alpha)<99000&&(!old||old.depth<=ply)){
      cache.set(key,{depth:ply,score:alpha,bound:alpha<=initialAlpha?'high':alpha>=beta?'low':'exact',move:variation[distance][0]});
    }
    return alpha;
  }
  const candidates=roots.map(move=>({move,noise:(Math.random()-.5)*noise,score:0}));
  let best=roots[0];
  let reply=null;
  let completed=0;
  const quietDepth=level<3?0:3;
  for(let ply=1;ply<=depth;ply++){
    try{
      let alpha=-Infinity;
      for(const candidate of candidates){
        game._makeMove(candidate.move);
        candidate.score=-search(ply-1,-Infinity,noise?Infinity:-alpha,1,quietDepth)+candidate.noise;
        candidate.reply=variation[1][0];
        game._undoMove();
        alpha=Math.max(alpha,candidate.score);
      }
      candidates.sort((a,b)=>b.score-a.score);
      best=candidates[0]?.move;
      reply=candidates[0]?.reply;
      completed=ply;
      if(Math.abs(candidates[0]?.score)>99000)break;
    }catch(error){
      if(error!==timeout)throw error;
      while(game._undoMove()){}
      break;
    }
  }
  if(!best)return {};
  const san=game._moveToSan(best,roots);
  game._makeMove(best);
  const answer=reply?game._moveToSan(reply,game._moves()):null;
  return {san,reply:answer,depth:completed};
}

export const suggest=(fen,level)=>analyze(fen,level).san;

export function mateMoves(game,depth){
  const wins=[];
  for(const move of game.moves({verbose:true})){
    if(move.san.endsWith('#')){wins.push(move);continue;}
    if(depth===1)continue;
    game.move(move);
    if(!game.isGameOver()&&game.moves().every(san=>{
      game.move(san);
      const mate=game.moves().some(reply=>reply.endsWith('#'));
      game.undo();
      return mate;
    }))wins.push(move);
    game.undo();
  }
  return wins;
}

export function defense(game){
  return game.moves({verbose:true}).map(move=>{
    game.move(move);
    const count=game.moves().filter(san=>san.endsWith('#')).length;
    game.undo();
    return {move,count};
  }).sort((a,b)=>a.count-b.count)[0]?.move;
}

export const coord=i=>files[i%8]+(8-Math.floor(i/8));
