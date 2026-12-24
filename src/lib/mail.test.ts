import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pendingNotice, sellerNotice, soldOutNotice } from './mail.ts';

test('seller notice lists the order and how to reach the buyer', () => {
  const order = {
    seller: { name: 'Ana Zarzalejos', email: 'ana@gmail.com' },
    buyer: { name: 'Blanca Pérez', phone: '600111222' },
    notes: 'El segundo por la izquierda <b>\nGracias',
    total: 3000,
    items: [{ product: 'Calcetines largos', variant: 'Granate', qty: 2 }, { product: 'Fajín', variant: null, qty: 1 }],
    panelUrl: 'https://roma-recoletos.vercel.app/panel',
  };
  const { subject, text, html } = sellerNotice(order);
  assert.equal(subject, 'Nuevo pedido de Blanca Pérez · 30 €');
  for (const part of ['¡Hola, Ana!', '2 × Calcetines largos (Granate)', '1 × Fajín\n', 'Móvil: 600111222', 'Comentario: El segundo', '/panel']) {
    assert.ok(text.includes(part), part);
  }
  for (const part of ['<b>Ana</b>', '30 €', '2 × Calcetines largos granate', 'href="tel:600111222"', 'izquierda &#60;b&#62;<br>Gracias', 'href="https://roma-recoletos.vercel.app/panel"']) {
    assert.ok(html.includes(part), part);
  }
  assert.ok(!sellerNotice({ ...order, notes: null }).html.includes('Comentario'));
});

test('sold-out notice names each variant and where to restock', () => {
  const { subject, text, html } = soldOutNotice([{ product: 'Fajín', variant: 'Flores azules' }], 'https://x/admin/productos');
  assert.equal(subject, 'Agotado: Fajín (Flores azules)');
  assert.ok(text.includes('· Fajín (Flores azules)'));
  assert.ok(text.includes('https://x/admin/productos'));
  assert.ok(html.includes('Fajín (Flores azules)') && html.includes('href="https://x/admin/productos"'));
});

test('pending notice splits paid from unpaid orders and leaves out empty blocks', () => {
  const order = (buyer_name: string, paid: boolean, buyer_phone: string | null = '600111222') =>
    ({ buyer_name, buyer_phone, paid, total_cents: 1400, items: [{ product: 'Fajín', variant: 'Flores crema', qty: 1 }] });
  const both = pendingNotice('Mar Luján', [order('Clara', true), order('Marta', false), order('Rosa', true, null)], 'https://x/panel');
  assert.equal(both.subject, 'Tienes 3 pedidos sin entregar');
  const [paid, unpaid] = both.text.split('SIN PAGAR (1)');
  assert.ok(paid.includes('¡Hola, Mar!') && paid.includes('FALTA ENTREGARLOS (2)'));
  assert.ok(paid.includes('\nClara · 14 €\n600111222\n· 1 × Fajín flores crema\n\n') && paid.includes('\nRosa · 14 €\n· 1 × Fajín'));
  assert.ok(unpaid.includes('\nMarta · 14 €') && unpaid.includes('Tere Cuchet') && unpaid.includes('https://x/panel'));

  const { html } = pendingNotice('Mar Luján', [order('Eva <b>&', false)], 'https://x/panel');
  assert.ok(html.includes('Eva &#60;b&#62;&#38;') && html.includes('href="https://x/panel"') && !html.includes('Ya pagados'));

  const onlyPaid = pendingNotice('Mar Luján', [order('Clara', true)], 'https://x/panel');
  assert.equal(onlyPaid.subject, 'Tienes 1 pedido sin entregar');
  assert.ok(!onlyPaid.text.includes('SIN PAGAR'));
});
