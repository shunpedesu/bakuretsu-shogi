const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const code = fs.readFileSync(require('node:path').join(__dirname, '../www/js/billing.js'), 'utf8');

function load(native) {
  const listeners = {};
  const window = {
    document: { hidden: false, addEventListener(name, fn) { listeners[name] = fn; } },
    Capacitor: native ? { Plugins: { Iap: native } } : undefined
  };
  vm.runInNewContext(code, { window });
  return { billing: window.Billing, listeners };
}

const muki = 'jp.yorimichi.bakuretsushogi.muki.monthly';
const kanpeki = 'jp.yorimichi.bakuretsushogi.kanpeki.monthly';

(async () => {
  const web = load().billing;
  await web.init();
  assert.equal(web.plan, '');
  assert.equal((await web.purchase('muki')).status, 'unavailable');

  let owned = [];
  const native = {
    async getProducts() { return { products: [
      { productId: muki, price: '¥500', title: 'ムキムキ' },
      { productId: kanpeki, price: '¥700', title: 'カンペキ' }
    ] }; },
    async getEntitlements() { return { products: owned }; },
    async purchase({ productId }) { owned = [{ productId }]; return { status: 'purchased' }; },
    async restore() { owned = [{ productId: kanpeki }]; return { products: owned }; },
    async addListener() {}
  };
  const { billing, listeners } = load(native);
  await billing.init();
  assert.equal(billing.plan, '');
  assert.equal(billing.product('muki').price, '¥500');
  assert.equal((await billing.purchase('muki')).status, 'purchased');
  assert.equal(billing.plan, 'muki');
  assert.equal((await billing.restore()).status, 'restored');
  assert.equal(billing.plan, 'kanpeki');
  owned = [];
  listeners.visibilitychange();
  await billing.refresh();
  assert.equal(billing.plan, '');
  console.log('billing: verified entitlement flow passed');
})().catch(error => { console.error(error); process.exitCode = 1; });
