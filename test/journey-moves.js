const assert=require('assert'),fs=require('fs'),vm=require('vm'),S=require('../src/shogi.js');
const context={Shogi:S,window:{}};vm.createContext(context);vm.runInContext(fs.readFileSync('www/js/journey.js','utf8'),context);
for(const t of context.window.Journey.tasks){
  const p=S.emptyPos();t.cells.forEach(([sq,v])=>p.b[sq]=v);
  assert(!S.inCheck(p,0),'starting king in check');
  const m=S.legal(p).find(m=>m.from===t.from&&m.to===t.to&&(!t.promote||m.pr));
  assert(m,'missing legal move: '+t.skill);
  if(t.mate)assert(S.isMate(S.play(p,m)),t.skill+' must be mate');
}
console.log('ok journey: every guided move legal; final position is mate');
