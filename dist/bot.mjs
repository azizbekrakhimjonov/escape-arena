import {analyze} from './engine.mjs';
self.onmessage=({data:{fen,level}})=>self.postMessage(analyze(fen,level));
