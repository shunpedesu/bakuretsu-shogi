#!/usr/bin/env python3
# 多言語辞書 www/js/i18n-*.js を作る。
#   python tools/i18n/build_dict.py
# このあと必ず npm run i18n（tools/i18n/build_full.js）を実行し、full_<lang>.json の全訳を重ねる。
# これを忘れると6言語が英語まじりに戻る。
import json, os, sys
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)
from tr_ui import T
from tr_data import D

out_dir = os.path.join(here, '..', '..', 'www', 'js')

# --- English (base) ---
en = dict(T); en.update(D)
src = '/* 英語辞書（自動生成）*/\nwindow.I18N_DICT=window.I18N_DICT||{};\nwindow.I18N_DICT["en"] = ' + json.dumps(en, ensure_ascii=False, indent=0, sort_keys=True) + ';\n'
# backward compat
src += 'window.I18N_EN = window.I18N_DICT["en"];\n'
open(os.path.join(out_dir, 'i18n-en.js'), 'w', encoding='utf-8').write(src)
print('en: ' + str(len(en)) + ' entries')

# --- Other languages ---
LANGS = ['zh', 'ko', 'vi', 'fr', 'es', 'de']
for code in LANGS:
    try:
        mod = __import__(f'tr_{code}')
        lang_dict = dict(en)  # start from English as fallback
        lang_dict.update(mod.T)  # overlay language-specific
        src = '/* ' + code.upper() + ' 辞書（自動生成）*/\nwindow.I18N_DICT=window.I18N_DICT||{};\nwindow.I18N_DICT["' + code + '"] = ' + json.dumps(lang_dict, ensure_ascii=False, indent=0, sort_keys=True) + ';\n'
        open(os.path.join(out_dir, 'i18n-' + code + '.js'), 'w', encoding='utf-8').write(src)
        print(code + ': ' + str(len(lang_dict)) + ' entries (' + str(len(mod.T)) + ' translated)')
    except ImportError:
        print(code + ': skipped (no tr_' + code + '.py)')
