# Hispana Percusión · web

Página de Hispana Percusión: HispanApp, el método *Los Ritmos del Flamenco*, cajones y Patreon.

- `public/` — la página (lo que se publica). `index.html` + `img/`.
- `wrangler.jsonc` — configuración de Cloudflare (Worker **hispana-web**, solo archivos estáticos).
- `patreon/worker.js` — copia del código del Worker **hispana-patreon**, que trae los últimos videos de Patreon. Ese Worker se edita en Cloudflare y usa el secreto `PATREON_TOKEN` (no va en este repositorio).

Cada cambio que se une a `main` se publica solo en Cloudflare.

## Cómo se publica

1. Se abre un pull request con el cambio.
2. Al hacer **Merge** a `main`, Cloudflare (Workers Builds) corre `npx wrangler deploy` y publica la carpeta `public/`.

## Medición (visitas y ventas)

- `public/js/medir.js` (en todas las páginas): guarda de dónde viene cada visitante (`utm_*` de los links marcados, o la red desde la que llega) y se lo pasa a los botones de compra de Polar (`utm_*` + `reference_id`). Polar lo guarda en la `metadata` de cada venta.
- Arriba del archivo están los IDs de **Clarity**, **Google Analytics 4** y el **píxel de Meta**. Vacío = no se carga. Aviso de cookies: en Europa no mide nada hasta que la persona acepta; en el resto mide y deja rechazar. Página `/cookies/`.
- Eventos: `begin_checkout`/`InitiateCheckout` al tocar comprar (Polar o Mercado Pago), `Contact` en WhatsApp y `purchase`/`Purchase` en `/gracias/` (una vez por `checkout_id`).
- Links marcados: bio `?utm_source=instagram&utm_medium=bio`; publicidad de Meta: en «Parámetros de URL» `utm_source=meta&utm_medium=paid&utm_campaign={{campaign.name}}&utm_content={{ad.name}}`.
