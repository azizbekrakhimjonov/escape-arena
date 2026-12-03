export const pieceSkins = [
  {name:'Qirollik oltin',w:'#e4aa3c',b:'#222331',trim:'#ffd77c',darkTrim:'#bb7540',gem:'#a43838',metal:.86,rough:.24},
  {name:'Chinni',w:'#f8f4e8',b:'#292d36',trim:'#d4cbc0',darkTrim:'#858d9b',gem:'#858d9b',metal:.08,rough:.18},
  {name:'Muz va safir',w:'#b9efff',b:'#1645a3',trim:'#e8fbff',darkTrim:'#5cafff',gem:'#54d9f7',metal:.4,rough:.12},
  {name:'Yong‘oq yog‘och',w:'#d9a773',b:'#4b2718',trim:'#f4d1a1',darkTrim:'#98623e',gem:'#6e4125',metal:.02,rough:.78},
  {name:'Neon',w:'#76f9d2',b:'#7736c8',trim:'#cefff4',darkTrim:'#e27bff',gem:'#ff60e0',metal:.3,rough:.24},
  {name:'Kumush va grafit',w:'#d3dce5',b:'#333c46',trim:'#f4f8ff',darkTrim:'#95a8ba',gem:'#5c9cd4',metal:.95,rough:.19},
];
let activeSkin=0;
export function setPieceSkin(index){activeSkin=pieceSkins[index]?index:0;}
export function currentPieceSkin(){return {index:activeSkin,...pieceSkins[activeSkin]};}
