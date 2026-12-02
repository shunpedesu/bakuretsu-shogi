/* src と data を www（公開フォルダ）へ反映する。www/js/shogi.js などを手で編集しないこと */
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
const cp = (a, b) => { fs.mkdirSync(path.dirname(path.join(R, b)), { recursive: true }); fs.copyFileSync(path.join(R, a), path.join(R, b)); };
cp('src/shogi.js', 'www/js/shogi.js');
cp('src/engine.js', 'www/js/engine-lite.js');
cp('data/tsume.json', 'www/data/tsume.json');
for (const f of ['nx.json', 'lines.json']) if (fs.existsSync(path.join(R, 'data', f))) cp('data/' + f, 'www/data/' + f);
/* キャラ画像：chars/ 直下の正式画像だけを www/chars へ。drafts と reference は公開しない */
const cdir = path.join(R, 'chars'), wdir = path.join(R, 'www/chars'); fs.mkdirSync(wdir, { recursive: true });
const files = fs.existsSync(cdir) ? fs.readdirSync(cdir).filter(f => /\.(png|jpe?g|webp)$/i.test(f) && fs.statSync(path.join(cdir, f)).isFile()) : [];
for (const f of files) fs.copyFileSync(path.join(cdir, f), path.join(wdir, f));
fs.writeFileSync(path.join(wdir, 'manifest.json'), JSON.stringify(files));
/* BGMの差し替え曲：audio/bgm_<cool|calm|hype>.mp3 などを置けば www/audio へ（無ければ合成音で流れる） */
const adir = path.join(R, 'audio'), wa = path.join(R, 'www/audio'); fs.mkdirSync(wa, { recursive: true });
const aud = fs.existsSync(adir) ? fs.readdirSync(adir).filter(f => /^bgm_\w+\.(mp3|m4a|ogg)$/i.test(f)) : [];
for (const f of aud) fs.copyFileSync(path.join(adir, f), path.join(wa, f));
fs.writeFileSync(path.join(wa, 'manifest.json'), JSON.stringify(aud));
console.log('www を更新しました（キャラ画像 ' + files.length + ' 枚・差し替え曲 ' + aud.length + ' 曲）');
