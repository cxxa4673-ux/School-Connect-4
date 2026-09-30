/**
 * Client aur server ke store endpoints ek doosre se match karein.
 *
 * Ek mismatch chup-chaap fail hota hai: seller "Payment received" dabata hai,
 * UI khush dikhata hai, par order cloud par kabhi paid nahi hota — aur student
 * ko access nahi milta. Isliye dono taraf ke path yahan pin kiye gaye hain.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const seller = readFileSync(resolve(process.cwd(), 'src/components/store/SellerPanel.tsx'), 'utf8');
const store = readFileSync(resolve(process.cwd(), 'src/components/store/BookStore.tsx'), 'utf8');
const server = readFileSync(resolve(process.cwd(), 'server.ts'), 'utf8');
const routes = readFileSync(resolve(process.cwd(), 'src/server/paymentRoutes.ts'), 'utf8');

describe('store endpoints', () => {
  it('payment router /api/payments par mount hai', () => {
    expect(server).toMatch(/app\.use\(\s*'\/api\/payments',/);
  });

  it('seller ka mark-paid client path server route se match karta hai', () => {
    expect(routes).toMatch(/router\.post\(\s*'\/store\/orders\/mark-paid'/);
    expect(seller).toContain("'/api/payments/store/orders/mark-paid'");
  });

  it('gateway status aur razorpay verify ke paths sahi hain', () => {
    expect(routes).toMatch(/router\.get\(\s*'\/status'/);
    expect(seller).toContain("'/api/payments/status'");
    expect(routes).toMatch(/router\.post\(\s*'\/razorpay\/verify'/);
    expect(store).toContain("'/api/payments/razorpay/verify'");
  });

  it('mark-paid buyer apne aap ko paid nahi bana sakta (server ownership check)', () => {
    // Route me seller/author verification hona zaroori hai, warna koi bhi
    // apne order ko 'paid' kar sakta hai (free access).
    expect(routes).toMatch(/seller_id/);
    expect(routes).toMatch(/not_your_book/);
    expect(routes).toMatch(/author_id/);
  });

  it('seller ka cancel client path server route se match karta hai', () => {
    expect(routes).toMatch(/router\.post\(\s*'\/store\/orders\/cancel'/);
    expect(seller).toContain("'/api/payments/store/orders/cancel'");
    // Paid/refunded order cancel na ho — warna wo order "cancel" dikhakar access
    // ka hisaab hi bigaad deta.
    expect(routes).toMatch(/not_cancellable/);
  });

  it('razorpay order route maujood hai', () => {
    expect(routes).toContain("'/razorpay/order'");
  });

  it('refund, support aur pending-expiry client paths server route se match karte hain', () => {
    expect(routes).toMatch(/router\.post\(\s*'\/store\/orders\/refund'/);
    expect(seller).toContain("'/api/payments/store/orders/refund'");

    expect(routes).toMatch(/router\.post\(\s*'\/store\/orders\/support'/);
    expect(store).toContain("'/api/payments/store/orders/support'");

    expect(routes).toMatch(/router\.post\(\s*'\/store\/orders\/support\/resolve'/);
    expect(seller).toContain("'/api/payments/store/orders/support/resolve'");

    expect(routes).toMatch(/router\.post\(\s*'\/store\/orders\/expire'/);
    expect(store).toContain("'/api/payments/store/orders/expire'");
  });

  it('refund sirf paid order par chalta hai aur seller/author ownership check karta hai', () => {
    expect(routes).toMatch(/not_refundable/);
    expect(routes).toMatch(/orderAndAuthorizeSeller/);
  });

  it('pending order expiry client-side age par bharosa nahi karti — server khud created_at se ganta hai', () => {
    expect(routes).toMatch(/PENDING_ORDER_EXPIRY_HOURS/);
    expect(routes).toMatch(/not_old_enough/);
  });
});
