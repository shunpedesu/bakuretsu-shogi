const S=require('../src/shogi.js');const {list}=require('../data/tsume.json');
let bad=0;const cnt={};
const mates1=p=>S.legal(p).filter(m=>{const q=S.play(p,m);return S.inCheck(q,1)&&!S.hasLegal(q);});
for(const z of list){
  const p=S.fromSfen(z.s); cnt[z.n]=(cnt[z.n]||0)+1;
  if(S.inCheck(p,1)){bad++;continue;}
  if(z.n===1){const ms=mates1(p);if(ms.length!==1||S.moveUsi(ms[0])!==z.a)bad++;}
  else{
    if(mates1(p).length){bad++;continue;}
    const sols=S.legal(p).filter(m=>{const q=S.play(p,m);if(!S.inCheck(q,1))return false;const rs=S.legal(q);return rs.length&&rs.every(r=>mates1(S.play(q,r)).length>0);});
    if(sols.length!==1||S.moveUsi(sols[0])!==z.a)bad++;
  }
}
console.log('検算',cnt,'不正',bad);
