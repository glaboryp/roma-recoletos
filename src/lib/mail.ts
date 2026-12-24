import nodemailer from 'nodemailer';
import { describe, type OrderRow } from './orders.ts';
import { euros } from './pricing.ts';

type NewOrder = {
  seller: { name: string; email: string | null };
  buyer: { name: string; phone: string };
  notes: string | null;
  total: number;
  items: { product: string; variant: string | null; qty: number }[];
  panelUrl: string;
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

// Mail apps drop stylesheets and web fonts, so the site's colours go inline.
const layout = (intro: string, body: string, outro: string, button: string, url: string) =>
  `<div style="background:#f3e5cf;padding:24px 12px;font:16px/1.5 Raleway,Arial,sans-serif;color:#22304d"><div style="max-width:520px;margin:0 auto">
<p style="margin:0 0 16px;font:bold 28px/1.1 Anton,Arial,sans-serif;text-transform:uppercase;color:#6b1517">¡Rumbo a Roma!</p>
<p style="margin:0 0 24px">${intro}</p>
${body}
<div style="height:16px"></div>
<p style="margin:0 0 16px">${outro}</p>
<a href="${esc(url)}" style="display:inline-block;padding:12px 24px;background:#6b1517;color:#f3e5cf;font-weight:bold;text-decoration:none">${button}</a>
</div></div>`;

const banner = (title: string, color: string) =>
  `<p style="margin:0 0 10px;padding:8px 16px;background:${color};color:#f3e5cf;font-weight:bold">${title}</p>`;

const box = (content: string) => `<div style="margin:0 0 10px;padding:14px 16px;background:#faf2e4">
${content}
</div>`;

const card = (o: Omit<PendingOrder, 'paid'>, notes: string | null = null) => box(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font:bold 16px/1.5 Raleway,Arial,sans-serif;color:#22304d"><tr><td>${esc(o.buyer_name)}</td><td align="right" valign="top" style="padding-left:12px;white-space:nowrap">${euros(o.total_cents)}</td></tr></table>
${o.buyer_phone ? `<a href="tel:${esc(o.buyer_phone)}" style="color:#4a5573">${esc(o.buyer_phone)}</a>` : ''}
${o.items.map((i) => `<div>${esc(describe(i))}</div>`).join('')}${notes ? `<div style="margin-top:10px"><b>Comentario:</b> ${esc(notes).replace(/\r?\n/g, '<br>')}</div>` : ''}`);

export function sellerNotice(o: NewOrder) {
  const lines = o.items.map((i) => `· ${i.qty} × ${i.product}${i.variant ? ` (${i.variant})` : ''}`);
  return {
    subject: `Nuevo pedido de ${o.buyer.name} · ${euros(o.total)}`,
    text: [
      `¡Hola, ${o.seller.name.split(' ')[0]}!`,
      '',
      `${o.buyer.name} ha hecho un pedido de tu parte:`,
      '',
      ...lines,
      '',
      `Total: ${euros(o.total)}`,
      `Móvil: ${o.buyer.phone}`,
      ...(o.notes ? [`Comentario: ${o.notes}`] : []),
      '',
      `Lo tienes en tus ventas: ${o.panelUrl}`,
      '',
      '¡Rumbo a Roma!',
    ].join('\n'),
    html: layout(
      `¡Hola, <b>${esc(o.seller.name.split(' ')[0])}</b>!<br><b>${esc(o.buyer.name)}</b> ha hecho un pedido de tu parte.`,
      `${banner('Nuevo pedido', '#22304d')}
${card({ buyer_name: o.buyer.name, buyer_phone: o.buyer.phone, items: o.items, total_cents: o.total }, o.notes)}`,
      'Lo tienes en tus ventas:',
      'Ver mis ventas',
      o.panelUrl,
    ),
  };
}

export function soldOutNotice(items: { product: string; variant: string }[], adminUrl: string) {
  const names = items.map((i) => `${i.product} (${i.variant})`);
  return {
    subject: `Agotado: ${names.join(', ')}`,
    text: [
      'Se acaba de agotar:',
      '',
      ...names.map((n) => `· ${n}`),
      '',
      `En la tienda ya sale como «No disponible». Si llegan más, cambia las existencias en ${adminUrl}`,
    ].join('\n'),
    html: layout(
      'Se acaba de agotar:',
      `${banner('Agotado', '#6b1517')}
${box(names.map((n) => `<div><b>${esc(n)}</b></div>`).join(''))}`,
      'En la tienda ya sale como «No disponible». Si llegan más, cambia las existencias:',
      'Ver productos',
      adminUrl,
    ),
  };
}

type PendingOrder = Pick<OrderRow, 'buyer_name' | 'buyer_phone' | 'items' | 'total_cents' | 'paid'>;

export function pendingNotice(seller: string, orders: PendingOrder[], panelUrl: string) {
  const name = seller.split(' ')[0];
  const sections = [
    { title: 'Ya pagados, falta entregarlos', color: '#22304d', hint: '', list: orders.filter((o) => o.paid) },
    {
      title: 'Sin pagar', color: '#6b1517', list: orders.filter((o) => !o.paid),
      hint: 'Pregunta a quien lo compró si ya ha pagado. Si es así, díselo a Tere Cuchet para que lo marque como pagado.',
    },
  ].filter((s) => s.list.length);
  const line = '────────────────────';
  return {
    subject: `Tienes ${orders.length} ${orders.length === 1 ? 'pedido' : 'pedidos'} sin entregar`,
    text: [
      `¡Hola, ${name}!`,
      '',
      'Estos son tus pedidos sin entregar:',
      '',
      ...sections.flatMap((s) => [
        line,
        `${s.title.toUpperCase()} (${s.list.length})`,
        ...(s.hint ? [s.hint] : []),
        '',
        ...s.list.flatMap((o) => [
          `${o.buyer_name} · ${euros(o.total_cents)}`,
          ...(o.buyer_phone ? [o.buyer_phone] : []),
          ...o.items.map((i) => `· ${describe(i)}`),
          '',
        ]),
      ]),
      line,
      `Si ya has entregado alguno, márcalo en tus ventas: ${panelUrl}`,
      '',
      '¡Rumbo a Roma!',
    ].join('\n'),
    html: layout(
      `¡Hola, <b>${esc(name)}</b>!<br>Estos son tus pedidos sin entregar.`,
      sections.map((s) => `${banner(`${s.title} (${s.list.length})`, s.color)}
${s.hint && `<p style="margin:0 0 12px">${s.hint}</p>`}
${s.list.map((o) => card(o)).join('\n')}`).join('\n<div style="height:16px"></div>\n'),
      'Si ya has entregado alguno, márcalo en tus ventas:',
      'Ver mis ventas',
      panelUrl,
    ),
  };
}

// Sends through the Recoletos Gmail account; without credentials it does nothing. In local dev every mail goes to that same account, never to real people. Tells whether it was sent.
async function send(to: string[], mail: { subject: string; text: string; html?: string }, what: string) {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, '');
  if (!user || !pass || !to.length) return false;
  try {
    const transport = nodemailer.createTransport({ service: 'gmail', auth: { user, pass }, connectionTimeout: 8000 });
    await transport.sendMail({ from: `"¡Rumbo a Roma!" <${user}>`, to: import.meta.env.DEV ? user : to, ...mail });
    return true;
  } catch (e) {
    // A failed notice must never lose the order, which is already saved.
    console.error(`No se pudo enviar ${what}`, e);
    return false;
  }
}

export const notifySeller = (o: NewOrder) =>
  send(o.seller.email ? [o.seller.email] : [], sellerNotice(o), 'el aviso a la vendedora');

export const notifyPending = (seller: { name: string; email: string }, orders: PendingOrder[], panelUrl: string) =>
  send([seller.email], pendingNotice(seller.name, orders, panelUrl), `el resumen a ${seller.name}`);

export const notifySoldOut = (to: string[], items: { product: string; variant: string }[], adminUrl: string) =>
  send(to, soldOutNotice(items, adminUrl), 'el aviso de agotado');
