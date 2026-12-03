import { currentPieceSkin } from "./piece-skins.mjs";
import * as T from './three.mjs';
import { RoomEnvironment } from './room.mjs';
import { mergeGeometries } from './geometry.mjs';

const shapes = {
  p:[[.30,0],[.32,.05],[.29,.11],[.24,.14],[.20,.27],[.18,.39],[.23,.44],[.22,.49]],
  r:[[.35,0],[.36,.06],[.31,.13],[.26,.16],[.239,.22],[.216,.465],[.23,.49],[.287,.52],[.319,.56],[.319,.611],[.238,.611],[.228,.552],[0,.552]],
  n:[[.34,0],[.35,.06],[.30,.13],[.25,.18],[.24,.32],[.19,.39],[0,.39]],
  b:[[.34,0],[.35,.06],[.31,.13],[.23,.17],[.16,.43],[.25,.48],[.25,.53],[.14,.56],[0,.56]],
  q:[[.36,0],[.37,.06],[.31,.13],[.23,.17],[.16,.50],[.27,.61],[.30,.76],[.23,.76],[.20,.65],[0,.65]],
  k:[[.36,0],[.37,.06],[.32,.13],[.25,.18],[.18,.51],[.27,.61],[.30,.67],[.23,.72],[.13,.74],[0,.74]],
};
const heightScale={p:1.30,r:1.62,n:1.32,b:1.46,q:1.48,k:1.55};
const icons = {
  p: `
    <path fill="url(#metal)" d="M23 45q7-5 9-15h8q2 10 9 15l2 9H21z"/>
    <path fill="url(#rim)" d="M27 29q9 3 18 0v4q-9 5-18 0z"/>
    <circle fill="url(#metal)" cx="36" cy="21" r="9"/>
    <path class="engraving" d="M31 21q1-5 6-5M27 47q9 3 18 0"/>
    <path class="gem" d="m36 11 3 3-3 4-3-4z"/>`,
  r: `
    <path fill="url(#metal)" d="M22 16h7v6h4v-6h6v6h4v-6h7v13l-6 6 3 18H25l3-18-6-6z"/>
    <path fill="url(#rim)" d="M22 27h28v3l-6 4H28l-6-4z"/>
    <path class="gem" d="M32 50V40q0-3 4-5 4 2 4 5v10z"/>
    <path class="engraving" d="M25 20h2m8 0h2m8 0h2M26 47h4m12 0h4"/>`,
  n: `
    <path fill="url(#metal)" d="M23 54q0-13 13-23l-8 4-9-3q-1-2 1-5l9-10 7-3-1-8 6 5 5-4 1 9q13 9 11 22l-5 16z"/>
    <path fill="url(#rim)" d="M45 16q16 7 13 22l-5 16h-6q9-23-5-35z"/>
    <path class="engraving" d="M49 24q6 8 4 17m-3 4-2 5M22 30l5-2m5 15q2-4 7-8"/>
    <circle class="gem" cx="36" cy="22" r="2.6"/>`,
  b: `
    <path fill="url(#metal)" d="M25 54q1-6 6-12l2-8q-8-3-8-10 0-6 11-15 11 9 11 15 0 7-8 10l2 8q5 6 6 12z"/>
    <path fill="url(#rim)" d="M26 31q10 5 20 0l-2 6q-8 4-16 0z"/>
    <path class="engraving" d="m39 17-5 10M30 48q6 3 12 0"/>
    <path class="gem" d="m36 7 3.5 4-3.5 4-3.5-4z"/>`,
  q: `
    <path fill="url(#metal)" d="M25 54q2-9 4-13L21 19l10 8 5-13 5 13 10-8-8 22 4 13z"/>
    <path fill="url(#rim)" d="m21 22 10 8 5-12 5 12 10-8-6 16q-9-4-18 0z"/>
    <circle class="gem" cx="21" cy="19" r="3.5"/><circle class="gem" cx="36" cy="13" r="4"/><circle class="gem" cx="51" cy="19" r="3.5"/>
    <path class="gem" d="m36 27 4 5-4 5-4-5z"/>
    <path class="engraving" d="M30 44q6-2 12 0"/>`,
  k: `
    <path fill="url(#rim)" d="M34 8h4v4h4v4h-4v5h-4v-5h-4v-4h4z"/>
    <path fill="url(#metal)" d="M25 54q3-7 4-13l-5-9-4-10 8 5q0-10 8-9 8-1 8 9l8-5-4 10-5 9q1 6 4 13z"/>
    <path fill="url(#rim)" d="m21 23 8 6 7-6 7 6 8-6-4 13q-11-4-22 0zM28 39q8-3 16 0l-1 4q-7-2-14 0z"/>
    <path class="gem" d="m36 25 4 5-4 5-4-5z"/>
    <path class="engraving" d="M30 49q6-3 12 0"/>`
};

const piecePalettes={
  w:{edge:'#563518',light:'#fff3bb',mid:'#d9a34b',shade:'#9a662c',rim:'#f2cf78',gem:'#a43838'},
  b:{edge:'#201521',light:'#727084',mid:'#3f3547',shade:'#211d2b',rim:'#d09b61',gem:'#377569'}
};

export function pieceIcon(piece){
  const skin=currentPieceSkin();
  const tone=skin[piece.color];
  const palette=skin.index===0?piecePalettes[piece.color]:{edge:piece.color==='w'?'#56616b':'#17151e',light:piece.color==='w'?'#ffffff':(skin.darkTrim),mid:tone,shade:tone,rim:piece.color==='w'?skin.trim:skin.darkTrim,gem:skin.gem};
  const {edge,light,mid,shade,rim,gem}=palette;
  const art=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72">
    <defs>
      <linearGradient id="metal" x2="80%" y2="85%">
        <stop stop-color="${light}"/><stop offset=".5" stop-color="${mid}"/><stop offset="1" stop-color="${shade}"/>
      </linearGradient>
      <linearGradient id="rim" x2="100%" y2="70%">
        <stop stop-color="${rim}"/><stop offset=".53" stop-color="#fff0b1"/><stop offset="1" stop-color="${rim}"/>
      </linearGradient>
    </defs>
    <style>
      .engraving{fill:none;stroke:${rim};stroke-width:1.3;opacity:.93}
      .gem{fill:${gem};stroke:${rim};stroke-width:1.2}
    </style>
    <ellipse cx="36" cy="66" rx="24" ry="3" fill="#141713" opacity=".34"/>
    <g stroke="${edge}" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round">
      ${icons[piece.type]}
      <path fill="url(#rim)" d="M22 52h28l3 5H19z"/>
      <path fill="url(#metal)" d="M19 57h34l4 7H15z"/>
      <path class="engraving" d="M21 61h8m14 0h8"/>
      <path class="gem" d="m36 57 4 3.5-4 3.5-4-3.5z"/>
    </g>
  </svg>`;
  return 'data:image/svg+xml,'+encodeURIComponent(art);
}

export function createView(host,onSquare){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.12;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  host.append(renderer.domElement);
  const scene=new T.Scene();
  const studio=new RoomEnvironment();
  const pmrem=new T.PMREMGenerator(renderer);
  scene.environment=pmrem.fromScene(studio,.05).texture;
  studio.dispose();
  pmrem.dispose();
  const camera=new T.PerspectiveCamera(37,1,.1,100);
  const focus=new T.Vector3(0,.18,0);
  const defaults={azimuth:-.11,elevation:.72,zoom:1};
  const orbit={...defaults};
  let facing='w';
  scene.add(new T.HemisphereLight(0xfff5df,0x566959,1.25));
  const key=new T.DirectionalLight(0xffe0ad,2.7);
  key.position.set(-4,9,4);
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6});
  key.shadow.normalBias=.025;
  scene.add(key);
  const rim=new T.DirectionalLight(0xb4d7ff,1.5);
  rim.position.set(4,5,-5);
  scene.add(rim);
  const shapeBox=new T.BoxGeometry(1,1,1);
  const base=new T.Mesh(shapeBox,new T.MeshStandardMaterial({color:0x293733,roughness:.38}));
  base.scale.set(8.52,.35,8.52);base.position.y=-.245;base.receiveShadow=true;scene.add(base);
  const boardTrim=new T.MeshStandardMaterial({color:0xbe8b43,metalness:.83,roughness:.30});
  const rimParts=[];
  for(const y of [-.12,-.35]){
    for(const side of [-1,1]){
      rimParts.push(new T.BoxGeometry(8.55,.028,.035).translate(0,y,side*4.263));
      rimParts.push(new T.BoxGeometry(.035,.028,8.55).translate(side*4.263,y,0));
    }
  }
  scene.add(new T.Mesh(mergeGeometries(rimParts),boardTrim));
  rimParts.forEach(part=>part.dispose());
  const tiles=[];
  const pieces=new T.Group();
  const labels=new T.Group();
  scene.add(pieces,labels);
  const markerGeo=new T.CylinderGeometry(.13,.13,.02,24);
  const markerMat=new T.MeshStandardMaterial({color:0x4b6330});
  const markers=[];
  for(let i=0;i<64;i++){
    const file=i%8,rank=Math.floor(i/8);
    const tile=new T.Mesh(shapeBox,new T.MeshStandardMaterial({roughness:.73}));
    tile.position.set(file-3.5,-.051,rank-3.5);
    tile.scale.set(1,.10,1);tile.receiveShadow=true;
    tile.userData.sq='abcdefgh'[file]+(8-rank);
    scene.add(tile);tiles.push(tile);
    const dot=new T.Mesh(markerGeo,markerMat);
    dot.position.set(file-3.5,.017,rank-3.5);
    scene.add(dot);markers.push(dot);
  }
  for(let i=0;i<8;i++){
    for(const [value,x,z,turn] of [
      ['abcdefgh'[i],i-3.5,4.13,0],[8-i,-4.13,i-3.5,0],
      ['abcdefgh'[i],i-3.5,-4.13,Math.PI],[8-i,4.13,i-3.5,Math.PI]
    ]){
      const image=document.createElement('canvas');image.width=image.height=64;
      const pen=image.getContext('2d');pen.font='bold 40px system-ui';pen.textAlign='center';pen.textBaseline='middle';pen.fillStyle='#d2dfce';pen.fillText(value,32,34);
      const texture=new T.CanvasTexture(image);texture.colorSpace=T.SRGBColorSpace;
      const tag=new T.Mesh(new T.PlaneGeometry(.18,.18),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));
      tag.rotation.x=-Math.PI/2;tag.rotateZ(turn);tag.position.set(x,-.064,z);labels.add(tag);
    }
  }
  const materials={
    w:{
      body:new T.MeshStandardMaterial({color:0xe4aa3c,metalness:.86,roughness:.24}),
      trim:new T.MeshStandardMaterial({color:0xffd77c,metalness:.78,roughness:.26}),
      jewel:new T.MeshStandardMaterial({color:0x6b210f,metalness:.35,roughness:.22})
    },
    b:{
      body:new T.MeshStandardMaterial({color:0x222331,metalness:.65,roughness:.26}),
      trim:new T.MeshStandardMaterial({color:0xbb7540,metalness:.79,roughness:.28}),
      jewel:new T.MeshStandardMaterial({color:0x44645d,metalness:.35,roughness:.22})
    }
  };
  const sphere=new T.SphereGeometry(1,20,12);
  const horseProfile=new T.Shape();
  horseProfile.moveTo(-.22,0);
  horseProfile.bezierCurveTo(-.22,.17,-.105,.28,-.055,.394);
  horseProfile.quadraticCurveTo(-.13,.355,-.24,.345);
  horseProfile.quadraticCurveTo(-.315,.344,-.335,.417);
  horseProfile.quadraticCurveTo(-.275,.463,-.235,.535);
  horseProfile.quadraticCurveTo(-.185,.597,-.089,.611);
  horseProfile.lineTo(-.118,.707);
  horseProfile.quadraticCurveTo(-.067,.704,-.023,.639);
  horseProfile.lineTo(.026,.703);
  horseProfile.lineTo(.067,.627);
  horseProfile.bezierCurveTo(.234,.621,.304,.464,.296,.297);
  horseProfile.quadraticCurveTo(.298,.133,.227,0);
  horseProfile.closePath();
  const knight=new T.ExtrudeGeometry(horseProfile,{depth:.162,bevelEnabled:true,bevelSize:.029,
    bevelThickness:.036,bevelSegments:3,steps:1,curveSegments:12});
  knight.translate(0,0,-.081);
  function detailCurve(points,radius){
    const path=new T.CatmullRomCurve3(points.map(point=>new T.Vector3(...point)));
    return new T.TubeGeometry(path,14,radius,6);
  }
  function ring(radius,tube,y){
    return new T.TorusGeometry(radius,tube,8,40).rotateX(-Math.PI/2).translate(0,y,0);
  }
  function petalBorder(radius,y,count){
    return Array.from({length:count},(_,i)=>{
      const a=i*2*Math.PI/count;
      return new T.OctahedronGeometry(1).scale(.030,.056,.014)
        .rotateY(a).translate(Math.sin(a)*radius,y,Math.cos(a)*radius);
    });
  }
  function crown(radius,y,count,height){
    return Array.from({length:count},(_,i)=>{
      const a=i*2*Math.PI/count;
      const tilt=i%2===0?height:height*.72;
      return new T.ConeGeometry(.071,tilt,5).rotateZ(.24).rotateY(a)
        .translate(-Math.cos(a)*radius,y+tilt*.38,Math.sin(a)*radius);
    });
  }
  function merge(parts){
    const normalized=parts.map(part=>{
      const geo=part.index?part.toNonIndexed():part.clone();
      geo.deleteAttribute('uv');
      return geo;
    });
    const result=mergeGeometries(normalized);
    normalized.forEach(part=>part.dispose());
    return result;
  }
  function jewel(x,y,z,sx,sy,sz){
    return new T.IcosahedronGeometry(1,0).scale(sx,sy,sz).translate(x,y,z);
  }
  function buildModel(type){
    const points=shapes[type];
    const radius=points[0][0];
    const body=[new T.LatheGeometry([[0,0],...points,[0,points.at(-1)[1]]]
      .map(([r,y])=>new T.Vector2(r,y)),40)];
    const trim=[ring(radius-.01,.018,.038),ring(radius-.014,.018,.094),ring(radius-.085,.016,.153),
      ...petalBorder(radius-.026,.123,12)];
    const gems=[];
    switch(type){
      case 'p':
        body.push(sphere.clone().scale(.16,.17,.16).translate(0,.64,0));
        trim.push(ring(.207,.018,.466),ring(.12,.013,.74));
        gems.push(jewel(0,.808,0,.054,.057,.054));
        break;
      case 'r': {
        trim.push(ring(.248,.018,.196),ring(.278,.015,.521),ring(.315,.019,.571));
        const battlement=new T.Shape();
        battlement.moveTo(-.079,.593);
        battlement.lineTo(-.079,.713);
        battlement.lineTo(-.062,.747);
        battlement.lineTo(.062,.747);
        battlement.lineTo(.079,.713);
        battlement.lineTo(.079,.593);
        battlement.closePath();
        const merlon=new T.ExtrudeGeometry(battlement,{depth:.073,bevelEnabled:true,
          bevelSize:.009,bevelThickness:.009,bevelSegments:2,steps:1});
        merlon.translate(0,0,.23);
        const arch=new T.Shape();
        arch.moveTo(-.043,.251);
        arch.lineTo(-.043,.391);
        arch.quadraticCurveTo(-.043,.426,0,.439);
        arch.quadraticCurveTo(.043,.426,.043,.391);
        arch.lineTo(.043,.251);
        arch.closePath();
        const windowPanel=new T.ExtrudeGeometry(arch,{depth:.011,bevelEnabled:false,curveSegments:8});
        windowPanel.translate(0,0,.235);
        const frame=detailCurve([[-.051,.25,.248],[-.051,.39,.248],[0,.45,.248],
          [.051,.39,.248],[.051,.25,.248]],.012);
        for(let i=0;i<8;i++){
          const angle=i*Math.PI/4;
          body.push(merlon.clone().rotateY(angle));
          trim.push(new T.BoxGeometry(.107,.018,.08).translate(0,.728,.266).rotateY(angle));
          if(i%2===0){
            trim.push(frame.clone().rotateY(angle));
            trim.push(new T.BoxGeometry(.12,.023,.041).translate(0,.253,.243).rotateY(angle));
            gems.push(windowPanel.clone().rotateY(angle));
          }
        }
        merlon.dispose();
        frame.dispose();
        windowPanel.dispose();
        break;
      }
      case 'n':
        body.push(knight.clone().translate(0,.32,0));
        trim.push(ring(.204,.019,.315));
        for(const side of [-1,1]){
          const relief=side*.114;
          for(let i=0;i<5;i++){
            const y=.883-i*.078;
            const x=.133+Math.sin(i*.55)*.083;
            trim.push(detailCurve([[x-.064,y+.024,relief],[x+.026,y-.012,relief+side*.012],
              [x+.061,y-.072,relief]],.015));
          }
          trim.push(detailCurve([[-.208,.841,relief],[-.165,.868,relief+side*.014],
            [-.115,.859,relief]],.015));
          trim.push(detailCurve([[-.311,.711,relief],[-.265,.704,relief],[-.216,.726,relief]],.010));
          gems.push(jewel(-.164,.842,side*.123,.025,.020,.012),
            jewel(-.284,.748,side*.118,.018,.012,.010));
        }
        break;
      case 'b':
        body.push(sphere.clone().scale(.158,.192,.158).translate(0,.715,0));
        trim.push(ring(.231,.019,.513),ring(.155,.014,.703),...crown(.122,.798,6,.159));
        gems.push(jewel(0,.933,0,.058,.077,.058));
        break;
      case 'q':
        trim.push(ring(.271,.019,.626),ring(.279,.019,.739),...crown(.251,.757,8,.265));
        body.push(sphere.clone().scale(.123,.128,.123).translate(0,.836,0));
        gems.push(jewel(0,.979,0,.075,.093,.075));
        break;
      case 'k':
        trim.push(ring(.273,.024,.622),ring(.293,.018,.677),ring(.24,.022,.726));
        trim.push(...petalBorder(.297,.657,12));
        gems.push(sphere.clone().scale(.215,.112,.215).translate(0,.742,0));
        for(let i=0;i<4;i++){
          const a=i*Math.PI/2;
          const x=Math.cos(a),z=Math.sin(a);
          trim.push(detailCurve([[x*.227,.725,z*.227],[x*.205,.817,z*.205],
            [x*.111,.879,z*.111],[0,.91,0]],.024));
          gems.push(jewel(x*.294,.674,z*.294,.026,.037,.026));
        }
        trim.push(...crown(.216,.706,8,.15));
        trim.push(sphere.clone().scale(.062,.037,.056).translate(0,.914,0),
          new T.BoxGeometry(.054,.18,.056).translate(0,.966,0),
          new T.BoxGeometry(.171,.045,.056).translate(0,.958,0));
        break;
    }
    const layers=[body,trim,gems];
    const result=layers.map(parts=>parts.length?merge(parts):null);
    layers.flat().forEach(part=>part.dispose());
    return result;
  }
  const models=Object.fromEntries(Object.keys(shapes).map(type=>[type,buildModel(type)]));
  function model(piece,sq){
    const group=new T.Group();
    const palette=materials[piece.color];
    const tones=[palette.body,palette.trim,palette.jewel];
    models[piece.type].forEach((geometry,i)=>{
      if(!geometry)return;
      const mesh=new T.Mesh(geometry,tones[i]);
      mesh.castShadow=i!==2;
      mesh.receiveShadow=true;
      group.add(mesh);
    });
    if(piece.type==='n')group.rotation.y=piece.color==='w'?.24:Math.PI+.24;
    group.scale.y=heightScale[piece.type];
    group.userData.sq=sq;
    group.position.set('abcdefgh'.indexOf(sq[0])-3.5,0,4.5-Number(sq[1]));
    return group;
  }

  const cornerPoints=[{edge:4.35,y:-.42},{edge:4.35,y:0},{edge:3.91,y:1.78}]
    .flatMap(({edge,y})=>[-edge,edge].flatMap(x=>[-edge,edge]
      .map(z=>new T.Vector3(x,y,z).sub(focus))));
  const up=new T.Vector3(0,1,0);
  function render(){
    if(host.hidden||!host.clientWidth||!host.clientHeight)return;
    const w=host.clientWidth,h=host.clientHeight;
    camera.aspect=w/h;
    const cos=Math.cos(orbit.elevation);
    const direction=new T.Vector3(Math.sin(orbit.azimuth)*cos,Math.sin(orbit.elevation),Math.cos(orbit.azimuth)*cos);
    const right=new T.Vector3().crossVectors(up,direction).normalize();
    const top=new T.Vector3().crossVectors(direction,right);
    const vertical=Math.tan(T.MathUtils.degToRad(camera.fov/2))*.91;
    const horizontal=vertical*camera.aspect;
    const fit=Math.max(...cornerPoints.map(point=>point.dot(direction)+Math.max(
      Math.abs(point.dot(right))/horizontal,Math.abs(point.dot(top))/vertical
    )));
    camera.position.copy(focus).addScaledVector(direction,fit/orbit.zoom);
    camera.lookAt(focus);
    camera.updateProjectionMatrix();
    if(renderer.domElement.style.width!==w+'px'||renderer.domElement.style.height!==h+'px')renderer.setSize(w,h);
    renderer.render(scene,camera);
  }
  new ResizeObserver(render).observe(host);
  const canvas=renderer.domElement;
  const ray=new T.Raycaster();
  function selectSquare(e){
    const rect=canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),camera);
    const hit=ray.intersectObjects([...pieces.children,...tiles],true)[0]?.object;
    const sq=hit?.userData.sq||hit?.parent?.userData.sq;
    if(sq)onSquare(sq);
  }
  const pointers=new Map();
  let dragged=false;
  function distance(){
    const [a,b]=pointers.values();
    return Math.hypot(a.x-b.x,a.y-b.y);
  }
  const zoomBy=factor=>{orbit.zoom=T.MathUtils.clamp(orbit.zoom*factor,.7,1.34);};
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||pointers.size>=2)return;
    if(!pointers.size)dragged=false;
    if(pointers.size)dragged=true;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove',e=>{
    const previous=pointers.get(e.pointerId);
    if(!previous)return;
    const dx=e.clientX-previous.x,dy=e.clientY-previous.y;
    if(!dragged&&Math.hypot(dx,dy)<5)return;
    dragged=true;
    host.classList.add('dragging');
    const before=pointers.size===2?distance():0;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(before>0){
      zoomBy(distance()/before);
    }else{
      orbit.azimuth-=dx*.009;
      orbit.elevation=T.MathUtils.clamp(orbit.elevation+dy*.008,.29,1.50);
    }
    render();
  });
  function endPointer(e){
    if(!pointers.has(e.pointerId))return;
    pointers.delete(e.pointerId);
    if(!pointers.size){
      host.classList.remove('dragging');
      if(e.type==='pointerup'&&!dragged)selectSquare(e);
    }
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,endPointer);
  canvas.addEventListener('wheel',e=>{
    if(!e.deltaY)return;
    e.preventDefault();
    zoomBy(Math.exp(T.MathUtils.clamp(-e.deltaY*.0014,-.25,.25)));
    render();
  },{passive:false});
  let drawn='';
  return {
    setFacing(side){
      if(side===facing)return;
      facing=side;
      orbit.azimuth+=Math.PI;
    },
    resetCamera(){
      Object.assign(orbit,defaults);
      if(facing==='b')orbit.azimuth+=Math.PI;
      render();
    },
    update(board,theme,marks,targets,last,mistakes=[]){
      const skin=currentPieceSkin();
      for(const color of ['w','b']){
        const palette=materials[color];
        palette.body.color.set(skin[color]);
        palette.trim.color.set(color==='w'?skin.trim:skin.darkTrim);
        palette.jewel.color.set(skin.gem);
        palette.body.metalness=skin.metal;
        palette.body.roughness=skin.rough;
        palette.body.emissive.set(skin.index===4?skin[color]:'#000000');
        palette.body.emissiveIntensity=skin.index===4?.2:0;
      }
      const key=board.flat().map(p=>p?p.color+p.type:'-').join(',');
      if(drawn!==key){
        pieces.clear();
        for(const row of board)for(const p of row)if(p)pieces.add(model(p,p.square));
        drawn=key;
      }
      tiles.forEach((tile,i)=>{
        const sq=tile.userData.sq;
        const tone=new T.Color(theme[(i+Math.floor(i/8))%2]);
        if(last.includes(sq))tone.lerp(new T.Color('#acd46f'),.45);
        if(marks.includes(sq))tone.lerp(new T.Color('#ffd56a'),.75);
        if(mistakes.includes(sq))tone.set('#db4545');
        tile.material.color.copy(tone);
        markers[i].visible=targets.includes(sq);
      });
      render();
    }
  };
}
