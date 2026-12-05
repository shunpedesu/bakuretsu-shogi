/* iOS subscriptions. Paid access comes only from verified StoreKit entitlements. */
(function (root) {
  'use strict';
  const IDS = Object.freeze({
    muki: 'jp.yorimichi.bakuretsushogi.muki.monthly',
    kanpeki: 'jp.yorimichi.bakuretsushogi.kanpeki.monthly'
  });
  const listeners = new Set();
  let plan = '';
  let products = {};
  let ready = false;
  const plugin = () => root.Capacitor && root.Capacitor.Plugins && root.Capacitor.Plugins.Iap;
  const emit = () => listeners.forEach(fn => fn(plan));
  const resolvePlan = items => {
    const ids = new Set((items || []).map(item => item.productId));
    return ids.has(IDS.kanpeki) ? 'kanpeki' : ids.has(IDS.muki) ? 'muki' : '';
  };

  async function refresh() {
    const native = plugin();
    if (!native) { plan = ''; emit(); return plan; }
    try {
      const result = await native.getEntitlements();
      plan = resolvePlan(result.products);
    } catch (_) {
      plan = '';
    }
    emit();
    return plan;
  }

  async function init() {
    const native = plugin();
    if (!native) { ready = true; emit(); return; }
    try {
      const result = await native.getProducts();
      products = Object.fromEntries((result.products || []).map(item => [item.productId, item]));
    } catch (_) { products = {}; }
    await refresh();
    try { await native.addListener('iapUpdated', refresh); } catch (_) { /* startup refresh still works */ }
    root.document.addEventListener('visibilitychange', () => {
      if (!root.document.hidden) refresh();
    });
    ready = true;
    emit();
  }

  async function purchase(tier) {
    const native = plugin();
    const productId = IDS[tier];
    if (!native || !productId || !products[productId]) return { status: 'unavailable' };
    try {
      const result = await native.purchase({ productId });
      if (result.status === 'purchased') await refresh();
      return { status: result.status, plan };
    } catch (_) { return { status: 'error' }; }
  }

  async function restore() {
    const native = plugin();
    if (!native) return { status: 'unavailable' };
    try {
      await native.restore();
      await refresh();
      return { status: plan ? 'restored' : 'none', plan };
    } catch (_) { return { status: 'error' }; }
  }

  root.Billing = {
    IDS, init, refresh, purchase, restore,
    get plan() { return plan; },
    get ready() { return ready; },
    get available() { return !!plugin(); },
    product(tier) { return products[IDS[tier]] || null; },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
  };
})(window);
