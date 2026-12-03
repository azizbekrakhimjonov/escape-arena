import { pieceSkins, setPieceSkin } from "./piece-skins.mjs";
import {Chess} from './chess.mjs';
import {puzzles as matePuzzles} from './puzzles.mjs';
import {tactics} from './tactics.mjs';
import {api,clockAt,formatClock,fromUci,replay,uci} from './session.mjs';
import {analyze,coord,defense,mateMoves} from './engine.mjs';
import {createView,pieceIcon} from './view.mjs';

const get=id=>document.getElementById(id);
const themes=[
  ['Zaytun','#d6dfb8','#63825f'],
  ['Okean','#cddfe3','#587d96'],
  ['Yong‘oq','#e6c8a1','#986044'],
  ['Binafsha','#dfd5ee','#806c9c'],
  ['Grafit','#d3d9db','#566169']
];
const names={p:'piyoda',n:'ot',b:'fil',r:'rux',q:'farzin',k:'shoh'};
const colors={w:'Oq',b:'Qora'};
function read(key,fallback){
  try{return JSON.parse(localStorage.getItem('arena-'+key))??fallback;}catch{return fallback;}
}
function save(key,value){
  try{localStorage.setItem('arena-'+key,JSON.stringify(value));}catch{/* Session still works. */}
}
const topics={fork:'Vilka',pin:'Bog‘lash',defensiveMove:'Himoya',hangingPiece:'Himoyasiz dona'};
const taskText={fork:'Bitta dona bilan bir vaqtning o‘zida ikki nishonga hujum qiling.',pin:'Raqib donasini bog‘lab, ustunlik oling.',defensiveMove:'Tahdidni qaytaradigan yurishni toping.',hangingPiece:'Himoyasiz donani topib, yuting.'};
const puzzles=[...matePuzzles,...tactics];
const solved=new Set(read('solved',[]));
let pieceSkin=read('piece-skin',0);
if(!pieceSkins[pieceSkin])pieceSkin=0;
setPieceSkin(pieceSkin);
let themeIndex=read('theme',0);
if(!themes[themeIndex])themeIndex=0;
let viewMode=read('view','3d')==='2d'?'2d':'3d';
let mode='play';
let index=0;
let game=new Chess();
let selected=null;
let recommended=null;
let last=[];
let busy=false;
let revision=0;
let announcedResult="";
let worker;
let view;
let webglFailed=false;
let pendingPromotion=null;
let puzzleSide='w';
let remaining=1;
let tacticPly=0;
let puzzleComplete=false;
let mistakeSquares=[];
let puzzleChoices=[];
let local=read('local-game',null);
let credentials=read('room',null);
let remote=null;
let remoteReceipt=0;
let polling=false;
let roomActionPending=false;
const opposite=color=>color==='w'?'b':'w';
const timedModes=[0,3,5,10,15];
function blankLocal(){
  const time=Number(get('time').value);
  return {opponent:get('opponent').value,level:Number(get('level').value),time,
    moves:[],clock:{w:time*60000,b:time*60000},tick:null,flag:null,checkpoints:[]};
}
function storeLocal(){
  local.moves=game.history();
  local.level=Number(get('level').value);
  save('local-game',local);
}
function loadLocal(){
  if(!local){local=blankLocal();return new Chess();}
  try{
    if(!timedModes.includes(local.time)||!['bot','local'].includes(local.opponent))throw new Error('Invalid saved game');
    const restored=replay(local.moves);
    for(const [id,value] of [['opponent',local.opponent],['time',local.time],['level',local.level]])get(id).value=String(value);
    get('difficulty').hidden=local.opponent!=='bot';
    return restored;
  }catch{local=blankLocal();return new Chess();}
}
function restoreLast(){
  const moves=game.history({verbose:true});
  const move=moves.at(-1);
  last=move?[move.from,move.to]:[];
}
function flag(){
  return mode==='play'?local?.flag:mode==='online'?remote?.flag:null;
}
function finished(){
  return game.isGameOver()||!!flag()||puzzleComplete;
}
function tickClock(){
  const state=mode==='play'?local:mode==='online'?remote:null;
  const now=mode==='online'&&state?state.now+Math.max(0,performance.now()-remoteReceipt):Date.now();
  const run=state?.tick!=null&&!finished();
  for(const [side,id] of [['w','whiteClock'],['b','blackClock']]){
    const cell=get(id);
    cell.hidden=!state?.time;
    if(cell.hidden)continue;
    const active=run&&game.turn()===side;
    const left=clockAt(state.clock,active?state.tick:null,side,now);
    const label=formatClock(left);
    if(cell.textContent!==label)cell.textContent=label;
    cell.classList.toggle('running',active);
    if(mode==='play'&&active&&!left){
      state.flag=side;state.tick=null;state.clock[side]=0;
      revision++;worker?.terminate();worker=null;busy=false;
      if(get('promotion').open)get('promotion').close();
      storeLocal();status(playStatus());render();return;
    }
  }
}
function canPlayOnline(){
  return remote?.ready&&remote.side===game.turn()&&!roomActionPending;
}
function currentPuzzleMoves(){
  const puzzle=puzzles[index];
  if(puzzleComplete)return [];
  if(!puzzle.line)return mateMoves(game,remaining);
  return game.moves({verbose:true}).filter(move=>uci(move)===puzzle.line[tacticPly]);
}

const tiles=Array.from({length:64},(_,i)=>{
  const square=coord(i);
  const tile=document.createElement('button');
  tile.type='button';
  tile.className='square';
  tile.tabIndex=i===0?0:-1;
  tile.dataset.square=square;
  tile.addEventListener('click',e=>{
    if(e.detail)tile.blur();
    choose(tile.dataset.square);
  });
  tile.addEventListener('keydown',e=>{
    const shifts={ArrowLeft:-1,ArrowRight:1,ArrowUp:-8,ArrowDown:8};
    if(!(e.key in shifts))return;
    e.preventDefault();
    const next=i+shifts[e.key];
    if(next<0||next>=64||((e.key==='ArrowLeft'||e.key==='ArrowRight')&&Math.floor(i/8)!==Math.floor(next/8)))return;
    tile.tabIndex=-1;
    tiles[next].tabIndex=0;
    tiles[next].focus();
  });
  get('board').append(tile);
  return tile;
});

pieceSkins.forEach((skin,index)=>{
  const button=document.createElement('button');
  button.type='button';button.className='piece-skin';
  button.setAttribute('aria-label',skin.name);
  button.setAttribute('aria-pressed',index===pieceSkin);
  button.innerHTML=`<span class="skin-preview" aria-hidden="true"><span style="color:${skin.w}">♞</span><span style="color:${skin.b};-webkit-text-stroke:1px ${skin.darkTrim}">♞</span></span><span>${skin.name}</span>`;
  button.onclick=()=>{
    pieceSkin=index;setPieceSkin(index);save('piece-skin',index);
    [...get('pieceSkins').children].forEach((item,i)=>item.setAttribute('aria-pressed',i===index));
    render();
  };
  get('pieceSkins').append(button);
});
themes.forEach(([name,a,b],i)=>{
  const button=document.createElement('button');
  button.type='button';button.className='swatch';button.title=name;
  button.setAttribute('aria-label',name);
  button.style.setProperty('--a',a);button.style.setProperty('--b',b);
  button.onclick=()=>{themeIndex=i;save('theme',i);render();};
  get('themes').append(button);
});
get('progressBar').max=puzzles.length;
function filterPuzzles(){
  const theme=get('puzzleTheme').value;
  puzzleChoices=puzzles.flatMap((puzzle,i)=>theme==='all'||(puzzle.theme??'mate')===theme?[i]:[]);
  get('puzzleIndex').replaceChildren();
  for(const i of puzzleChoices){
    const {theme,depth}=puzzles[i];
    get('puzzleIndex').add(new Option(`${i+1} · ${theme?topics[theme]:depth+' yurishda mat'}`,i));
  }
  if(!puzzleChoices.includes(index))index=puzzleChoices[0];
  get('puzzleIndex').value=String(index);
}
filterPuzzles();

function status(message){
  get('status').textContent=message;
  get('arenaStatus').textContent=message;
}
function playStatus(){
  if(flag()){
    const winner=opposite(flag());
    const hasMaterial=game.board().some(row=>row.some(piece=>piece?.color===winner&&piece.type!=='k'));
    return `${colors[flag()]} donalarning vaqti tugadi. ${hasMaterial?colors[winner]+' donalar g‘olib.':'Raqibda faqat shoh qolgani uchun durang.'}`;
  }
  if(game.isCheckmate())return `Mat! ${colors[game.turn()==='w'?'b':'w']} donalar g‘alaba qozondi.`;
  if(game.isStalemate())return 'Pat. O‘yin durang tugadi.';
  if(game.isDraw())return 'O‘yin durang tugadi.';
  return `${colors[game.turn()]} donalar yuradi.${game.isCheck()?' Shoh ostida!':''}`;
}
function press(id,active){
  get(id).classList.toggle('active',active);
  get(id).setAttribute('aria-pressed',active);
}

function render(){
  const theme=themes[themeIndex];
  const marks=recommended?[recommended.from,recommended.to]:selected?[selected]:[];
  const targets=selected?[...new Set(game.moves({square:selected,verbose:true}).map(m=>m.to))]:[];
  const board=game.board();
  const flipped=mode==='online'&&remote?.side==='b';
  const panelBefore=flipped?get('whiteName').closest('.player'):get('blackName').closest('.player');
  const panelAfter=flipped?get('blackName').closest('.player'):get('whiteName').closest('.player');
  if(get('stage').previousElementSibling!==panelBefore){
    get('arena').insertBefore(panelBefore,get('stage'));
    get('arena').insertBefore(panelAfter,get('promotion'));
    panelBefore.classList.remove('bottom');
    panelAfter.classList.add('bottom');
  }
  const squares=board.flat();
  tiles.forEach((cell,i)=>{
    const position=flipped?63-i:i;
    const square=coord(position);
    const piece=squares[position];
    cell.dataset.square=square;
    cell.style.setProperty('--tile',theme[1+(i+Math.floor(i/8))%2]);
    cell.style.filter=last.includes(square)?'saturate(1.35) brightness(1.14)':'';
    cell.classList.toggle('mark',marks.includes(square));
    cell.classList.toggle('target',targets.includes(square));
    cell.classList.toggle('mistake',mistakeSquares.includes(square));
    cell.setAttribute('aria-label',piece?`${square}, ${colors[piece.color].toLowerCase()} ${names[piece.type]}`:square);
    cell.style.color=(i+Math.floor(i/8))%2?'#fff':'#273528';
    cell.replaceChildren();
    if(piece){
      const img=document.createElement('img');img.src=pieceIcon(piece);img.alt='';cell.append(img);
    }
    if(i%8===0){const rank=document.createElement('span');rank.textContent=square[1];cell.append(rank);}
    if(i>=56){const file=document.createElement('b');file.textContent=square[0];cell.append(file);}
  });
  get('stage').classList.toggle('flat',viewMode==='2d');
  get('view3d').hidden=viewMode!=='3d';
  if(viewMode==='3d'){
    try{
      if(!view)view=createView(get('view3d'),choose);
      view.setFacing(flipped?'b':'w');
      view.update(board,theme.slice(1),marks,targets,last,mistakeSquares);
    }catch{
      webglFailed=true;viewMode='2d';render();
      status('Qurilmada 3D ishlamadi. Doska 2D ko‘rinishda ochildi.');
      return;
    }
  }
  press('mode3d',viewMode==='3d');press('mode2d',viewMode==='2d');
  get('mode3d').disabled=webglFailed;
  get('arenaView').disabled=webglFailed;
  get('arenaView').textContent=viewMode==='3d'?'2D':'3D';
  get('arenaView').setAttribute('aria-label',viewMode==='3d'?'2D ko‘rinishga o‘tish':'3D ko‘rinishga o‘tish');
  get('resetAngle').hidden=viewMode!=='3d';
  get('cameraHelp').hidden=viewMode!=='3d'||fullscreenActive();
  get('themeName').textContent=theme[0];
  [...get('themes').children].forEach((el,i)=>el.setAttribute('aria-pressed',i===themeIndex));
  get('blackTurn').hidden=game.turn()!=='b'||finished();
  get('whiteTurn').hidden=game.turn()!=='w'||finished();
  get('blackName').textContent=mode==='online'?(remote?.side==='b'?'Siz':'Raqib'):mode==='puzzle'?(puzzleSide==='b'?'Siz':'Raqib'):get('opponent').value==='bot'?'Bot':'2-o‘yinchi';
  get('whiteName').textContent=mode==='online'?(remote?.side==='w'?'Siz':'Raqib'):mode==='puzzle'?(puzzleSide==='w'?'Siz':'Raqib'):get('opponent').value==='bot'?'Siz':'1-o‘yinchi';
  get('arenaHint').disabled=get('hint').disabled=busy||finished()||mode==='online';
  get('arenaUndo').disabled=get('undo').disabled=busy||mode!=='play'||!local?.checkpoints?.length;
  get('roomEntry').hidden=!!credentials;
  get('roomDetails').hidden=!credentials;
  get('roomId').textContent=credentials?.id??'';
  tickClock();
  const history=get('history');
  history.replaceChildren();
  const moves=game.history({verbose:true});
  if(!moves.length)history.textContent='Yurishlar shu yerda ko‘rinadi.';
  moves.forEach((move,i)=>{
    const entry=document.createElement('span');
    entry.textContent=(i===0||move.color==='w'?`${move.before.split(' ')[5]}${move.color==='b'?'…':'.'} `:'')+move.san;
    history.append(entry);
  });
  history.scrollTop=history.scrollHeight;
  get('puzzleProgress').textContent=`${solved.size} / ${puzzles.length}`;
  get('progressBar').value=solved.size;
  announceResult();
}

function announceResult(){
  const mate=game.isCheckmate();
  const timeout=flag();
  const winner=mate?opposite(game.turn()):timeout?opposite(timeout):null;
  const won=!!winner&&(mate||game.board().some(row=>row.some(piece=>piece?.color===winner&&piece.type!=='k')));
  const solvedPuzzle=mode==='puzzle'&&puzzleComplete;
  if(mode==='puzzle'?!solvedPuzzle:!won){if(get('victory').open)get('victory').close();get('victory').hidden=true;announcedResult='';return;}
  const key=mode+game.fen()+String(timeout)+(mode==='puzzle'?index:'');
  if(announcedResult===key)return;
  announcedResult=key;
  get('victoryTitle').textContent=solvedPuzzle?'Masala yechildi!':mate?'Mot!':'G‘alaba!';
  get('puzzleNext').hidden=!solvedPuzzle;
  get('puzzleNext').textContent=puzzleChoices.indexOf(index)<puzzleChoices.length-1?'Keyingi masala →':'Ro‘yxatga qaytish';
  get('victoryText').textContent=solvedPuzzle?`${index+1}-masalani muvaffaqiyatli yechdingiz. Barakalla!`:`${colors[winner]} donalar g‘alaba qozondi. ${mate?'Chiroyli yakun!':'Raqibning vaqti tugadi.'}`;
  const confetti=get('confetti');confetti.replaceChildren();
  const palette=['#f8d77f','#a5d8ad','#ffffff','#63b9c5','#dfaa68'];
  for(let i=0;i<54;i++){
    const bit=document.createElement('i');
    bit.style.setProperty('--confetti-x',Math.random()*100+'%');
    bit.style.setProperty('--confetti-color',palette[i%palette.length]);
    bit.style.setProperty('--confetti-duration',3+Math.random()*3+'s');
    bit.style.setProperty('--confetti-delay',Math.random()*.9+'s');
    bit.style.setProperty('--confetti-drift',(Math.random()-.5)*200+'px');
    confetti.append(bit);
  }
  get('victory').hidden=false;
  if(!get('victory').open)get('victory').showModal();
  get('victoryClose').focus({preventScroll:true});
}
function dismissVictory(){get('victory').close();get('victory').hidden=true;get('fullscreen').focus({preventScroll:true});}
get('victoryClose').onclick=dismissVictory;
get('puzzleNext').onclick=()=>{
  dismissVictory();
  const next=puzzleChoices.indexOf(index)+1;
  if(mode==='puzzle'&&next<puzzleChoices.length){index=puzzleChoices[next];reset();}
};
get('victory').addEventListener('cancel',event=>{event.preventDefault();dismissVictory();});

function reset(preserve=false){
  revision++;
  worker?.terminate();worker=null;
  if(get('promotion').open)get('promotion').close();
  pendingPromotion=null;
  busy=false;selected=null;recommended=null;last=[];
  puzzleComplete=false;mistakeSquares=[];
  if(mode==='puzzle'){
    const puzzle=puzzles[index];
    game=new Chess(puzzle.fen);
    tacticPly=0;
    if(puzzle.line){apply(fromUci(puzzle.line[0]));tacticPly=1;}
    puzzleSide=game.turn();
    remaining=puzzle.depth;
    get('puzzleIndex').value=String(index);
    const position=puzzleChoices.indexOf(index);
    get('previous').disabled=position===0;
    get('next').disabled=position===puzzleChoices.length-1;
    const goal=puzzle.theme?taskText[puzzle.theme]:`${remaining} yurishda mat toping.`;
    status(`${colors[puzzleSide]} donalar yuradi. ${goal}`);
  }else if(mode==='online'){
    game=new Chess();
    remote=null;
    status(credentials?'Xonaga ulanmoqda…':'Xona yarating yoki do‘stingiz yuborgan kodni kiriting.');
    if(credentials)void pollRoom();
  }else{
    if(!preserve)local=blankLocal();
    game=loadLocal();
    restoreLast();
    storeLocal();
    status(playStatus());
  }
  render();
  if(mode==='play')botTurn();
}

function setMode(next){
  if(mode===next)return;
  mode=next;
  const puzzle=mode==='puzzle', online=mode==='online';
  press('play',mode==='play');press('puzzle',puzzle);press('online',online);
  get('settingsTitle').textContent=puzzle?'Masala tanlash':online?'Onlayn xona':'O‘yin sozlamalari';
  get('restart').textContent=puzzle?'Qayta urinish':'Yangi o‘yin';
  get('gameOptions').hidden=mode!=='play';
  get('puzzleOptions').hidden=!puzzle;
  get('onlineOptions').hidden=!online;
  get('restart').hidden=online;
  get('undo').hidden=mode!=='play';
  get('hint').hidden=online;
  get('arenaHint').hidden=online||!fullscreenActive();
  get('fullscreenTools').hidden=!fullscreenActive()||mode!=='play';
  reset(true);
}

function startSearch(level,callback){
  const generation=revision;
  const fen=game.fen();
  busy=true;
  render();
  function finish(result){
    if(generation!==revision)return;
    worker?.terminate();worker=null;
    busy=false;
    callback(result);
    render();
  }
  try{
    worker=new Worker(new URL('./bot.mjs',import.meta.url),{type:'module'});
    worker.onmessage=e=>finish(e.data);
    worker.onerror=()=>finish(analyze(fen,level));
    worker.postMessage({fen,level});
  }catch{
    setTimeout(()=>{if(generation===revision)finish(analyze(fen,level));},0);
  }
}
function apply(move){
  const played=game.move(move);
  last=[played.from,played.to];
  selected=null;recommended=null;
}

function applyLocal(move){
  const now=Date.now();
  const side=game.turn();
  if(local.tick!==null){
    const left=clockAt(local.clock,local.tick,side,now);
    if(!left){tickClock();return false;}
    local.clock[side]=left;
  }
  local.checkpoints.push({...local.clock});
  apply(move);
  local.tick=local.time&&!finished()?now:null;
  storeLocal();
  return true;
}

function botTurn(){
  if(mode!=='play'||local.opponent!=='bot'||game.turn()!=='b'||finished()||busy)return;
  status('Bot o‘ylayapti…');
  startSearch(Number(get('level').value),({san})=>{
    if(san)applyLocal(san);
    status(playStatus());
  });
}

function solvePuzzle(){
  puzzleComplete=true;
  solved.add(index);
  save('solved',[...solved]);
  status('To‘g‘ri! Masalani yechdingiz.');
  render();
}

function movePlayer(move){
  if(mode==='online'){void sendMove(move);return;}
  if(mode==='puzzle'){
    const puzzle=puzzles[index];
    if(!currentPuzzleMoves().some(candidate=>uci(candidate)===uci(move))){
      const generation=revision;
      const previousLast=[...last];
      game.move(move);
      mistakeSquares=[move.from,move.to];
      busy=true;selected=null;recommended=null;
      status('Noto‘g‘ri yurish. Dona avvalgi joyiga qaytadi.');
      render();
      setTimeout(()=>{
        if(generation!==revision)return;
        game.undo();last=previousLast;mistakeSquares=[];busy=false;
        status('Qayta urinib ko‘ring. To‘g‘ri yurishni toping.');
        render();
      },750);
      return;
    }
    apply(move);
    if(puzzle.line?tacticPly+1===puzzle.line.length:game.isCheckmate()){
      solvePuzzle();return;
    }
    if(puzzle.line)tacticPly++;
    else remaining--;
    busy=true;status('Raqib javob yurishini qiladi…');render();
    const generation=revision;
    setTimeout(()=>{
      if(generation!==revision)return;
      const reply=puzzle.line?fromUci(puzzle.line[tacticPly++]):defense(game);
      apply(reply);busy=false;
      if(puzzle.line&&tacticPly===puzzle.line.length){solvePuzzle();return;}
      status(puzzle.line?'Yechimni davom ettiring.':'Endi yakuniy mat yurishini toping.');
      render();
    },300);
    return;
  }
  if(!applyLocal(move))return;
  status(playStatus());
  if(local.opponent==='bot'&&game.turn()==='b'&&!finished())botTurn();
  else render();
}

function choose(square){
  if(busy||finished()||get('promotion').open)return;
  if(mode==='online'&&!canPlayOnline())return;
  if(mode==='play'&&get('opponent').value==='bot'&&game.turn()==='b')return;
  const candidates=selected?game.moves({square:selected,verbose:true}).filter(m=>m.to===square):[];
  if(candidates.length===1){movePlayer(candidates[0]);return;}
  if(candidates.length>1){
    pendingPromotion=candidates;
    const row=get('promotionOptions');
    row.replaceChildren();
    for(const item of pendingPromotion){
      const button=document.createElement('button');button.textContent=names[item.promotion];
      button.onclick=()=>{get('promotion').close();movePlayer(item);};
      row.append(button);
    }
    get('promotion').showModal();return;
  }
  const piece=game.get(square);
  const hintedPiece=recommended?.from===square;
  recommended=null;
  selected=piece&&piece.color===game.turn()&&(selected!==square||hintedPiece)?square:null;
  render();
}
function showHint(move,reply){
  if(!move){status(playStatus());return;}
  selected=move.from;recommended=move;
  let reason='Dona uchun faolroq katak ochiladi.';
  if(move.san.endsWith('#'))reason='Bu yurish mat qo‘yadi.';
  else if(move.captured)reason=`Raqibning ${names[move.captured]} donasini olasiz.`;
  else if(move.san.endsWith('+'))reason='Raqib shoh tahdidiga javob berishi kerak.';
  else if(game.isCheck())reason='Shohni hujumdan chiqaradi.';
  else if(move.san.startsWith('O-O'))reason='Shoh himoyaga o‘tadi va rux o‘yinga kiradi.';
  else if(move.promotion)reason=`Piyoda ${names[move.promotion]}ga aylanadi.`;
  else if(['d4','e4','d5','e5'].includes(move.to))reason='Markazdagi muhim katak egallanadi.';
  else if(mode==='puzzle')reason=taskText[puzzles[index].theme]??'Bu yurish mat kombinatsiyasini boshlaydi.';
  const response=reply?` Raqibning ehtimoliy javobi ${reply}.`:'';
  status(`${names[move.piece][0].toUpperCase()+names[move.piece].slice(1)} ${move.from} → ${move.to}. ${reason}${response}`);
  render();
}
get('promotion').addEventListener('close',()=>{pendingPromotion=null;});
get('hint').onclick=()=>{
  if(busy||finished()||mode==='online')return;
  if(mode==='puzzle'){showHint(currentPuzzleMoves()[0]);return;}
  status('Tavsiya hisoblanmoqda…');
  startSearch(5,({san,reply})=>showHint(game.moves({verbose:true}).find(move=>move.san===san),reply));
};
function newGame(){
  if(local.moves.length&&!finished()&&!window.confirm('Joriy partiya yakunlanadi. Yangi partiya boshlansinmi?'))return false;
  reset();
  return true;
}
get('opponent').onchange=()=>{
  if(!newGame())get('opponent').value=local.opponent;
  get('difficulty').hidden=get('opponent').value!=='bot';
};
get('time').onchange=()=>{if(!newGame())get('time').value=String(local.time);};
get('level').onchange=()=>storeLocal();
get('undo').onclick=()=>{
  if(mode!=='play'||!local.checkpoints.length)return;
  revision++;worker?.terminate();worker=null;busy=false;
  if(get('promotion').open)get('promotion').close();
  do{
    game.undo();
    local.clock=local.checkpoints.pop();
  }while(local.opponent==='bot'&&game.turn()==='b'&&local.checkpoints.length);
  local.flag=null;
  local.tick=local.time&&local.checkpoints.length?Date.now():null;
  selected=null;recommended=null;restoreLast();
  storeLocal();status(playStatus());render();
};
get('puzzleTheme').onchange=()=>{filterPuzzles();reset();};
get('puzzleIndex').onchange=e=>{index=Number(e.target.value);reset();};
get('previous').onclick=()=>{index=puzzleChoices[puzzleChoices.indexOf(index)-1];reset();};
get('next').onclick=()=>{index=puzzleChoices[puzzleChoices.indexOf(index)+1];reset();};
get('restart').onclick=()=>mode==='play'?newGame():reset();
get('play').onclick=()=>setMode('play');
get('puzzle').onclick=()=>setMode('puzzle');
get('online').onclick=()=>setMode('online');

function updateRoom(next){
  if(remote&&next.version<remote.version)return;
  const changed=!remote||next.version!==remote.version;
  remote=next;
  remoteReceipt=performance.now();
  if(changed){
    game=replay(next.moves);
    restoreLast();selected=null;recommended=null;
    if(get('promotion').open)get('promotion').close();
    render();
  }
  return true;
}
function roomStatus(){
  if(!remote?.ready)return 'Do‘stingizni kutyapmiz. Xona kodini unga yuboring.';
  return playStatus();
}
let connectionProblem=false;
async function pollRoom(){
  if(mode!=='online'||!credentials||polling||roomActionPending)return;
  polling=true;
  const current=credentials;
  try{
    const next=await api('/'+current.id,{token:current.token});
    if(mode!=='online'||credentials!==current)return;
    const changed=!remote||next.version!==remote.version;
    updateRoom(next);
    if(changed||connectionProblem)status(roomStatus());
    connectionProblem=false;
  }catch(error){
    if(mode==='online'&&credentials===current){
      connectionProblem=true;
      status(error.status?error.message:'Aloqa uzildi. Qayta ulanmoqda…');
    }
  }finally{polling=false;}
}
async function enterRoom(join){
  if(roomActionPending)return;
  const id=get('roomCode').value.trim().toUpperCase();
  if(join&&!/^[A-F0-9]{10}$/.test(id)){status('10 belgili xona kodini kiriting.');return;}
  roomActionPending=true;
  get('createRoom').disabled=true;get('joinRoom').disabled=true;
  status('Serverga ulanmoqda…');
  try{
    const {id:roomId,token,...state}=await api(join?'/'+id+'/join':'',{method:'POST',data:join?undefined:{time:Number(get('roomTime').value)}});
    credentials={id:roomId,token};save('room',credentials);
    if(mode==='online'){updateRoom(state);status(roomStatus());}
  }catch(error){
    if(mode==='online')status(error.message);
  }finally{
    roomActionPending=false;
    get('createRoom').disabled=false;get('joinRoom').disabled=false;
    if(mode==='online')render();
  }
}
async function sendMove(move){
  if(!canPlayOnline()||finished())return;
  const current=credentials;
  roomActionPending=true;
  try{
    const next=await api('/'+current.id+'/move',{method:'POST',token:current.token,
      data:{from:move.from,to:move.to,promotion:move.promotion,version:remote.version}});
    if(mode==='online'&&credentials===current){updateRoom(next);status(roomStatus());}
  }catch(error){
    if(mode==='online'&&credentials===current)status(error.message);
  }finally{roomActionPending=false;}
}
get('createRoom').onclick=()=>enterRoom(false);
get('joinRoom').onclick=()=>enterRoom(true);
get('roomCode').addEventListener('keydown',event=>{if(event.key==='Enter')void enterRoom(true);});
get('leaveRoom').onclick=()=>{credentials=null;save('room',null);reset();};
get('copyRoom').onclick=async()=>{
  try{await navigator.clipboard.writeText(credentials.id);status('Xona kodi nusxalandi.');}
  catch{status('Xona kodi '+credentials.id);}
};
if(typeof window!=='undefined'){
  setInterval(tickClock,200);
  setInterval(pollRoom,1000);
}
function setView(next){
  viewMode=next;
  save('view',next);
  render();
}
for(const next of ['2d','3d'])get('mode'+next).onclick=()=>setView(next);
get('arenaView').onclick=()=>setView(viewMode==='3d'?'2d':'3d');
get('resetAngle').onclick=()=>view?.resetCamera();
get('arenaHint').onclick=()=>get('hint').click();
get('arenaUndo').onclick=()=>get('undo').click();

const arena=get('arena');
function fullscreenActive(){
  return document.fullscreenElement===arena||arena.classList.contains('fullscreen-fallback');
}
function updateFullscreen(){
  const active=fullscreenActive();
  get('fullscreen').setAttribute('aria-pressed',active);
  get('fullscreenLabel').textContent=active?'To‘liq ekrandan chiqish':'To‘liq ekran';
  get('arenaHint').hidden=!active||mode==='online';
  get('fullscreenTools').hidden=!active||mode!=='play';
  get('arenaStatus').hidden=!active;
  get('cameraHelp').hidden=active||viewMode!=='3d';
}
function fallbackFullscreen(active){
  arena.classList.toggle('fullscreen-fallback',active);
  document.body.classList.toggle('arena-expanded',active);
  updateFullscreen();
}
get('fullscreen').onclick=async()=>{
  if(arena.classList.contains('fullscreen-fallback')){fallbackFullscreen(false);return;}
  if(document.fullscreenElement===arena){await document.exitFullscreen();return;}
  try{
    if(!arena.requestFullscreen)throw new Error('Fullscreen API unavailable');
    await arena.requestFullscreen();
  }catch{fallbackFullscreen(true);}
};
document.addEventListener('fullscreenchange',updateFullscreen);
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!get('promotion').open&&arena.classList.contains('fullscreen-fallback'))fallbackFullscreen(false);
});
reset(true);
