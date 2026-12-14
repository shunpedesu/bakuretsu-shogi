/* 多言語辞書の全訳を www/js/i18n-<lang>.js へ組み込む（Python がない環境用。build_dict.py と同じ形式で出力）
     node tools/i18n/build_full.js
   ・英語辞書（www/js/i18n-en.js）を土台に、tools/i18n/full_<lang>.json（日本語 → 訳）を上書きする
   ・full_en.json は英語辞書への追加分（新しい画面の文など）。先に英語へ足してから各言語を作る
   ・訳のない項目は英語のまま残り、件数を表示する（0 件が目標） */
const fs = require('fs'), path = require('path');
const here = __dirname, out = path.join(here, '..', '..', 'www', 'js');
const load = f => { const w = {}; new Function('window', fs.readFileSync(f, 'utf8'))(w); return w.I18N_DICT; };
const sorted = o => Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]]));
/* build_dict.py（json.dumps indent=0, sort_keys）と同じ見た目で書く */
const dump = d => '{\n' + Object.entries(sorted(d)).map(([k, v]) => JSON.stringify(k) + ': ' + JSON.stringify(v)).join(',\n') + '\n}';
const write = (code, label, d, extra) => fs.writeFileSync(path.join(out, 'i18n-' + code + '.js'),
  '/* ' + label + '（自動生成）*/\nwindow.I18N_DICT=window.I18N_DICT||{};\nwindow.I18N_DICT["' + code + '"] = ' + dump(d) + ';\n' + (extra || ''));
const full = code => { const f = path.join(here, 'full_' + code + '.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}; };

const en = Object.assign({}, load(path.join(out, 'i18n-en.js')).en, full('en'));
write('en', '英語辞書', en, 'window.I18N_EN = window.I18N_DICT["en"];\n');
console.log('en: ' + Object.keys(en).length + ' entries');
for (const code of ['zh', 'ko', 'vi', 'fr', 'es', 'de']) {
  /* 以前の訳（tr_<lang>.py 由来。英語と違う値）は残し、その上に全訳を重ねる */
  const prevFile = path.join(out, 'i18n-' + code + '.js'), prev = fs.existsSync(prevFile) ? (load(prevFile)[code] || {}) : {};
  const kept = Object.fromEntries(Object.entries(prev).filter(([k, v]) => k in en && v !== en[k]));
  const f = full(code), d = Object.assign({}, en, kept, f);
  const miss = Object.keys(en).filter(k => !(k in f));
  const stray = Object.keys(f).filter(k => !(k in en));
  write(code, code.toUpperCase() + ' 辞書', d);
  console.log(code + ': ' + Object.keys(d).length + ' entries, ' + (Object.keys(en).length - miss.length) + ' translated' + (miss.length ? ', untranslated ' + miss.length + ' (e.g. ' + miss.slice(0, 3).join(' / ') + ')' : '') + (stray.length ? ', not in en ' + stray.length : ''));
}
