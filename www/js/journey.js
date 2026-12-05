/* Short, guided shogi experiences. All moves use the shared rule engine. */
(function () {
  'use strict';
  const S = Shogi, $ = s => document.querySelector(s);
  let host, board, picker, pos, task, selected = null, run = 0, solved = false, hinted = false, busy = false;
  const tasks = [
    { piece: 1, cells: [[49,1],[80,8],[0,-8]], from:49, to:40, text:'ぼくを、ひとつ前へ！', en:'Move me one square forward!', skill:'歩の一歩', hint:'歩をタップ → 光るマスをタップ。歩は前へ1マス進むよ。' },
    { piece: 9, cells: [[22,1],[80,8],[0,-8]], from:22, to:13, promote:true, text:'もう一歩で、ぼくが変身！', en:'One more step — watch me transform!', skill:'初めての成り', hint:'歩を前へ。敵陣で「成る」と、と金になるよ。' },
    { piece: 9, cells:[[0,-8],[20,5],[19,9],[80,8]], from:19, to:10, text:'今度は自分で！ 王の逃げ道をふさごう。', en:'Your turn! Close the king’s escape route.', skill:'と金で初めての詰み', hint:'と金をひとつ前へ。金と協力すると、王が逃げられなくなるよ！', mate:true },
    { piece:2, cells:[[58,2],[80,8],[0,-8]], from:58, to:22, text:'きょうの一直線勝負！ 奥の印まで走ろう。', en:'A straight-line challenge! Race to the marker.', skill:'香の一直線', hint:'香は前へ何マスでも。途中の駒は飛び越せないよ。' },
    { piece:3, cells:[[58,3],[49,1],[80,8],[0,-8]], from:58, to:39, text:'けいと、ぴょん！ 仲間を飛び越えよう。', en:'Hop with Kei! Jump over your friend.', skill:'桂のジャンプ', hint:'桂は前へ2マス、横へ1マス。仲間を飛び越せるよ。' },
    ...[
      [4,48,'銀の斜めステップ','銀はななめ前へ。'],[5,57,'金の横ステップ','金は真横にも進める。'],
      [6,28,'角の斜め滑空','角はななめへ何マスでも。'],[7,54,'飛車の横走り','飛車は縦横へ何マスでも。'],
      [13,57,'馬の横ステップ','馬は角の動きに、縦横1マスが加わる。'],[14,48,'龍の斜めステップ','龍は飛車の動きに、ななめ1マスが加わる。']
    ].map(([piece,to,skill,hint])=>({piece,cells:[[58,piece],[80,8],[0,-8]],from:58,to,skill,hint,text:skill+'！ 印のマスへ進もう。',en:'Try your new move! Reach the marker.'})),
    {piece:8,cells:[[58,8],[0,-8]],from:58,to:48,skill:'王の一歩',hint:'王はまわりの8方向へ1マスずつ。',text:'王と一歩。ななめ前へ進もう。',en:'Move your king one square diagonally.'}
  ];
  function setup(h) {
    host = h;
    board = new Board($('#journeyBoard'), { onSquare: async sq => { if (!busy && picker) await picker.tapSq(sq); if (!busy && !solved) draw(); } });
    $('#journeyHint').onclick = () => { if (!task || solved || busy) return; hinted=true; selected=task.from; picker.sel=null; $('#journeyMessage').textContent=english()?task.en:task.hint; draw(true); };
    $('#journeyNext').onclick = () => { if (solved) next(); };
    $('#journeyExit').onclick = () => { run++; busy=false; host.home(); };
    $('#journeyLanguage').onchange = e => { host.state().language=e.target.value; host.persist(); if(task) renderText(); };
  }
  const english = () => (window.I18N && I18N.lang === 'en') || host.state().language === 'en';
  function start(mode='adventure', t) {
    run++; busy=false; solved=false; hinted=false;
    const j=host.state(); j.mode=mode;
    if(mode==='adventure') { selected = null; task=tasks[Math.min(j.stage,2)]; hinted=j.stage<2; }
    else { const day=host.date(); const index=Array.from(day).reduce((a,c)=>a+c.charCodeAt(0),0)%3; task=t || host.dailyTask() || tasks[[0,3,4][index]]; }
    j.startedAt=Date.now();
    pos=task.note ? S.fromSfen(task.note.s) : S.emptyPos(); if(!task.note)task.cells.forEach(([sq,v])=>pos.b[sq]=v);
    picker=new Picker(board,()=>pos,commit);
    $('#journeyNext').hidden=true; $('#journeyHint').hidden=false;
    $('#journeyLanguage').value=j.language; host.show(); renderText(); draw(mode==='adventure' && j.stage<2);
  }
  function renderText() {
    const j=host.state();
    document.body.dataset.journeyLanguage=j.language;
    $('#journeyTitle').textContent=english()?(j.mode==='adventure'?'Fu’s first adventure':'Today’s little match'):(j.mode==='adventure'?'ふーと60秒冒険':'今日の一手・約30秒');
    $('#journeyCount').textContent=j.mode==='adventure' ? Math.min(j.stage+1,3)+' / 3' : (english()?'One move is enough':'1問だけでも、今日の一歩');
    $('#journeyMessage').textContent=english()?task.en:task.text;
    $('#journeyHint').textContent=english()?'Show a hint':'ヒント';
    $('#journeyExit').textContent=english()?'Save & home':'保存してホーム';
    $('#journeyGuide').textContent=english()?'Guided practice · tap a piece, then its destination. Red letters mean promoted pieces.':'誘導つきの練習対局。駒 → 行き先の順にタップ。赤い文字は成った駒。';
    const face=Chars.art(task.piece); $('#journeyFace').replaceChildren(); if(face) $('#journeyFace').appendChild(face);
  }
  function draw(help) {
    const st={ noHands:true, sel:picker.sel, targets:picker.targets(), marks: !task.mate ? {[task.to]:'q'} : {} };
    if(help || (host.state().mode==='adventure' && host.state().stage<2) || hinted) { st.marks={ [task.from]:'from',[task.to]:'ans' }; st.arrows=[{from:task.from,to:task.to}]; }
    board.render(pos,st);
  }
  async function commit(m) {
    const token=run;
    if(solved || busy) return;
    if(m.from!==task.from || m.to!==task.to || (task.promote&&!m.pr)) {
      $('#journeyMessage').textContent=english()?'Try again! Follow the arrow.':task.hint+' もう一度、その場で試そう。'; hinted=true; picker.sel=null; draw(true); FX.sfx('tap'); return;
    }
    busy=true; pos=S.play(pos,m); picker.lock=true;
    board.render(pos,{noHands:true,last:[m.from,m.to],arrive:m.to});
    const c=board.center(m.to); FX.sfx('good'); FX.soft(c.x,c.y);
    const word=task.mate?'詰み！':task.promote?'と金に覚醒！':task.piece===2?'一直線！':task.piece===3?'ぴょん！':'一歩、進めた！';
    if(!document.body.classList.contains('calm')) Chars.cutin(task.piece,word);
    solved=true; busy=false;
    const j=host.state(), id=j.mode==='adventure'?'adventure-'+j.stage:j.mode==='mini'?'mini-'+task.piece:'daily';
    const fresh=host.record(id,task.piece,task.skill);
    if(task.note) host.clearNote(task.note);
    j.lastDuration=Math.round((Date.now()-j.startedAt)/1000);
    if(j.mode==='adventure') j.stage=Math.min(3,j.stage+1);
    if(!hinted) j.lastIndependent=host.date();
    host.persist();
    if(token!==run)return;
    $('#journeyMessage').textContent=english()?'You did it! Your move is saved.':(hinted?'ヒントと一緒に、できた！':'自分で見つけた！')+' '+task.skill+'。'+(fresh?'今日の一歩を保存したよ。':'何度でも練習できるよ。');
    $('#journeyHint').hidden=true; $('#journeyNext').hidden=false;
    $('#journeyNext').textContent=english()?'Continue':j.mode==='adventure'&&j.stage<3?'つぎの一手へ':'できた！ ホームへ';
  }
  async function next() {
    const j=host.state();
    if(j.mode==='adventure'&&j.stage<3)return start('adventure');
    j.mode=''; host.persist(); host.home();
    if(j.stage===3&&!j.welcomed) { j.welcomed=true; host.persist(); await host.welcome(); }
  }
  window.Journey={setup,start,tasks};
})();
