# App instalable, enlaces para compartir y páginas de error

## App instalable (PWA)

LeeContigo se puede añadir a la pantalla de inicio en Android, iOS y escritorio. El manifiesto (`app/manifest.ts`) declara nombre, colores, idioma y accesos directos a Cuentos, Mis lecturas y Acompañar. Los iconos salen del logo con `node scripts/generar-iconos-pwa.mjs`: 192 y 512 px, una versión *maskable* con el libro dentro de la zona segura y el icono de Apple. El navegador ofrece la instalación por su cuenta; no se muestra un aviso propio, para no interrumpir la lectura.

El service worker (`public/sw.js`) solo se registra en compilaciones de producción y:

- **Nunca guarda páginas ni respuestas de la API.** En casa y en el colegio los dispositivos se comparten, y los datos de lectura pertenecen a un adulto o lector. Las páginas siempre vienen de la red.
- Guarda recursos públicos y versionados (`/_next/static`, ilustraciones, Luma e iconos), con un máximo de 160 entradas y limpieza de versiones anteriores.
- Sin conexión, muestra `public/offline.html`: una página estática con Luma que recuerda que el marcador se guarda en el dispositivo y permite reintentar. Es HTML simple a propósito: una página de Next intentaría navegar a la dirección que falló y se quedaría cargando.
- Se sirve sin caché y con una política de contenido propia (`next.config.ts`).

Las pruebas de Playwright bloquean el service worker por defecto, porque `page.route` no intercepta lo que responde el worker. `tests/e2e/app-instalable.spec.ts` lo permite y comprueba el manifiesto, los iconos, la página sin conexión y que la caché no contiene ninguna página.

## Enlaces para compartir

Cada enlace compartido por WhatsApp, redes o correo muestra una tarjeta de 1200 × 630 con el logo, un título, una frase y una ilustración (`lib/og-card.tsx`):

| Enlace | Tarjeta |
| --- | --- |
| Inicio y cualquier página sin tarjeta propia | «Cuentos para leer a tu ritmo» |
| `/leer/<cuento>` | Título, tema, minutos y frase del cuento, con la primera escena de **su** ilustración |
| `/planes`, `/colegios`, `/presentacion`, `/muestra` | Mensaje propio de cada página |

Las tarjetas se generan al compilar, incluida una por cuento. `metadataBase` toma `LEECONTIGO_APP_ORIGIN` o el dominio de producción de Vercel para construir direcciones absolutas. Los cuentos exigen sesión, pero la respuesta incluye sus etiquetas antes de redirigir, así que la vista previa muestra el cuento y no la pantalla de acceso. Las páginas privadas (aula, panel, lector) no muestran datos en las vistas previas.

## Páginas de error

- **404** (`app/not-found.tsx`): Luma «buscó por todo el bosque», con enlaces a Cuentos, Inicio y Ayuda. Devuelve el estado 404 y no se indexa.
- **Error al cargar** (`app/error.tsx` y `app/global-error.tsx`): explica que la lectura está a salvo, permite reintentar e ir a Cuentos o al Inicio. Si el servidor aporta un código de error, la persona adulta puede enviarlo a soporte con un enlace de correo ya preparado.
- **Sin conexión** (`public/offline.html`), descrita arriba.
