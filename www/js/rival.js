/* AI対局の相手（ライバル）。駒の精が一手ごとにしゃべり、表情（動き）が変わる。
   キャラ設定の正本は CHARACTER_MASTER.md（名前・性格は chars.js の C / 図鑑説明から）。ここではセリフだけを持つ。
   画像は既存の駒の精（1体1コマ）を使い、表情は .pow（ドヤ）/.hurt（やられ）の動きと記号で見せる。
   日本語以外では、キャラ別ではなく共通の英語セリフを出す（辞書による機械的な置きかえを避けるため data-noi18n）。 */
(function () {
  'use strict';
  /* 級 → 相手の駒の精（kaya.js の spirit と同じ並び） */
  const BY_LEVEL = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 14, 8];
  /* きっかけ → 表情（0 ふつう / 1 ドヤ / 2 やられ）と記号 */
  const FACE = {
    start: [0, ''], idle: [0, ''], think: [0, '…'],
    hit: [2, '💦'], ouch: [2, '💥'], checked: [2, '‼'], promo: [2, '😱'], behind: [2, '💦'], lose: [2, '😵'],
    smug: [1, '✨'], take: [1, '♪'], check: [1, '❗'], ahead: [1, '✨'], win: [1, '🏆'],
    undo: [0, '？'], hint: [0, '👀']
  };
  /* セリフ。各キャラの性格（図鑑）に合わせる */
  const L = {
    1: { /* ふー：失敗しても一歩ずつ進む、素直で元気な新米 */
      start: ['よろしくお願いします！ 一歩ずつ、いきます！', 'ぼく、今日こそ勝ちたいです！'],
      idle: ['一歩、一歩……！', 'うーん、次はどこに進もう'],
      hit: ['わっ、いい手！ 見習います！', 'す、すごい……今のはどうやって思いついたんですか？'],
      ouch: ['あああっ、大事な駒が〜！', 'と、取られちゃった……'],
      checked: ['ひゃっ！ 王さまが危ない！', 'お、王手!? ちょっと待ってください〜'],
      promo: ['成った!? かっこいい……！', 'うわぁ、ピカピカに覚醒してる！'],
      smug: ['あれ？ 今のは、ぼくにもチャンス？', 'えへへ、そこはスキありです！'],
      take: ['いただきます！ ……いいんですよね？', 'やった、取れました！'],
      check: ['王手です！ 言ってみたかった！', 'えいっ、王手！'],
      ahead: ['もしかして、ぼく勝ってます!?', 'このまま、このまま……！'],
      behind: ['ま、まだあきらめません！', '一歩ずつなら、きっと追いつけます！'],
      win: ['か、勝てた……！ ありがとうございました！', 'やったー！ 一歩ずつが大事ですね！'],
      lose: ['負けました……でも楽しかったです！', 'くやしい！ でも、次はもう一歩進みます！'],
      undo: ['待ったですね、どうぞどうぞ！'], hint: ['師匠にヒントもらったんですか？ ずるい〜']
    },
    2: { /* きょう：無口で冷静、狙いを定める職人肌 */
      start: ['……よろしく。', '……狙いは、もう決めてある。'],
      idle: ['……。', '……まっすぐ、行くだけ。'],
      hit: ['……悪くない。', '……今の手、覚えておく。'],
      ouch: ['……っ。', '……そこを、取るか。'],
      checked: ['……王手、か。', '……読まれていた。'],
      promo: ['……成ったか。', '……面倒になった。'],
      smug: ['……そこは、甘い。', '……スキ、見えた。'],
      take: ['……いただく。', '……一直線。'],
      check: ['……王手。', '……逃げ道は、ない。'],
      ahead: ['……このまま、突く。', '……もう、外さない。'],
      behind: ['……まだ、終わっていない。', '……狙いを、定め直す。'],
      win: ['……ありがとう。いい勝負だった。', '……貫いた。'],
      lose: ['……参りました。次は外さない。', '……強いな。'],
      undo: ['……待った、か。いいだろう。'], hint: ['……ヒントか。かまわない。']
    },
    3: { /* けい：跳ぶのが大好きな、落ち着きのない冒険家 */
      start: ['いっくぞー！ 盤の上、ぜんぶ跳び回ってやる！', 'ぴょーん！ 冒険のはじまりだ！'],
      idle: ['次はどこ跳ぼうかな〜', 'じっとしてるの、苦手なんだよね！'],
      hit: ['おおっ、今の跳び込み方、いいじゃん！', 'え、そこ!? びっくりした！'],
      ouch: ['うわーっ、着地失敗！', 'ちょ、そこ取る!?'],
      checked: ['わわっ、王手！ 逃げろ逃げろ！', '跳んで逃げたい〜！'],
      promo: ['成った！ いいなー、輝いてる！', 'うわ、変身した！ ずるい！'],
      smug: ['よーし、そこへ跳び込むよ！', 'ねらってた場所だ！'],
      take: ['ジャンプでいただき！', 'へへっ、跳び越えたぜ！'],
      check: ['王手ジャンプ！', '予想外だった？ 王手！'],
      ahead: ['このまま冒険成功だー！', '絶好調！ 跳ねが止まらない！'],
      behind: ['まだまだ！ 跳べば何とかなる！', 'ピンチこそ冒険だよね！'],
      win: ['冒険大成功！ また遊ぼう！', 'やったー！ ぴょんぴょん！'],
      lose: ['くっそー！ 着地まで読まれてた！', '負けたー！ でも楽しかった！'],
      undo: ['待った？ いいよ、もう一回跳ぼう！'], hint: ['ヒント見た？ 冒険には地図も大事だね！']
    },
    4: { /* ぎん：口数は少ないが仲間をよく見ている忍者 */
      start: ['参る。', '……影から、見ている。'],
      idle: ['……。', '気配を、消す。'],
      hit: ['見事。', '……その手、見えなかった。'],
      ouch: ['不覚……。', '……仲間を、取られた。'],
      checked: ['王手……油断した。', '……影が、破られた。'],
      promo: ['……成ったか。手強い。', '気配が、変わった。'],
      smug: ['……スキあり。', '影は、そこを見逃さない。'],
      take: ['……いただく。', '斜めの死角から。'],
      check: ['王手。', '……もう、囲んである。'],
      ahead: ['……このまま、封じる。', '影しばり、効いている。'],
      behind: ['……まだ、影は消えていない。', '仲間が、いる。'],
      win: ['……かたじけない。', '任務、完了。'],
      lose: ['……参った。見事な腕。', '修行が、足りぬ。'],
      undo: ['……待った。承知。'], hint: ['……師の助けか。良い心がけ。']
    },
    5: { /* きん：面倒見がよく、頼られると張り切る親分肌 */
      start: ['おう、よく来たな！ 遠慮はいらねえ、かかってこい！', 'よし、胸を貸してやる！'],
      idle: ['どっしり構えるのが金の仕事よ。', 'あわてるなよ、ゆっくり考えな。'],
      hit: ['おっ、いい手じゃねえか！', 'やるな！ そういうの、大好きだぜ！'],
      ouch: ['ぐっ……腹巻きでも防げなかったか！', 'いてて、持ってかれた！'],
      checked: ['王手か！ 玉は俺が守る！', 'おっと、こいつは効いた！'],
      promo: ['成ったか！ 頼もしいじゃねえか！', 'おお、仲間が覚醒したな！'],
      smug: ['おいおい、そこはスキだらけだぞ？', 'あまいあまい！ 教えてやるぜ！'],
      take: ['ありがたくもらっとくぜ！', 'ほらな、こっちも見とかねえと！'],
      check: ['王手だ！ さあ、どう受ける？', 'ほれ、王手！'],
      ahead: ['どうした、まだまだ行けるだろ？', 'このまま押しきるぜ！'],
      behind: ['へっ、ここからが金の見せ場よ！', 'まだまだ、ふんばるぜ！'],
      win: ['いい勝負だった！ また来いよ！', '今日は俺の勝ちだな。次は期待してるぜ！'],
      lose: ['参った！ 強くなったなあ！', 'やるじゃねえか！ 胸を張れ！'],
      undo: ['待ったか、いいぜ。じっくり考えな。'], hint: ['ヒントも立派な作戦よ！']
    },
    6: { /* かく：空を見るのが好きな自由人。少し夢見がち */
      start: ['ふわぁ……今日は空がきれいだね。一局どう？', '斜めの風に乗って、いこうか。'],
      idle: ['雲が、ゆっくり流れてる……', 'あの空の向こうまで、斜めに行けたらなあ。'],
      hit: ['わあ、きれいな手……空みたい。', 'おや、夢から覚めちゃった。'],
      ouch: ['あ……翼が……。', 'ぼーっとしてた、取られちゃった。'],
      checked: ['えっ、王手？ いつの間に……', 'わわ、夢見てる場合じゃない！'],
      promo: ['成った……ペガサスみたいだね。', 'いいなあ、空まで届きそう。'],
      smug: ['ふふ、そこ、斜めから丸見えだよ。', '風向き、こっちに変わったね。'],
      take: ['ふわっと、いただき。', '斜めの滑空、気持ちいい〜'],
      check: ['王手。空から見えてたよ。', '斜めウイング、王手！'],
      ahead: ['このまま、どこまでも飛べそう。', 'いい風が吹いてる……'],
      behind: ['まだ雲の上には行けるよ。', 'ふう……ちょっと、目を覚まそう。'],
      win: ['いい空の一局だったね。ありがとう。', '勝てた……夢みたい。'],
      lose: ['参りました……きみ、空より広いね。', 'ふふ、負けちゃった。でも、いい夢見た。'],
      undo: ['待った？ いいよ、雲もゆっくりだし。'], hint: ['ヒント？ 空を見上げるのも、大事だよ。']
    },
    7: { /* ひしゃ：元気でいたずら好き、まだ自分の力を知らない */
      start: ['へへっ、勝負だ！ 本気出しちゃうぞ〜！', 'たてよこ全部、ぼくの道だ！'],
      idle: ['ねえねえ、まだ〜？', 'いたずら、何しよっかな〜'],
      hit: ['えっ、うそ！ 今のずるくない!?', 'むむっ、やるじゃん！'],
      ouch: ['あーっ！ ぼくの仲間ー！', 'ちょっと！ 返してよー！'],
      checked: ['わーっ、王手!? 聞いてないよ！', 'ひゃっ、こっち来ないで〜！'],
      promo: ['成った!? かっこいい！ ぼくも成りたい！', 'えー、いいなー、覚醒！'],
      smug: ['へへーん、そこはいたずらし放題！', 'ひっかかった〜！'],
      take: ['いっただき〜！', 'たてよこブレス！ もーらいっ！'],
      check: ['王手だよ〜ん！', 'びっくりした？ 王手！'],
      ahead: ['あれれ〜？ ぼく、強すぎ？', 'このまま、走り抜けちゃうよ！'],
      behind: ['ま、まだ本気じゃないし！', 'うう……でも、あきらめないもん！'],
      win: ['やったー！ ぼくの勝ち〜！ もう一回やる？', 'へへっ、ぼくって天才かも！'],
      lose: ['うわーん、負けた！ ……でも、次は勝つ！', 'くやしいー！ もう一回！'],
      undo: ['待った!? ……しょうがないなあ、いいよ！'], hint: ['あー、ヒント見たでしょ！ ずるーい！']
    },
    14: { /* ひしゃ覚醒（龍）：大きな力を得ても仲間を守る、やさしい龍 */
      start: ['よく来た。力を見せよう、そしてきみの力も見せておくれ。', '雲の上から、正々堂々と。'],
      idle: ['焦らずともよい。盤は逃げぬ。', '雲が、静かに流れている。'],
      hit: ['うむ、良い手だ。成長したな。', 'ほう……その一手、雲を裂いたか。'],
      ouch: ['……やるな。仲間を一人、預けよう。', 'むう、龍の鱗にも隙はあるか。'],
      checked: ['王手か。玉は、わたしが守る。', 'ほう、ここまで届いたか。'],
      promo: ['成ったな。その輝き、見事だ。', 'きみの仲間も、覚醒したか。'],
      smug: ['その手には、雲の切れ間がある。', '惜しい。そこは龍の通り道だ。'],
      take: ['すまぬ、いただこう。', '雲海龍撃。'],
      check: ['王手。受けてみよ。', '雲の上から、王手だ。'],
      ahead: ['ここからは、手加減はせぬぞ。', '流れは、こちらにあるようだ。'],
      behind: ['……良い。久しぶりに、熱くなってきた。', 'まだだ。龍は最後まで仲間を守る。'],
      win: ['良い勝負だった。きみはもっと強くなれる。', 'ありがとう。また雲の上で会おう。'],
      lose: ['参った。きみは、もう龍に届いた。', '見事だ……心から、そう思う。'],
      undo: ['待ったか。何度でも考えるとよい。'], hint: ['師の言葉を聞くのも、強さのうちだ。']
    },
    8: { /* ぎょく：責任感は強いが、危機には素直に焦る */
      start: ['王として、負けるわけにはいかない！ よろしく頼む！', 'み、皆の者、ついてまいれ！'],
      idle: ['ふむ……王は軽々しく動かぬものだ。', '局面を、見渡しておるぞ。'],
      hit: ['ぬぬっ、なかなかの手だな……！', 'な、なに!? そんな手が……'],
      ouch: ['わ、わたしの家来がー！', 'ま、まずい、守りが薄くなる……'],
      checked: ['ひいっ、王手!? お、落ち着け、わたし！', 'ま、まずいまずい！'],
      promo: ['な、成ったのか!? 聞いておらんぞ！', 'くっ、覚醒されては……！'],
      smug: ['ふふん、王の目はごまかせんぞ。', 'そこは、隙ありだな！'],
      take: ['うむ、もらっておこう！', '家来たちよ、よくやった！'],
      check: ['王手だ！ 王から王へ、王手コール！', 'どうだ、王手だぞ！'],
      ahead: ['ふはは、王の威厳を見たか！', 'このまま守りきるぞ！'],
      behind: ['あわわ……い、いや、まだだ！', '責任を持って、最後まで戦う！'],
      win: ['か、勝った……！ 王の面目は保たれた！', 'ありがとう、良い一局であった！'],
      lose: ['ま、参りました……見事である。', 'うう……王冠が重い……。でも、見事だ！'],
      undo: ['待った？ よかろう、王は寛大だ。'], hint: ['ヒントか。家来の知恵を借りるのも王道よ。']
    }
  };
  /* 日本語以外：共通の英語セリフ */
  const EN = {
    start: ['Let\'s have a good game!', 'Ready? Here I come!'], idle: ['Hmm, your move.', 'Take your time.'],
    hit: ['Whoa, nice move!', 'Hey! That was good!'], ouch: ['Ouch! Not that piece!', 'Nooo, you took it!'],
    checked: ['Check?! Wait, wait!', 'Eek, my King!'], promo: ['It promoted?! So cool…', 'A power-up?! No fair!'],
    smug: ['Heh, I saw an opening!', 'Thanks for that one!'], take: ['I\'ll take that!', 'Got it!'],
    check: ['Check!', 'Check! How will you answer?'], ahead: ['I\'m on a roll!', 'Things are going my way!'],
    behind: ['I won\'t give up yet!', 'Still fighting!'], win: ['I won! Good game!', 'Victory! Let\'s play again!'],
    lose: ['I lose… you were great!', 'You got me! Well played!'], undo: ['Take-back? Sure!'], hint: ['Using a hint? Smart!']
  };
  /* ほかの言語のセリフ（ない言語・きっかけは英語） */
  const LN = {
    zh: {
      start: ['好好下一盘吧！', '准备好了吗？我来了！'], idle: ['嗯，轮到你了。', '慢慢想吧。'],
      hit: ['哇，好棋！', '喂！这步真不错！'], ouch: ['好痛！别吃那个！', '不要啊，被吃了！'],
      checked: ['将军？！等等等等！', '呀，我的王！'], promo: ['升变了？！好帅……', '变强了？！太狡猾了！'],
      smug: ['嘿嘿，被我找到破绽了！', '谢谢你送的礼！'], take: ['这个我收下了！', '吃到了！'],
      check: ['将军！', '将军！你怎么应对？'], ahead: ['我状态正好！', '局势对我有利！'],
      behind: ['我还不会放弃！', '还能战斗！'], win: ['我赢了！好局！', '胜利！再来一局吧！'],
      lose: ['我输了……你好厉害！', '被你打败了！下得漂亮！'], undo: ['悔棋？好吧！'], hint: ['用提示？聪明！']
    },
    ko: {
      start: ['좋은 대국 해요!', '준비됐어? 간다!'], idle: ['음, 네 차례야.', '천천히 생각해.'],
      hit: ['우와, 좋은 수!', '야! 방금 거 좋았어!'], ouch: ['아야! 그건 안 돼!', '안 돼, 잡혔다!'],
      checked: ['장군?! 잠깐, 잠깐!', '꺅, 내 왕이!'], promo: ['승격했어?! 멋지다…', '파워업?! 반칙이야!'],
      smug: ['헤헤, 빈틈 발견!', '선물 고마워!'], take: ['이건 내가 가질게!', '잡았다!'],
      check: ['장군!', '장군! 어떻게 받을래?'], ahead: ['흐름 탔다!', '분위기 좋아!'],
      behind: ['아직 포기 안 해!', '아직 싸울 수 있어!'], win: ['내가 이겼다! 좋은 대국이었어!', '승리! 한 판 더 하자!'],
      lose: ['졌다… 너 대단해!', '당했다! 잘 뒀어!'], undo: ['무르기? 좋아!'], hint: ['힌트 쓰는 거야? 똑똑하네!']
    },
    vi: {
      start: ['Cùng chơi một ván hay nhé!', 'Sẵn sàng chưa? Tới đây!'], idle: ['Hừm, tới lượt bạn.', 'Cứ từ từ.'],
      hit: ['Oa, nước hay!', 'Này! Nước vừa rồi hay đó!'], ouch: ['Ui da! Đừng ăn quân đó!', 'Không, bị ăn rồi!'],
      checked: ['Chiếu?! Khoan, khoan!', 'Á, Vua của mình!'], promo: ['Phong rồi?! Ngầu quá…', 'Mạnh lên rồi?! Không công bằng!'],
      smug: ['Hehe, mình thấy sơ hở rồi!', 'Cảm ơn món quà nhé!'], take: ['Cái này mình lấy!', 'Ăn được rồi!'],
      check: ['Chiếu!', 'Chiếu! Bạn đỡ sao đây?'], ahead: ['Mình đang vào phong độ!', 'Thế cờ có lợi cho mình!'],
      behind: ['Mình chưa bỏ cuộc đâu!', 'Vẫn chiến tiếp!'], win: ['Mình thắng! Ván hay lắm!', 'Chiến thắng! Chơi tiếp nhé!'],
      lose: ['Mình thua… bạn giỏi thật!', 'Bạn thắng rồi! Đánh hay lắm!'], undo: ['Đi lại à? Được thôi!'], hint: ['Dùng gợi ý à? Khôn đấy!']
    },
    fr: {
      start: ['Faisons une belle partie !', 'Prêt ? J\'arrive !'], idle: ['Hmm, à toi.', 'Prends ton temps.'],
      hit: ['Waouh, joli coup !', 'Hé ! C\'était bien joué !'], ouch: ['Aïe ! Pas cette pièce !', 'Nooon, tu l\'as prise !'],
      checked: ['Échec ?! Attends, attends !', 'Ah, mon Roi !'], promo: ['Promu ?! Trop classe…', 'Un bonus de puissance ?! Pas juste !'],
      smug: ['Hé hé, j\'ai vu une faille !', 'Merci pour le cadeau !'], take: ['Je prends ça !', 'Attrapé !'],
      check: ['Échec !', 'Échec ! Que vas-tu répondre ?'], ahead: ['Je suis lancé !', 'Ça tourne en ma faveur !'],
      behind: ['Je n\'abandonne pas encore !', 'Je me bats toujours !'], win: ['J\'ai gagné ! Belle partie !', 'Victoire ! On en refait une ?'],
      lose: ['J\'ai perdu… tu as été génial !', 'Tu m\'as eu ! Bien joué !'], undo: ['Reprendre ? D\'accord !'], hint: ['Un indice ? Malin !']
    },
    es: {
      start: ['¡Juguemos una buena partida!', '¿Listo? ¡Allá voy!'], idle: ['Mmm, te toca.', 'Tómate tu tiempo.'],
      hit: ['¡Uau, buena jugada!', '¡Eh! ¡Esa estuvo bien!'], ouch: ['¡Ay! ¡Esa pieza no!', '¡Nooo, me la has comido!'],
      checked: ['¿¡Jaque!? ¡Espera, espera!', '¡Ay, mi Rey!'], promo: ['¿¡Promovió!? Qué guay…', '¿¡Más poder!? ¡No es justo!'],
      smug: ['¡Je, vi un hueco!', '¡Gracias por el regalo!'], take: ['¡Me lo quedo!', '¡Capturado!'],
      check: ['¡Jaque!', '¡Jaque! ¿Cómo respondes?'], ahead: ['¡Estoy en racha!', '¡Esto va a mi favor!'],
      behind: ['¡Aún no me rindo!', '¡Sigo luchando!'], win: ['¡Gané! ¡Buena partida!', '¡Victoria! ¡Juguemos otra!'],
      lose: ['Perdí… ¡has estado genial!', '¡Me ganaste! ¡Bien jugado!'], undo: ['¿Deshacer? ¡Claro!'], hint: ['¿Una pista? ¡Listo!']
    },
    de: {
      start: ['Auf eine gute Partie!', 'Bereit? Ich komme!'], idle: ['Hmm, du bist dran.', 'Lass dir Zeit.'],
      hit: ['Wow, guter Zug!', 'Hey! Der war gut!'], ouch: ['Autsch! Nicht diese Figur!', 'Neiiin, du hast sie geschlagen!'],
      checked: ['Schach?! Warte, warte!', 'Iiih, mein König!'], promo: ['Umgewandelt?! So cool…', 'Ein Power-up?! Unfair!'],
      smug: ['Hehe, ich hab eine Lücke gesehen!', 'Danke für das Geschenk!'], take: ['Das nehme ich!', 'Erwischt!'],
      check: ['Schach!', 'Schach! Was antwortest du?'], ahead: ['Ich bin in Fahrt!', 'Es läuft für mich!'],
      behind: ['Ich gebe noch nicht auf!', 'Ich kämpfe weiter!'], win: ['Gewonnen! Gute Partie!', 'Sieg! Noch eine Runde!'],
      lose: ['Verloren… du warst toll!', 'Erwischt! Gut gespielt!'], undo: ['Zurücknehmen? Klar!'], hint: ['Ein Tipp? Clever!']
    }
  };
  /* 形勢バッジ（ドヤ顔・余裕・互角・焦り・大ピンチ） */
  const MOOD = {
    en: ['Smug', 'Relaxed', 'Even', 'Nervous', 'Panic'], zh: ['得意', '从容', '势均力敌', '着急', '大危机'],
    ko: ['의기양양', '여유', '호각', '초조', '대위기'], vi: ['Đắc ý', 'Thong dong', 'Cân bằng', 'Lo lắng', 'Nguy to'],
    fr: ['Fier', 'Serein', 'Égalité', 'Inquiet', 'Panique'], es: ['Chulo', 'Tranquilo', 'Igualado', 'Nervioso', 'Pánico'],
    de: ['Stolz', 'Gelassen', 'Ausgeglichen', 'Nervös', 'Panik']
  };
  const ja = () => !window.I18N || I18N.lang === 'ja';
  let key = 1, used = new Set(), last = '', tmr = 0;
  const $ = s => document.querySelector(s);
  function lines(tr) { return ja() ? ((L[key] || L[1])[tr] || (L[1][tr]) || []) : ((LN[I18N.lang] || {})[tr] || EN[tr] || []); }
  function pick(tr) {
    const ls = lines(tr); if (!ls.length) return '';
    const fresh = ls.filter(s => !used.has(s) && s !== last), pool = fresh.length ? fresh : ls.filter(s => s !== last);
    const s = (pool.length ? pool : ls)[Math.random() * (pool.length || ls.length) | 0]; used.add(s); last = s; return s;
  }
  function face(frame, mark) {
    const av = $('#oppAv'); if (!av) return;
    let el = window.Chars && Chars.has(key) ? Chars.art(key, frame) : null;
    if (el) { av.innerHTML = ''; av.appendChild(el); }
    else if (window.Art) av.innerHTML = Art.spirit(BY_LEVEL.indexOf(key) >= 0 ? BY_LEVEL.indexOf(key) : 0);
    av.dataset.mark = mark || '';
    av.classList.remove('rx'); void av.offsetWidth; if (mark) av.classList.add('rx');
  }
  /* しゃべる。tr はきっかけ（FACE のキー） */
  function say(tr, text) {
    const s = text || pick(tr); const f = FACE[tr] || [0, ''];
    face(f[0], f[1]);
    const b = $('#oppSay'); if (!b || !s) return;
    if (!ja()) b.setAttribute('data-noi18n', ''); else b.removeAttribute('data-noi18n');
    b.textContent = s; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
    b.dataset.tone = f[0] === 2 ? 'hurt' : f[0] === 1 ? 'pow' : '';
    try { if (window.FX) FX.sfx('talk'); } catch (e) { }
    clearTimeout(tmr); tmr = setTimeout(() => { if (b.dataset.tone) { b.dataset.tone = ''; face(0, ''); } }, 2600);
  }
  /* 形勢（自分＝プレイヤーから見た評価値）で相手の余裕を表示 */
  function mood(cp) {
    const m = $('#oppMood'); if (!m) return;
    const v = cp == null ? 0 : -cp; /* 相手から見た値 */
    const t = v > 800 ? ['ドヤ顔', 'up', 0] : v > 250 ? ['余裕', 'up', 1] : v < -800 ? ['大ピンチ', 'dn', 4] : v < -250 ? ['焦り', 'dn', 3] : ['互角', '', 2];
    m.setAttribute('data-noi18n', ''); m.textContent = ja() ? t[0] : (MOOD[I18N.lang] || MOOD.en)[t[2]]; m.dataset.t = t[1];
  }
  function setup(level) {
    key = BY_LEVEL[Math.max(0, Math.min(15, level))]; used = new Set(); last = '';
    face(0, ''); const b = $('#oppSay'); if (b) { b.textContent = ''; b.dataset.tone = ''; } mood(0);
    return key;
  }
  const info = level => { const k = BY_LEVEL[Math.max(0, Math.min(15, level))]; const c = window.Chars && Chars.C[k]; return { key: k, name: c ? c.name : '駒の精', seikaku: c ? c.seikaku : '', moji: c ? c.moji : '' }; };
  window.Rival = { setup, say, mood, face, info, pick, get key() { return key; }, BY_LEVEL };
})();
