// ネイティブ側で登録される Iap プラグインへの最小ラッパー。
// Web からは window.Capacitor.Plugins.Iap を直接使ってもよい。
import { registerPlugin } from '@capacitor/core';
export const Iap = registerPlugin('Iap');
