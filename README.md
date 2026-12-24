# ¡Rumbo a Roma!

Tienda de fajines y calcetines para el viaje de Semana Santa 2027 del centro universitario Recoletos.

- `/` tienda: se eligen colores y estampados (los packs se calculan solos), datos, de parte de quién vienes, y al enviar se enseña el Bizum.
- `/panel` cada vendedora ve sus pedidos, lo vendido, el material y lo que le queda para el viaje, y su enlace para WhatsApp (`/?de=<id>` deja elegida a la vendedora). Puede borrar un pedido suyo mientras no esté marcado como pagado.
- `/admin` gestión: totales por vendedora, marcar cada pedido como pagado a Tere (el número de la web) o fuera (efectivo o a otra persona), borrar pedidos, número de Bizum. `/admin/productos` y `/admin/personas` para editar productos y dar de alta Gmails.

Los días 1 y 15 a las 10:00 cada vendedora con pedidos sin entregar recibe un correo con ellos (`vercel.json` llama a `/api/resumen`). Para mandarlo en otro momento: `vercel schedules invoke resumen-pedidos`.

Astro (SSR en Vercel) + Neon Postgres + Better Auth (Google) + Vercel Blob para las fotos subidas.

## Desarrollo

```sh
docker run -d --name roma-pg -e POSTGRES_PASSWORD=roma -e POSTGRES_DB=roma -p 54330:5432 postgres:17
cp .env.example .env   # DATABASE_URL=postgres://postgres:roma@localhost:54330/roma, BETTER_AUTH_URL=http://localhost:4321
pnpm install
pnpm db:setup          # tablas + productos (+ vendedoras y pedidos del formulario, ver abajo)
pnpm dev
pnpm test              # cálculo de precios por packs
```

`pnpm db:setup` se puede repetir: crea lo que falte, solo carga datos si no hay productos y deja `ADMIN_EMAIL` como admin.

Las vendedoras y los pedidos del formulario de Google se cargan desde `scripts/pedidos-formulario.json`, que no está en el repo porque tiene datos personales de los compradores. Si no existe, se cargan solo los productos.

## Puesta en marcha

1. **Vercel**: importa el repo. En *Storage* añade **Neon** (crea `DATABASE_URL`) y **Blob** (crea `BLOB_READ_WRITE_TOKEN`).
2. **Google**: en Google Cloud Console → *APIs y servicios* → *Credenciales*, crea un *ID de cliente OAuth* de tipo aplicación web con la URI de redirección
   `https://TU-DOMINIO/api/auth/callback/google` (y `http://localhost:4321/api/auth/callback/google` para local). En la pantalla de consentimiento, publica la app: mientras esté en *Testing* solo pueden entrar los usuarios de prueba que añadas allí.
3. **Variables en Vercel**: `BETTER_AUTH_URL` (la URL pública), `BETTER_AUTH_SECRET` (`openssl rand -hex 32`), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `CRON_SECRET` (`openssl rand -hex 32`).
4. **Base de datos**: desde tu ordenador, con `scripts/pedidos-formulario.json` en su sitio, ejecuta una vez:
   ```sh
   vercel env pull .env.production.local --environment=production
   ADMIN_EMAIL=tu@gmail.com ADMIN_NAME=Recoletos node --env-file=.env.production.local scripts/db.mjs
   ```
   `DATABASE_URL`, `BLOB_READ_WRITE_TOKEN` los crea Vercel; `BETTER_AUTH_URL` es la URL pública y `BETTER_AUTH_SECRET` uno nuevo. `ADMIN_EMAIL` y `ADMIN_NAME` no hacen falta en Vercel.
5. Entra en `/entrar` con tu Gmail, pon el número de Bizum en *Pedidos* y añade los Gmails de cada una en *Personas*.

## Cómo funciona

- Solo pueden entrar los correos dados de alta en *Personas*; con rol *Gestión* ven todo, con *Vendedora* solo lo suyo.
- Precios por cantidad en formato `1x9, 2x16`: el total coge la combinación más barata sumando todas las variantes del mismo producto.
- El coste por unidad del producto vale para todas sus variantes, salvo las que tengan el suyo propio.
- Cada pedido guarda su total y su coste al hacerse; cambiar precios o costes solo afecta a pedidos nuevos.
- Las variantes con foto de detalle están en `src/assets/muestras/<variante>.webp`; las nuevas usan la primera foto del producto.
