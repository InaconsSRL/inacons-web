# CLAUDE.md — INACONS Web

Sitio corporativo de INACONS S.R.L. (ingeniería y construcción, Perú).
Astro 7 en modo estático. Sin framework de UI, sin backend, sin base de datos. Dependencias:
`astro` y `@astrojs/sitemap`. Lo único con servidor es el receptor de los formularios
(contacto y Canal Ético), un Cloudflare Worker aparte en `workers/contacto/`.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Dev server en http://localhost:4321 |
| `npm run build` | Genera `dist/` |
| `npm run preview` | Sirve el build local |
| `npm run check` | Tipos y esquemas de contenido (`astro check`); el CI lo corre antes de subir nada |
| `npm run verificar` | Después del build: hashes de la CSP, regla 1 y enlaces internos sobre `dist/` (`scripts/verificar-dist.mjs`); el CI corta si falla |
| `npm test` y `npm run check` en `workers/contacto/` | Pruebas (Vitest) y tipos del Worker; el CI también los corre |

Node ≥ 22.12.0. El deploy es automático al hacer push a `main` — ver [docs/deploy.md](docs/deploy.md).

## Dónde va cada cosa

| Necesitas tocar | Archivo |
|---|---|
| Tokens, utilidades, estilos que cruzan componentes | `src/styles/design-system.css` |
| Ver los componentes que ya existen | `/sistema/` (solo con `npm run dev`; no sale en el build) — referencia viva, se pinta con el CSS real |
| Comportamiento del sitio | `src/scripts/main.ts` (funciones `init*` aisladas) |
| Head, nav, footer, meta OG, JSON-LD | `src/layouts/BaseLayout.astro` |
| Contacto, cifras del brochure, proyectos por ciudad | `src/data/empresa.ts` |
| Servicios / proyectos / recursos / certificaciones | `src/content/<colección>/*.md` — nunca hardcodear en la página |
| Schemas de las colecciones | `src/content.config.ts` |
| Fotos que se muestran en páginas | `src/assets/imagenes/` + `astro:assets` |
| Archivos que conservan su URL (PDF, vídeo, logos SVG, flyers) | `public/assets/` |
| Iconos | `src/lib/iconos.ts` + `<Icono nombre="…" />` |
| Formularios de contacto y Canal Ético | `src/pages/contacto.astro`, `src/pages/canal-etico.astro`; receptor en `workers/contacto/` (a quién llega cada reporte: `src/canal.ts`). Contrato en [docs/contenido.md](docs/contenido.md), puesta en marcha en [docs/deploy.md](docs/deploy.md) |
| Redirecciones, caché, cabeceras | `public/.htaccess` |

Detalle en [docs/arquitectura.md](docs/arquitectura.md).

## Reglas duras

**1. El `<style>` de una página Astro solo alcanza al markup que esa página escribe.**
Astro le pega `data-astro-cid-XXXX` al último selector. Falla en silencio —el build pasa,
el CSS se emite, el selector no engancha con nada— en dos casos que ya rompieron este repo:

- Elementos inyectados por JS (el SVG del mapa): el estilo va en el propio JS, con
  `element.style.…`.
- Elementos que renderiza un componente hijo (`.cards-row > *` con hijos `MediaCard`, el
  `<Content />` de una colección): el estilo va en `design-system.css`, dentro del
  componente, con `:global()`, o como custom property inline desde la página
  (`style="--card-ratio: 4/5"`), que sí atraviesa.

`<Image>` de `astro:assets` es la excepción: recibe el atributo de scope de la página.
Se verifica con `npm run build && npm run verificar`: cada selector de página tiene que
encontrar al menos un elemento en el HTML generado, y el CI corta si alguno no lo hace. El
grep que había aquí no servía: buscaba `] > [` con espacios y el CSS sale minificado.
Contenido que hoy los datos no pintan (los sellos ISO) se declara en `CONDICIONALES` del
script, con el motivo.

**2. Los valores salen de los tokens, y los componentes del sistema.** Si un tamaño,
espaciado o color no viene de una custom property de `design-system.css`, es un bug. El
naranja `--c-accent` solo va sobre fondo oscuro (sobre claro da 2.93:1 y no pasa AA);
sobre claro se usa `--c-accent-ink`. Texto sobre `--c-accent` va en `--c-primary`, nunca
en blanco.

Una página nueva no define estilos de campo, botón, aviso, superficie ni lista: abrir
`/sistema/` primero. Si falta uno, se agrega al sistema y después se usa.

**3. El contenido dinámico viene de `src/content/` y los datos de empresa de
`src/data/empresa.ts`.** Servicios, proyectos y recursos nunca se escriben a mano en el
HTML. El orden del menú lo da el campo `menu` de cada servicio.

**4. `#peruMapContainer` no puede quedar en `display:none` en ningún breakpoint.**
`initCoverageMap()` mide con `getBBox()`; sobre un elemento sin caja devuelve ceros y los
pines desaparecen sin error. Ocultar por opacidad es seguro, por display no.

**5. Las cifras corporativas se copian del brochure, tal cual.** Fuente:
`public/assets/documentos/brochure_inacons.pdf`. Viven solo en `src/data/empresa.ts`. No
se agregan cifras que el brochure no declare ni se redondean.

**6. Las reglas de `/r/` y `/empresa/` en `.htaccess` llevan `[NC]` y se quedan.** Hay QR
impresos codificados en MAYÚSCULAS (`/R/CANAL_ETICO`); sin `[NC]` el papel da 404 aunque
tecleado en minúsculas funcione. Son 302 a propósito: el sistema nuevo de QR tomará `/r/`.

**7. Nada secreto en el repositorio.** Todo lo que lleve prefijo `PUBLIC_` termina dentro
del JavaScript público. Credenciales (FTP) solo en los secrets de GitHub.

**8. `/contacto/` no va en el menubar principal.** El menú nombra lo que la empresa
*es*; contactar es una acción. Vive como botón a la derecha de la cabecera (fuera del
`<nav>`, junto a Brochure y Accesos), en el menú móvil y en el pie. Como la cabecera se
aparta al bajar, **toda página de cara al cliente cierra con `<CtaBand>`**.

## Convenciones

- Los comentarios explican **por qué** una decisión es como es, no qué hace la línea ni
  qué cambió (`// Agregado para X` no).
- No crear archivos `.md` nuevos salvo que se pidan.
- Enlaces internos **siempre con barra final** (`/servicios/`).
- Fotos en `src/assets/` con `<Image>`; nunca `<img>` a una foto de `public/`.
- Preguntar si los placeholders son temporales antes de hardcodear datos.
- Al repositorio sube solo lo necesario: nada de reportes, volcados ni configuración local
  (`.gitignore`).

## Referencia de diseño

Grandes constructoras (**Bechtel**, ACCIONA, Ferrovial, Skanska): secciones claro/oscuro
alternadas, tipografía grande, fotografía protagonista y KPIs integrados en el layout. La
identidad propia es la de un plano de obra: retícula de doce columnas, filetes finos,
numeración técnica y marcas de esquina (ver [docs/arquitectura.md](docs/arquitectura.md#css)).
Titulares en Manrope y en caja normal, texto en Inter; el naranja, solo para la acción
principal, los filetes y los números.

## Documentación

| Doc | Contenido |
|---|---|
| [docs/arquitectura.md](docs/arquitectura.md) | Estructura, datos compartidos, CSS, `main.ts`, el mapa y los contratos que un rediseño no puede romper |
| [docs/contenido.md](docs/contenido.md) | Colecciones, imágenes, cifras y contrato del formulario |
| [docs/deploy.md](docs/deploy.md) | CI/CD, dominios, `.htaccess`, indexación |
| [docs/bitacora.md](docs/bitacora.md) | Lista única de pendientes (arriba) y qué se hizo en cada sesión y por qué |

Los pendientes viven solo en la bitácora: no se abren listas paralelas en otros documentos
ni en archivos sueltos.
