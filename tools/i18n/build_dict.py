#!/usr/bin/env python3
# 英語辞書 www/js/i18n-en.js を作る。訳を足したり直したりしたら tr_ui.py / tr_data.py を編集して、
#   python tools/i18n/build_dict.py
# を実行する。画面に新しい日本語を足したときは、英語表示で I18N.missing（ブラウザのコンソール）に未訳が出る。
import json, os, sys
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)
from tr_ui import T
from tr_data import D
d = dict(T); d.update(D)
out = os.path.join(here, '..', '..', 'www', 'js', 'i18n-en.js')
src = '/* 英語辞書（自動生成：tools/i18n/build_dict.py から）。キー＝日本語の表示断片、値＝英語 */\nwindow.I18N_EN = ' + json.dumps(d, ensure_ascii=False, indent=0, sort_keys=True) + ';\n'
open(out, 'w', encoding='utf-8').write(src)
print(len(d), 'entries ->', os.path.normpath(out))
