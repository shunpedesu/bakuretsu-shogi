const S=require('../src/shogi.js'),E=require('../src/engine.js');
// 1手詰を見つけるか
const {list}=require('../data/tsume.json');let ok=0,n=0;
for(const z of list.filter(z=>z.n===1).slice(0,60)){n++;const a=E.analyze(z.s,{depth:2,time:800});if(S.moveUsi(a.moves[0].m)===z.a)ok++;}
console.log('1手詰 正解',ok,'/',n);
let ok3=0,n3=0;for(const z of list.filter(z=>z.n===3).slice(0,30)){n3++;const a=E.analyze(z.s,{depth:3,time:1500});if(S.moveUsi(a.moves[0].m)===z.a)ok3++;}
console.log('3手詰 正解',ok3,'/',n3);
// 初期局面の速度
let t=Date.now();const a=E.analyze(S.START,{depth:3,time:3000});console.log('初期局面 depth',a.depth,Date.now()-t,'ms 最善',S.moveUsi(a.moves[0].m),a.moves[0].s);
// 駒得を取るか
const p='lnsgkgsnl/1r5b1/pppp1pppp/9/4p4/9/PPPPPPPPP/1B5R1/LNSGKGSNL b -'; // 5e歩をただで取れない
// レベル対戦
function game(la,lb){let p=S.fromSfen(S.START);for(let ply=0;ply<240;ply++){const lv=p.side===0?la:lb;const r=E.pickMove(S.toSfen(p),lv);if(!r)return p.side===0?'B':'A';p=S.play(p,r.m);}return 'draw';}
for(const [a,b] of [[0,8],[8,15]]){const res={A:0,B:0,draw:0};for(let i=0;i<2;i++){res[game(a,b)]++;const r=game(b,a);res[r==='A'?'B':r==='B'?'A':'draw']++;}console.log(E.LEVELS[a][0],'vs',E.LEVELS[b][0],res);}
