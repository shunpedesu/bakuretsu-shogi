/* 多言語表示。画面に出た日本語を、辞書（js/i18n-*.js）で各言語に置きかえる。
   app.js などのロジックには手を入れず、文字の表示だけを変える方式。
   ・言語は localStorage の bakusho-lang（なければ端末の言語。日本語以外ならその言語か英語）
   ・文字は MutationObserver で見張り、出てきたらすぐ置きかえる（描画前なのでちらつかない）
   ・辞書にない日本語は、文の断片（「あと」「マスあるぞ」など）をつないで訳す
   ・駒の字（.koma）は漢字のまま。段の漢数字は a〜i、棋譜は ☗P-7f の形にする
   ・訳がない文字は I18N.missing に記録（テスターモードで確認用）
   対応言語: ja, en, zh, ko, vi, fr, es, de */
(function () {
  'use strict';
  const KEY = 'bakusho-lang';
  const LANGS = ['ja', 'en', 'zh', 'ko', 'vi', 'fr', 'es', 'de'];
  const LANG_NAMES = { ja: '日本語', en: 'English', zh: '中文', ko: '한국어', vi: 'Tiếng Việt', fr: 'Français', es: 'Español', de: 'Deutsch' };
  /* 端末言語からアプリ言語を判定 */
  function detectLang() {
    const nav = (navigator.language || 'ja').toLowerCase();
    if (/^ja\b/.test(nav)) return 'ja';
    if (/^zh\b/.test(nav)) return 'zh';
    if (/^ko\b/.test(nav)) return 'ko';
    if (/^vi\b/.test(nav)) return 'vi';
    if (/^fr\b/.test(nav)) return 'fr';
    if (/^es\b/.test(nav)) return 'es';
    if (/^de\b/.test(nav)) return 'de';
    return 'en'; /* その他は英語フォールバック */
  }
  let lang = 'ja';
  try { lang = localStorage.getItem(KEY) || detectLang(); } catch (e) { }
  if (!LANGS.includes(lang)) lang = 'en';
  const JP = /[぀-ヿ㐀-鿿！-～「」『』（）。、・…]/;
  const HAS_KANA_KANJI = /[぀-ヿ㐀-鿿]/;
  const I18N_DICT = window.I18N_DICT || {};
  const DICT = (lang !== 'ja' && I18N_DICT[lang]) ? I18N_DICT[lang] : (I18N_DICT['en'] || window.I18N_EN || {});
  const missing = new Set();

  /* ---------- 棋譜：▲７六歩 → ☗P-7f ---------- */
  const PL = { '歩': 'P', '香': 'L', '桂': 'N', '銀': 'S', '金': 'G', '角': 'B', '飛': 'R', '玉': 'K', '王': 'K', 'と': '+P', '成香': '+L', '成桂': '+N', '成銀': '+S', '馬': '+B', '龍': '+R', '竜': '+R' };
  const RK = { '一': 'a', '二': 'b', '三': 'c', '四': 'd', '五': 'e', '六': 'f', '七': 'g', '八': 'h', '九': 'i' };
  const ZD = s => s.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
  const MV_SRC = '([▲△☗☖])?([１-９1-9])([一二三四五六七八九])(成香|成桂|成銀|歩|香|桂|銀|金|角|飛|玉|王|と|馬|龍|竜)(打|不成|成)?';
  const MV = new RegExp(MV_SRC, 'g');
  function mv(m0, mark, f, r, p, sfx) {
    const side = mark === '▲' || mark === '☗' ? '☗' : mark ? '☖' : '';
    return side + PL[p] + (sfx === '打' ? '*' : '-') + ZD(f) + RK[r] + (sfx === '成' ? '+' : sfx === '不成' ? '=' : '');
  }
  const notation = s => s.replace(MV, mv);
  /* 座標だけ（「２八」「３四に」）→ 2h */
  const SQ = /([１-９])([一二三四五六七八九])/g;

  /* ---------- 「次の一手」解説のひな形 ---------- */
  const PN = '成香|成桂|成銀|と金|飛車|歩|香|桂|銀|金|角|飛|玉|馬|龍|竜';
  const PE = { '成香': 'Promoted Lance', '成桂': 'Promoted Knight', '成銀': 'Promoted Silver', 'と金': 'Tokin', '飛車': 'Rook', '飛': 'Rook', '歩': 'Pawn', '香': 'Lance', '桂': 'Knight', '銀': 'Silver', '金': 'Gold', '角': 'Bishop', '玉': 'King', '馬': 'Horse', '龍': 'Dragon', '竜': 'Dragon' };
  /* 駒名・解説のひな形は言語ごと（英語以外は冠詞なし） */
  const PEL = {
    zh: { '成香': '成香', '成桂': '成桂', '成銀': '成银', 'と金': '成步', '飛車': '飞车', '飛': '飞车', '歩': '步兵', '香': '香车', '桂': '桂马', '銀': '银将', '金': '金将', '角': '角行', '玉': '玉将', '馬': '龙马', '龍': '龙王', '竜': '龙王' },
    ko: { '成香': '성향', '成桂': '성계', '成銀': '성은', 'と金': '토킨', '飛車': '비차', '飛': '비차', '歩': '보병', '香': '향차', '桂': '계마', '銀': '은장', '金': '금장', '角': '각행', '玉': '왕', '馬': '용마', '龍': '용왕', '竜': '용왕' },
    vi: { '成香': 'Hương phong', '成桂': 'Mã phong', '成銀': 'Bạc phong', 'と金': 'Tokin', '飛車': 'Xe', '飛': 'Xe', '歩': 'Tốt', '香': 'Hương', '桂': 'Mã', '銀': 'Bạc', '金': 'Vàng', '角': 'Tượng', '玉': 'Vua', '馬': 'Ngựa', '龍': 'Rồng', '竜': 'Rồng' },
    /* フランス語・スペイン語は定冠詞つき、ドイツ語は定冠詞つきの4格（説明文ではすべて目的語で使う） */
    fr: { '成香': 'la Lance promue', '成桂': 'le Cavalier promu', '成銀': 'l\'Argent promu', 'と金': 'le Tokin', '飛車': 'la Tour', '飛': 'la Tour', '歩': 'le Pion', '香': 'la Lance', '桂': 'le Cavalier', '銀': 'l\'Argent', '金': 'l\'Or', '角': 'le Fou', '玉': 'le Roi', '馬': 'le Cheval', '龍': 'le Dragon', '竜': 'le Dragon' },
    es: { '成香': 'la Lanza promovida', '成桂': 'el Caballo promovido', '成銀': 'la Plata promovida', 'と金': 'el Tokin', '飛車': 'la Torre', '飛': 'la Torre', '歩': 'el Peón', '香': 'la Lanza', '桂': 'el Caballo', '銀': 'la Plata', '金': 'el Oro', '角': 'el Alfil', '玉': 'el Rey', '馬': 'el Caballo de dragón', '龍': 'el Dragón', '竜': 'el Dragón' },
    de: { '成香': 'die umgewandelte Lanze', '成桂': 'den umgewandelten Springer', '成銀': 'den umgewandelten Silber', 'と金': 'den Tokin', '飛車': 'den Turm', '飛': 'den Turm', '歩': 'einen Bauern', '香': 'die Lanze', '桂': 'den Springer', '銀': 'den Silber', '金': 'das Gold', '角': 'den Läufer', '玉': 'den König', '馬': 'das Pferd', '龍': 'den Drachen', '竜': 'den Drachen' }
  };
  /* 韓国語：駒名のあとの助詞を、最後の文字のパッチムに合わせる（을/를・은/는・과/와） */
  const JOSA = { '을': ['을', '를'], '를': ['을', '를'], '은': ['은', '는'], '는': ['은', '는'], '과': ['과', '와'], '와': ['과', '와'] };
  const josa = s => s.replace(/([가-힣])(을|를|은|는|과|와)(?=[\s.,!?]|$)/g, (m, c, j) => c + JOSA[j][(c.charCodeAt(0) - 0xAC00) % 28 ? 0 : 1]);
  const AND = { zh: '和', ko: '와 ', vi: ' và ', fr: ' et ', es: ' y ', de: ' und ' };
  const pe = p => PEL[lang] ? PEL[lang][p] : 'the ' + PE[p];
  const pl = (a, b) => b ? pe(a) + (PEL[lang] ? AND[lang] : ' and ') + pe(b) : pe(a);
  /* 英語以外の解説ひな形（PAT と同じ順番）。{M}=手順 {2}{3}=駒 {N}=手数 {A}{B}=駒の組 */
  const TPL = {
    zh: ['{M}。虽然不是将军，但封住了玉的退路，无论怎么应对都会被将死（必至）。收官不只有将军。', '{M}。虽然不是将军，但下一步无论怎么应对都会被将死（必至）。', '从{M}开始连续将军，玉无处可逃。第{N}手将死。', '{M}将军并同时攻击{2}。玉逃走后就能吃掉{3}。', '{M}将军并同时攻击{2}。玉逃走后吃掉{3}。', '{M}双吃{2}和{3}。桂马会跳跃，中间放子也挡不住。', '{M}打入{2}和{3}之间。银将斜后方也有攻击范围，可以同时瞄准两枚。', '{M}敲击对方银将的头。吃掉则阵形崩溃，不吃则步兵前进。', '{M}敲击香车的头。吃掉则香车被引出阵形，不吃则步兵升变。', '着法：{M}。棋子更活跃、玉更坚固，优势明显。', '着法：{M}。吃掉{A}，送出{B}，净得子力。', '着法：{M}。吃掉{A}，送出{B}。这里进攻的势头比子力得失更重要。', '着法：{M}。吃掉{A}，子力占优。', '着法：{M}。即使送出{2}，凭进攻的势头也能占优。'],
    ko: ['{M}. 장군은 아니지만 왕의 퇴로를 막아 어떻게 받아도 외통이 되는 「필지」의 형태. 장군만이 공격은 아니다.', '{M}. 장군은 아니지만 다음에 어떻게 받아도 외통이 되는 「필지」의 한 수.', '{M}부터 장군을 계속하면 왕은 도망칠 수 없다. {N}수째에 외통.', '{M}은 장군과 동시에 {2}를 노린다. 왕이 피하면 {3}를 잡는다.', '{M}은 장군과 동시에 {2}를 노린다. 왕이 피한 다음 {3}를 잡는다.', '{M}으로 {2}와 {3}의 양걸이. 계마는 뛰어넘으므로 사이에 말을 놓아도 막을 수 없다.', '{M}으로 {2}와 {3} 사이에 박아 넣는다. 은장은 대각선 뒤로도 움직여 둘 다 노릴 수 있다.', '{M}으로 상대 은장의 머리를 친다. 잡으면 형태가 무너지고, 안 잡으면 보병이 전진한다.', '{M}으로 향차의 머리를 친다. 잡으면 향차가 끌려나와 형태가 무너지고, 안 잡으면 보병이 승격한다.', '수순: {M}. 말의 활용과 왕의 견고함에서 확실히 앞선다.', '수순: {M}. {A}를 잡고 {B}를 내준다. 결과적으로 말 이득.', '수순: {M}. {A}를 잡고 {B}를 내준다. 여기서는 말의 손익보다 공격의 기세가 중요하다.', '수순: {M}. {A}를 잡아 말 이득.', '수순: {M}. {2}를 내주더라도 공격의 기세로 유리해진다.'],
    vi: ['{M}. Không phải chiếu, nhưng chặn đường thoát của Vua: đỡ thế nào cũng bị chiếu hết (hisshi). Tấn công không chỉ là chiếu.', '{M}. Không phải chiếu, nhưng nước sau đỡ thế nào cũng bị chiếu hết (hisshi).', 'Chiếu liên tục từ {M}, Vua không thể thoát. Chiếu hết ở nước thứ {N}.', '{M} vừa chiếu vừa tấn công {2}. Khi Vua chạy, bạn ăn {3}.', '{M} vừa chiếu vừa tấn công {2}. Sau khi Vua chạy, bạn ăn {3}.', '{M} bắt đôi {2} và {3}. Mã nhảy qua quân nên chèn quân vào giữa cũng không chặn được.', '{M} thả vào giữa {2} và {3}. Bạc còn đi chéo về sau nên tấn công được cả hai.', '{M} gõ vào đầu Bạc đối phương. Ăn thì thế trận vỡ; bỏ qua thì Tốt tiến lên.', '{M} gõ vào đầu Hương. Ăn thì Hương bị kéo ra khỏi thế; bỏ qua thì Tốt được phong.', 'Thứ tự: {M}. Quân hoạt động tốt hơn và Vua an toàn hơn, bạn dẫn rõ ràng.', 'Thứ tự: {M}. Bạn ăn {A} và mất {B}: lời quân.', 'Thứ tự: {M}. Bạn ăn {A} và mất {B}. Ở đây đà tấn công quan trọng hơn quân.', 'Thứ tự: {M}. Ăn {A}, bạn lời quân.', 'Thứ tự: {M}. Dù mất {2}, đà tấn công giúp bạn chiếm ưu thế.'],
    fr: ['{M}. Ce n\'est pas un échec, mais cela ferme la fuite du Roi : mat quelle que soit la défense (hisshi). Une attaque finale n\'est pas faite que d\'échecs.', '{M}. Ce n\'est pas un échec, mais le mat suit au coup suivant quelle que soit la défense (hisshi).', 'Continuez les échecs depuis {M} et le Roi ne peut pas s\'échapper. Mat au coup {N}.', '{M} fait échec et attaque {2}. Quand le Roi bouge, vous prenez {3}.', '{M} fait échec et attaque {2}. Après le déplacement du Roi, vous prenez {3}.', '{M} fourchette {2} et {3}. Le Cavalier saute, une pièce intercalée ne l\'arrête pas.', '{M} se parachute entre {2} et {3}. L\'Argent couvre aussi en diagonale arrière, il attaque les deux.', '{M} frappe la tête de l\'Argent adverse. S\'il prend, la forme se brise ; sinon le Pion avance.', '{M} frappe la tête de la Lance. Si elle prend, elle est attirée hors de sa forme ; sinon le Pion se promeut.', 'Suite : {M}. Des pièces plus actives et un Roi plus sûr vous donnent un net avantage.', 'Suite : {M}. Vous gagnez {A} et cédez {B} : gain de matériel net.', 'Suite : {M}. Vous gagnez {A} et cédez {B}. Ici, l\'élan de l\'attaque compte plus que le matériel.', 'Suite : {M}. Gagner {A} donne l\'avantage matériel.', 'Suite : {M}. Même en cédant {2}, l\'élan de l\'attaque vous donne l\'avantage.'],
    es: ['{M}. No es jaque, pero cierra la huida del Rey: mate se defienda como se defienda (hisshi). Atacar no es solo dar jaque.', '{M}. No es jaque, pero el mate llega en la siguiente jugada se defienda como se defienda (hisshi).', 'Sigue dando jaque desde {M} y el Rey no puede escapar. Mate en la jugada {N}.', '{M} da jaque y ataca {2}. Cuando el Rey se mueva, capturas {3}.', '{M} da jaque y ataca {2}. Después de que el Rey se mueva, capturas {3}.', '{M} ataca a la vez {2} y {3}. El Caballo salta, así que interponer una pieza no sirve.', '{M} se coloca entre {2} y {3}. La Plata también cubre en diagonal hacia atrás, así que ataca a ambos.', '{M} golpea la cabeza de la Plata rival. Si la captura, su forma se rompe; si no, el Peón avanza.', '{M} golpea la cabeza de la Lanza. Si captura, la Lanza sale de su forma; si no, el Peón promueve.', 'Secuencia: {M}. Piezas más activas y un Rey más seguro te dan una ventaja clara.', 'Secuencia: {M}. Ganas {A} y entregas {B}: ganancia neta de material.', 'Secuencia: {M}. Ganas {A} y entregas {B}. Aquí importa más el impulso del ataque que el material.', 'Secuencia: {M}. Ganar {A} te da ventaja de material.', 'Secuencia: {M}. Aunque entregues {2}, el impulso del ataque te pone por delante.'],
    de: ['{M}. Kein Schach, aber es versperrt dem König die Flucht: Matt, egal wie verteidigt wird (Hisshi). Angriff heißt nicht nur Schach.', '{M}. Kein Schach, aber im nächsten Zug folgt Matt, egal wie verteidigt wird (Hisshi).', 'Ab {M} weiter Schach geben, und der König entkommt nicht. Matt im {N}. Zug.', '{M} gibt Schach und greift {2} an. Wenn der König zieht, schlägst du {3}.', '{M} gibt Schach und greift {2} an. Nachdem der König gezogen hat, schlägst du {3}.', '{M} gabelt {2} und {3}. Der Springer springt, eine Figur dazwischen hilft nicht.', '{M} setzt sich dazwischen und greift {2} und {3} an. Der Silber deckt auch diagonal nach hinten und erreicht beide.', '{M} klopft dem gegnerischen Silber auf den Kopf. Schlägt er, zerbricht die Stellung; sonst rückt der Bauer vor.', '{M} schlägt der Lanze auf den Kopf. Schlägt sie, wird sie aus der Stellung gelockt; sonst wandelt sich der Bauer um.', 'Zugfolge: {M}. Aktivere Figuren und ein sichererer König geben dir einen klaren Vorteil.', 'Zugfolge: {M}. Du gewinnst {A} und gibst {B}: insgesamt Materialgewinn.', 'Zugfolge: {M}. Du gewinnst {A} und gibst {B}. Hier zählt der Angriffsschwung mehr als Material.', 'Zugfolge: {M}. Du schlägst {A} und gewinnst Material.', 'Zugfolge: {M}. Selbst wenn du {2} gibst, bringt dich der Angriffsschwung nach vorn.']
  };
  const M = '((?:[▲△☗☖][１-９1-9][一二三四五六七八九](?:成香|成桂|成銀|[歩香桂銀金角飛玉王と馬龍竜])(?:打|不成|成)?)(?: [▲△☗☖][１-９1-9][一二三四五六七八九](?:成香|成桂|成銀|[歩香桂銀金角飛玉王と馬龍竜])(?:打|不成|成)?)*)';
  const P1 = '(' + PN + ')', P2 = '(' + PN + ')(?:と(' + PN + '))?';
  const PAT = [
    [M + '。王手ではないが、玉の逃げ道をふさいで、どう受けても詰む「必至」の形。王手ばかりが寄せではない。', m => notation(m[1]) + '. Not a check, but it seals the King\'s escape: mate follows whatever the defense (hisshi). A closing attack is not only checks.'],
    [M + '。王手ではないが、次にどう受けても詰む「必至」の一手。', m => notation(m[1]) + '. Not a check, but mate follows next whatever the defense (hisshi).'],
    [M + 'から王手を続けると、玉は逃げ切れない。(\\d)手目までに詰む。', m => 'Keep checking from ' + notation(m[1]) + ' and the King cannot escape. Mate by move ' + m[2] + '.'],
    [M + 'は王手' + P1 + '取り。玉が逃げたら' + P1 + 'が取れる。', m => notation(m[1]) + ' is check and attacks ' + pe(m[2]) + '. When the King moves, you take ' + pe(m[3]) + '.'],
    [M + 'は王手' + P1 + '取り。玉を逃げた次に' + P1 + 'が取れる。', m => notation(m[1]) + ' is check and attacks ' + pe(m[2]) + '. After the King moves, you take ' + pe(m[3]) + '.'],
    [M + 'で' + P1 + 'と' + P1 + 'の両取り。桂は跳ねる駒なので、間に駒を置いても防げない。', m => notation(m[1]) + ' forks ' + pe(m[2]) + ' and ' + pe(m[3]) + '. The Knight jumps, so a piece in between cannot stop it.'],
    [M + 'と' + P1 + 'と' + P1 + 'の間に割って打つ。銀は斜め後ろにも利くので、両方をねらえる。', m => notation(m[1]) + ' drops between ' + pe(m[2]) + ' and ' + pe(m[3]) + '. The Silver also covers diagonally backward, so it attacks both.'],
    [M + 'と相手の銀の頭をたたく。取れば形がくずれ、取らなければ歩がのびる。', m => notation(m[1]) + ' taps the enemy Silver on the head. Capture and the shape breaks; ignore it and the Pawn advances.'],
    [M + 'と香の頭をたたく。取れば香が呼び出されて形がくずれ、取らなければ歩が成りこむ。', m => notation(m[1]) + ' taps the Lance on the head. Capture and the Lance is lured out of shape; ignore it and the Pawn promotes.'],
    ['手順は ' + M + '。駒の働きと玉の堅さで、はっきり差がつく。', m => 'Sequence: ' + notation(m[1]) + '. Better-working pieces and a safer King give you a clear lead.'],
    ['手順は ' + M + '。' + P2 + 'を取り、' + P2 + 'を渡す。差し引きで駒得になる。', m => 'Sequence: ' + notation(m[1]) + '. You win ' + pl(m[2], m[3]) + ' and give up ' + pl(m[4], m[5]) + ': a net material gain.'],
    ['手順は ' + M + '。' + P2 + 'を取り、' + P2 + 'を渡す。駒の損得より、攻めの勢いで有利になる。', m => 'Sequence: ' + notation(m[1]) + '. You win ' + pl(m[2], m[3]) + ' and give up ' + pl(m[4], m[5]) + '. Attacking momentum matters more than material here.'],
    ['手順は ' + M + '。' + P2 + 'を取って駒得になる。', m => 'Sequence: ' + notation(m[1]) + '. Winning ' + pl(m[2], m[3]) + ' gains material.'],
    ['手順は ' + M + '。' + P1 + 'を渡しても、攻めの勢いで有利になる。', m => 'Sequence: ' + notation(m[1]) + '. Even giving up ' + pe(m[2]) + ', your attacking momentum puts you ahead.']
  ].map(([s, f]) => [new RegExp(s, 'g'), f]);
  /* 2〜3番目は手数（数字）、9番目以降は駒の組（2つ目の駒は省略可） */
  const PAIRS = new Set([10, 11, 12]);
  function fill(i, m) {
    const tp = TPL[lang][i];
    const s = tp.replace('{M}', notation(m[1])).replace('{N}', m[2]).replace('{A}', () => pl(m[2], m[3])).replace('{B}', () => pl(m[4], m[5]))
      .replace('{2}', () => PAIRS.has(i) ? '' : pe(m[2])).replace('{3}', () => pe(m[3]));
    return lang === 'ko' ? josa(s) : s;
  }
  function patterns(s) {
    PAT.forEach(([re, f], i) => { re.lastIndex = 0; if (re.test(s)) { re.lastIndex = 0; s = s.replace(re, (...a) => TPL[lang] ? fill(i, a) : f(a)); } });
    return s;
  }

  /* ---------- 辞書（断片をつなぐ） ---------- */
  /* 1文字のキーは、単位・駒・記号だけ断片として使う（「道」「と」などは完全一致のときだけ） */
  const SINGLE = new Set('問局日点円筋歩香桂銀金角飛王玉馬龍竜「」）・？は済。、！'.split(''));
  const EXTRA = { '。': '. ', '、': ', ', '！': '! ', '？': '? ', '（': ' (', '）': ')', '「': '"', '」': '"', '『': '"', '』': '"', '…': '…', '／': ' / ', '：': ': ', '→': '→', '×': '×', '　': ' ' };
  /* 中国語は全角の句読点のまま */
  if (lang === 'zh') Object.assign(EXTRA, { '。': '。', '、': '，', '！': '！', '？': '？', '（': '（', '）': '）', '「': '“', '」': '”', '『': '“', '』': '”', '／': '／', '：': '：' });
  if (lang === 'fr') Object.assign(EXTRA, { '「': '« ', '」': ' »', '『': '« ', '』': ' »' });
  if (lang === 'de') Object.assign(EXTRA, { '「': '„', '」': '“', '『': '„', '』': '“' });
  const IDX = new Map();
  for (const k of Object.keys(DICT)) {
    if (k.length === 1 && !SINGLE.has(k)) continue;
    const c = k[0]; if (!IDX.has(c)) IDX.set(c, []); IDX.get(c).push(k);
  }
  for (const a of IDX.values()) a.sort((x, y) => y.length - x.length);
  function greedy(s) {
    let o = '', i = 0;
    while (i < s.length) {
      const c = s[i];
      MV.lastIndex = i; const mm = /[▲△☗☖１-９1-9]/.test(c) ? MV.exec(s) : null;
      if (mm && mm.index === i) { o += mv(...mm); i += mm[0].length; continue; }
      const cand = IDX.get(c); let hit = null;
      if (cand) for (const k of cand) if (s.startsWith(k, i)) { hit = k; break; }
      if (hit) { o += DICT[hit]; i += hit.length; continue; }
      if (!JP.test(c) && !/[０-９]/.test(c)) { o += c; i++; continue; }
      SQ.lastIndex = i; const sq = SQ.exec(s);
      if (sq && sq.index === i) { o += ZD(sq[1]) + RK[sq[2]]; i += 2; continue; }
      if (/[０-９]/.test(c)) { o += ZD(c); i++; continue; }
      if (EXTRA[c] !== undefined) { o += EXTRA[c]; i++; continue; }
      o += c; i++;
    }
    return o;
  }
  const CJKC = /[　-〿㐀-鿿＀-￯가-힣]/;
  function tidy(s) {
    /* 中国語：漢字の前後の空白は取る（英語用のつなぎ方の名残） */
    if (lang === 'zh') return s.replace(/ {2,}/g, ' ').replace(/([　-〿㐀-鿿＀-￯“”]) +/g, '$1').replace(/ +([　-〿㐀-鿿＀-￯“”])/g, '$1');
    /* フランス語は「:」「!」「?」「;」の前に空白を置くのが正しいので残す */
    const before = lang === 'fr' ? / +([.,)\]])/g : / +([.,!?:;)\]])/g;
    return s.replace(/ {2,}/g, ' ').replace(before, '$1').replace(/([("“]) +/g, '$1').replace(/\.\. /g, '. ').replace(/\.\.$/, '.')
      .replace(/([A-Za-z])(\d)/g, (m, a, b) => /[A-Z]$/.test(a) && /^[PLNSGBRK]$/.test(a) ? m : a + ' ' + b)
      .replace(/(\d)(\p{Ll}{2,})/gu, '$1 $2');
  }
  function t(raw) {
    /* 日本語以外はすべて訳す（以前は lang !== 'en' で英語以外が素通りしていた） */
    if (lang === 'ja' || !raw || !HAS_KANA_KANJI.test(raw) && !/[▲△０-９「」。]/.test(raw)) return raw;
    const s = raw.replace(/​/g, '');
    const lead = s.match(/^\s*/)[0], trail = s.match(/\s*$/)[0], core = s.trim();
    if (!core) return raw;
    if (Object.prototype.hasOwnProperty.call(DICT, core)) return lead + DICT[core] + trail;
    let r = patterns(core);
    const hit = r !== core;
    if (Object.prototype.hasOwnProperty.call(DICT, r)) r = DICT[r];
    /* 中国語は訳文も漢字なので、説明文の型で訳せたものをもう一度断片訳しない（「金将将」になる） */
    else if (JP.test(r) && !(lang === 'zh' && hit)) r = tidy(greedy(r));
    if (lang === 'zh' ? /[぀-ヿ]/.test(r) : HAS_KANA_KANJI.test(r)) missing.add(core); /* 中国語は漢字が訳文なので、かなが残ったものだけ */
    return lead + r.trim() + trail;
  }

  /* ---------- 画面の見張り ---------- */
  const SKIP = 'script,style,textarea,.koma,.nt-mini,[data-noi18n]';
  const WK = { '月': 'M', '火': 'T', '水': 'W', '木': 'T', '金': 'F', '土': 'S', '日': 'S' };
  /* 場所によって訳を変えるもの（同じ日本語でも意味が違う） */
  const CTXL = {
    en: ['Play', 'Match', 'Placement test', 'Book', 'Resign'],
    zh: ['对局', '对局', '实力测试', '图鉴', '认输'],
    ko: ['대국', '대국', '실력 테스트', '도감', '기권'],
    vi: ['Chơi', 'Ván đấu', 'Bài kiểm tra trình độ', 'Bách khoa', 'Đầu hàng'],
    fr: ['Jouer', 'Partie', 'Test de niveau', 'Album', 'Abandonner'],
    es: ['Jugar', 'Partida', 'Prueba de nivel', 'Álbum', 'Rendirse'],
    de: ['Spielen', 'Partie', 'Einstufungstest', 'Buch', 'Aufgeben']
  };
  const CW = CTXL[lang] || CTXL.en;
  const CTX = [['#tabs', '対局', CW[0]], ['.logo', '対局', CW[1]], ['.setbtn', '実力判定テスト', CW[2]], ['.logo', '図鑑', CW[3]], ['#bResign', '投了', CW[4]], ['.steps .no', '済', '✓']];
  /* 漢字1字のアイコン（そのまま漢字で見せる） */
  const ICON = '.fire,.wk-d span,#tabs i,.goal i,.mk,.hdr-ic';
  /* 日本語はタグの間に空白がいらないが、英語では要る。隣の文字とくっつく所に空白を足す */
  const INLINE = new Set(['B', 'SPAN', 'SMALL', 'EM', 'STRONG', 'I', 'A', 'U', 'S', 'CODE', 'LABEL', 'BUTTON']);
  const WORD_END = /[A-Za-z0-9.,!?:;)"'%…]$/, WORD_START = /^[A-Za-z0-9("'☗☖¥぀-ヿ㐀-鿿]/;
  function neighbor(n, dir) {
    let x = n;
    for (let k = 0; k < 3 && x; k++) {
      const s = dir < 0 ? x.previousSibling : x.nextSibling;
      if (s) return s;
      x = x.parentElement; if (!x || !INLINE.has(x.tagName)) return null;
    }
    return null;
  }
  function spaced(n, r) {
    const prev = neighbor(n, -1), next = neighbor(n, 1);
    const pt = prev && (prev.nodeType === 3 || INLINE.has(prev.tagName)) ? prev.textContent : '';
    const nt = next && (next.nodeType === 3 || INLINE.has(next.tagName)) ? next.textContent : '';
    if (pt && WORD_END.test(pt) && !/^\s/.test(r) && WORD_START.test(r)) r = ' ' + r;
    if (nt && WORD_START.test(nt) && !/\s$/.test(r) && WORD_END.test(r)) r = r + ' ';
    return r;
  }
  /* 訳した結果を覚えておき、もう一度訳さない（中国語の訳文は漢字を含むため、二重に訳されるのを防ぐ） */
  const DONE = new WeakMap();
  function textNode(n) {
    const v = n.nodeValue; if (!v || !(HAS_KANA_KANJI.test(v) || /[▲△０-９「」。]/.test(v))) return;
    if (DONE.get(n) === v) return;
    const p = n.parentElement; if (!p || p.closest(SKIP)) return;
    let r;
    const core = v.replace(/​/g, '').trim();
    if (p.closest('.ranks') && RK[core]) r = RK[core];
    else if (p.closest('.files')) r = ZD(core);
    else if (p.matches('.wk-d b') && WK[core]) r = WK[core];
    else if (core.length === 1 && (p.closest(ICON) || p.tagName === 'I')) return; /* アイコンの漢字1字はそのまま */
    else {
      const c = CTX.find(([sel, ja]) => ja === core && p.closest(sel));
      r = c ? v.replace(core, c[2]) : t(v);
      if (r !== v) r = spaced(n, r);
    }
    DONE.set(n, r);
    if (r !== v) n.nodeValue = r;
  }
  const ATTRS = ['title', 'aria-label', 'placeholder', 'alt'];
  const SQLABEL = /^(\d)筋(\d)段 (自分の|相手の)?(.+)$/;
  /* 盤のマスの読み上げ名（「9a, 相手の香」→ 各言語） */
  const SQEMPTY = { zh: '空格', ko: '빈 칸', vi: 'ô trống', fr: 'case vide', es: 'casilla vacía', de: 'leeres Feld' };
  const SQOWN = { zh: ['我方的', '对方的'], ko: ['내 ', '상대 '], vi: ['', ''], fr: ['', ''], es: ['', ''], de: ['eigener ', 'gegnerischer '] };
  const SQSUF = { vi: [' của bạn', ' của đối thủ'], fr: [' (à vous)', ' (adverse)'], es: [' (tuyo)', ' (rival)'] };
  const sqOwner = (mine, p) => {
    const i = mine ? 0 : 1;
    if (SQOWN[lang]) return SQOWN[lang][i] + p + (SQSUF[lang] ? SQSUF[lang][i] : '');
    return (mine ? 'your ' : "opponent's ") + p;
  };
  function attrs(el) {
    if (el.closest && el.closest('[data-noi18n]')) return;
    let dm = DONE.get(el); if (!dm) { dm = {}; DONE.set(el, dm); }
    for (const a of ATTRS) {
      const v = el.getAttribute && el.getAttribute(a); if (!v || !HAS_KANA_KANJI.test(v) || dm[a] === v) continue;
      const m = a === 'aria-label' && v.match(SQLABEL);
      const r = m ? m[1] + 'abcdefghi'[m[2] - 1] + ', ' + (m[3] ? sqOwner(m[3] === '自分の', DICT[m[4]] || m[4]) : (SQEMPTY[lang] || 'empty')) : t(v);
      dm[a] = r; if (r !== v) el.setAttribute(a, r);
    }
  }
  function walk(root) {
    if (root.nodeType === 3) return textNode(root);
    if (root.nodeType !== 1) return;
    if (root.closest && root.closest('script,style')) return;
    attrs(root);
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n; while ((n = tw.nextNode())) { if (n.nodeType === 3) textNode(n); else attrs(n); }
  }
  function start() {
    document.documentElement.lang = lang; document.documentElement.classList.add('lang-en');
    const REC = { en: 'Recommended', zh: '推荐', ko: '추천', vi: 'Đề xuất', fr: 'Conseillé', es: 'Recomendado', de: 'Empfohlen' };
    const css = document.createElement('style'); css.textContent = 'html.lang-en #obFuri{display:none}html.lang-en .lvl.rec::after{content:"' + (REC[lang] || REC.en) + '"}html.lang-en .qtg b{font-size:10px;letter-spacing:0;white-space:nowrap}html.lang-en body{word-break:normal;overflow-wrap:break-word}';
    document.head.appendChild(css);
    walk(document.documentElement);
    document.title = t(document.title);
    new MutationObserver(recs => {
      for (const r of recs) {
        if (r.type === 'characterData') textNode(r.target);
        else if (r.type === 'attributes') attrs(r.target);
        else for (const n of r.addedNodes) walk(n);
      }
    }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    for (const f of ['alert', 'confirm', 'prompt']) { const o = window[f]; if (o) window[f] = (m, ...a) => o.call(window, t(String(m)), ...a); }
  }

  /* ---------- 設定画面に「言語」を足す ---------- */
  function setupSetting() {
    const v = document.getElementById('vSettings'); if (!v || document.getElementById('setLang')) return;
    const h = document.createElement('div'); h.className = 'sec-h'; h.dataset.noi18n = ''; h.textContent = 'Language / 言語';
    const box = document.createElement('div'); box.className = 'sets'; box.dataset.noi18n = '';
    const opts = LANGS.map(c => '<option value="' + c + '">' + LANG_NAMES[c] + '</option>').join('');
    box.innerHTML = '<label class="set"><span>Language / 言語</span><select id="setLang">' + opts + '</select></label>';
    v.insertBefore(box, v.firstChild); v.insertBefore(h, box);
    const sel = box.querySelector('select'); sel.value = lang;
    sel.onchange = () => { try { localStorage.setItem(KEY, sel.value); } catch (e) { } location.reload(); };
    if (lang !== 'ja') {
      /* ふりがなは日本語だけの機能 */
      const fr = document.getElementById('setFuri'); const row = fr && fr.closest('.set'); if (row) row.hidden = true;
      if (window.Furi && Furi.set) { try { Furi.set(false); } catch (e) { } Furi.set = () => { }; }
      const jl = document.getElementById('journeyLanguage'); if (jl) jl.hidden = true;
    }
  }

  window.I18N = { lang, t, missing, LANGS, LANG_NAMES, set(l) { try { localStorage.setItem(KEY, l); } catch (e) { } location.reload(); } };
  if (lang !== 'ja') start();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupSetting); else setupSetting();
  window.addEventListener('load', setupSetting);
})();
