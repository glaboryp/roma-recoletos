import type { APIRoute } from 'astro';
import { q } from '../../lib/db.ts';
import { notifyPending } from '../../lib/mail.ts';
import { listOrders } from '../../lib/orders.ts';

// Called by the schedule in vercel.json, which sends CRON_SECRET.
export const GET: APIRoute = async ({ request }) => {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return new Response(null, { status: 401 });
  // The first round went out by hand in December, so the scheduled ones start on 15 January.
  if (new Date().toISOString().startsWith('2027-01-01')) return Response.json({ skipped: true });

  const sellers = await q<{ id: number; name: string; email: string }>('select id, name, email from people where active and email is not null order by name');
  const orders = await listOrders('where not o.delivered');
  const panelUrl = new URL('/panel', process.env.BETTER_AUTH_URL).href;
  const sent: string[] = [];
  const failed: string[] = [];
  for (const s of sellers) {
    const mine = orders.filter((o) => o.seller_id === s.id);
    if (mine.length) ((await notifyPending(s, mine, panelUrl)) ? sent : failed).push(s.name);
  }
  console.log(`Resumen de pedidos: ${sent.length} enviados, ${failed.length} fallidos`);
  return Response.json({ sent, failed }, { status: failed.length ? 500 : 200 });
};
