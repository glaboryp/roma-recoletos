import { q, tx } from './db.ts';

export type OrderRow = {
  id: string; seller_id: number; seller_name: string; buyer_name: string; buyer_email: string | null;
  buyer_phone: string | null; notes: string | null; total_cents: number; cost_cents: number; paid: boolean; paid_outside: boolean; delivered: boolean;
  created_at: Date; items: { product: string; variant: string | null; qty: number }[];
};

export const listOrders = (where = '', params: unknown[] = []) =>
  q<OrderRow>(
    `select o.*, p.name seller_name,
       coalesce(json_agg(json_build_object('product', pr.name, 'variant', i.variant, 'qty', i.qty) order by i.id)
         filter (where i.id is not null), '[]') items
     from orders o
     join people p on p.id = o.seller_id
     left join order_items i on i.order_id = o.id
     left join products pr on pr.id = i.product_id
     ${where}
     group by o.id, p.name
     order by o.created_at desc`,
    params,
  );

/** With `sellerId`, only deletes that seller's order and only while it is unpaid. */
export const deleteOrder = (id: string, sellerId: number | null = null) =>
  tx(async (c) => {
    const found = await c.query('select 1 from orders where id = $1 and ($2::int is null or (seller_id = $2 and not paid)) for update', [id, sellerId]);
    if (!found.rowCount) return;
    // A deleted order gives its units back to the variants that keep count.
    const { rows } = await c.query('delete from order_items where order_id = $1 returning product_id, variant, qty', [id]);
    for (const i of rows) {
      await c.query(
        `update products set variant_stock = jsonb_set(variant_stock, array[$2::text], to_jsonb((variant_stock->>$2)::int + $3))
         where id = $1 and variant_stock ? $2`,
        [i.product_id, i.variant, i.qty],
      );
    }
    await c.query('delete from orders where id = $1', [id]);
  });

export const describe = (i: OrderRow['items'][number]) =>
  `${i.qty} × ${i.product}${i.variant ? ` ${i.variant.toLowerCase()}` : ''}`;

export const shortDate = (d: Date) =>
  new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', timeZone: 'Europe/Madrid' }).format(d);

export const isUuid = (s: string | undefined) => !!s && /^[0-9a-f-]{36}$/i.test(s);
