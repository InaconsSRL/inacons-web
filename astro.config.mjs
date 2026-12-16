// @ts-check
import { defineConfig, envField, fontProviders } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { PRIVACIDAD_PUBLICADA } from './src/data/empresa.ts';

// Secciones fuera del sitemap. Se compara el PRIMER segmento de la ruta: una
// futura /proyectos/recursos-hidricos/ no debe caer aquí por contener la palabra.
//   recursos → material interno con `noindex`. No va en robots.txt: una URL
//              bloqueada ahí no se rastrea y nadie llega a leer su noindex.
//   privacidad → borrador hasta que lo apruebe el abogado. Entra o sale con
//              PRIVACIDAD_PUBLICADA (src/data/empresa.ts), el mismo interruptor
//              que la indexa y la enlaza.
//   mineria  → landing del stand de Expomina, destino de los QR impresos. Va con
//              `noindex, follow` para no competir con /servicios/mineria/; los
//              QR siguen funcionando. Si la empresa quiere posicionarla, se
//              quita de aquí y de su <BaseLayout robots>.
const SECCIONES_PRIVADAS = new Set([
  'recursos',
  'mineria',
  ...(PRIVACIDAD_PUBLICADA ? [] : ['privacidad']),
]);

export default defineConfig({
  // Única fuente del dominio: canonical, sitemap, Open Graph y JSON-LD salen
  // de aquí. El dominio corto solo redirige la raíz, por eso no es este.
  site: 'https://home.inacons.com.pe',

  // Apache sirve /ruta/index.html y responde 301 a /ruta. Con 'always' el
  // servidor de desarrollo avisa de cualquier enlace interno sin barra final.
  trailingSlash: 'always',

  // Precarga la página de destino al pasar el cursor sobre un enlace interno
  // (o al enfocarlo). Astro no distingue páginas de archivos: todo enlace a
  // /assets/ (PDF, flyers) lleva data-astro-prefetch="false", o rozar
  // "Descargar Brochure" baja 4,8 MB que nadie pidió.
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },

  // Manrope (titulares y cifras) e Inter (texto e interfaz) se descargan en el
  // build y se sirven desde /_astro/: el visitante no conecta con Google (su IP
  // no sale del sitio) y las fuentes se cachean con el resto de activos con
  // hash. Solo los pesos que el sistema usa: cada peso de más es un archivo.
  fonts: [
    {
      provider: fontProviders.google(),
      name: 'Manrope',
      cssVariable: '--font-manrope',
      weights: [600, 700, 800],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['sans-serif'],
    },
    {
      provider: fontProviders.google(),
      name: 'Inter',
      cssVariable: '--font-inter',
      weights: [400, 500, 600, 700],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['sans-serif'],
    },
  ],

  // Variables validadas en el build y tipadas en `astro:env/client`.
  env: {
    schema: {
      // Destino del formulario de /contacto/ (POST, JSON). Vacía → mailto.
      PUBLIC_CONTACT_ENDPOINT: envField.string({ context: 'client', access: 'public', optional: true }),
      // Clave de sitio de Cloudflare Turnstile. Solo se usa si hay endpoint.
      PUBLIC_TURNSTILE_SITE_KEY: envField.string({ context: 'client', access: 'public', optional: true }),
      // Token de Cloudflare Web Analytics (sin cookies). Vacía → sin analítica.
      PUBLIC_ANALYTICS_TOKEN: envField.string({ context: 'client', access: 'public', optional: true }),
    },
  },

  integrations: [
    sitemap({
      filter: (page) => !SECCIONES_PRIVADAS.has(new URL(page).pathname.split('/')[1]),
    }),
  ],
});
