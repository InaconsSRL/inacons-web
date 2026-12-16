/*
  main.ts — comportamiento compartido por todas las páginas.
  ─────────────────────────────────────────────────────────────────
  BaseLayout lo importa en un <script> procesado: Astro lo empaqueta,
  lo minifica y le pone hash, y sale como módulo (diferido).

  Cada init* se ejecuta aislado: un error en uno no impide que corran
  los demás (un fallo en el botón de pausa no debe dejar la página sin mapa).
*/

const reducirMovimiento = matchMedia('(prefers-reduced-motion: reduce)').matches;
const comportamientoScroll: ScrollBehavior = reducirMovimiento ? 'auto' : 'smooth';

/* ─── Animaciones de entrada (data-aos) ─── */
function initScrollAnimations() {
  const elementos = document.querySelectorAll<HTMLElement>('[data-aos]');
  if (!elementos.length) return;
  // Apaga el respaldo de scroll-animations.css que muestra todo si este script no corre.
  document.documentElement.classList.add('aos-listo');

  const observer = new IntersectionObserver((entradas) => {
    for (const entrada of entradas) {
      if (!entrada.isIntersecting) continue;
      const el = entrada.target as HTMLElement;
      const { aosDuration, aosDelay } = el.dataset;
      if (aosDuration) el.style.setProperty('--aos-duration', `${aosDuration}ms`);
      if (aosDelay) el.style.setProperty('--aos-delay', `${aosDelay}ms`);
      el.classList.add('aos-animate');
      observer.unobserve(el);
    }
  }, { threshold: 0.1, rootMargin: '0px 0px -60px 0px' });

  elementos.forEach((el) => observer.observe(el));
}

/*
  ─── Contadores ───
  El contrato es [data-counter] (más data-prefix y data-suffix opcionales).
  El HTML ya trae la cifra final: sin JS o con movimiento reducido se queda así.
*/
function initCounters() {
  const contadores = document.querySelectorAll<HTMLElement>('[data-counter]');
  if (!contadores.length || reducirMovimiento) return;

  const animar = (el: HTMLElement) => {
    const objetivo = Number.parseInt(el.dataset.counter ?? '', 10);
    if (!Number.isFinite(objetivo)) return;
    const { prefix = '', suffix = '' } = el.dataset;
    const duracion = 1400;
    let inicio = 0;

    const paso = (t: number) => {
      inicio ||= t;
      const progreso = Math.min((t - inicio) / duracion, 1);
      const valor = Math.floor((1 - (1 - progreso) ** 3) * objetivo);
      el.textContent = `${prefix}${progreso < 1 ? valor : objetivo}${suffix}`;
      if (progreso < 1) requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  };

  const observer = new IntersectionObserver((entradas) => {
    for (const entrada of entradas) {
      if (!entrada.isIntersecting) continue;
      animar(entrada.target as HTMLElement);
      observer.unobserve(entrada.target);
    }
  }, { threshold: 0.3 });

  contadores.forEach((c) => observer.observe(c));
}

/* ─── Menú móvil (acordeón + trampa de foco) ─── */
function initMobileMenu() {
  const toggle = document.getElementById('menuToggle');
  const menu = document.getElementById('mobileMenu');
  const cerrar = document.getElementById('mobileMenuClose');
  if (!toggle || !menu) return;

  const ENFOCABLES = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
  let trampa: ((e: KeyboardEvent) => void) | null = null;

  // aria-modal no basta: varios lectores de pantalla siguen leyendo lo de
  // detrás, y un clic en el hueco del overlay no es lo único que lo alcanza.
  // inert saca el fondo del orden de tabulación y del árbol de accesibilidad.
  // #mobileMenu es hermano de estos (BaseLayout), no queda dentro de ninguno.
  const fondo = [...document.querySelectorAll<HTMLElement>('.skip-link, #header, #contenido, .footer, #backToTop')];

  const resetDesplegables = () => {
    menu.querySelectorAll('.mobile-dropdown').forEach((d) => {
      d.classList.remove('open');
      d.querySelector('.mobile-dropdown-toggle')?.setAttribute('aria-expanded', 'false');
    });
  };

  const abrir = () => {
    menu.classList.add('active');
    document.body.classList.add('menu-open');
    toggle.setAttribute('aria-expanded', 'true');
    fondo.forEach((el) => { el.inert = true; });
    resetDesplegables();

    const enfocables = [...menu.querySelectorAll<HTMLElement>(ENFOCABLES)]
      .filter((el) => getComputedStyle(el).display !== 'none');
    const primero = enfocables[0];
    const ultimo = enfocables.at(-1);
    trampa = (e) => {
      if (e.key !== 'Tab') return;
      if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo?.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero?.focus(); }
    };
    menu.addEventListener('keydown', trampa);
    cerrar?.focus();
  };

  const cerrarMenu = () => {
    menu.classList.remove('active');
    document.body.classList.remove('menu-open');
    toggle.setAttribute('aria-expanded', 'false');
    resetDesplegables();
    if (trampa) menu.removeEventListener('keydown', trampa);
    trampa = null;
    // Antes de devolver el foco: un elemento inert no puede recibirlo, y el
    // botón del menú vive dentro de #header.
    fondo.forEach((el) => { el.inert = false; });
    toggle.focus();
  };

  toggle.addEventListener('click', abrir);
  cerrar?.addEventListener('click', cerrarMenu);
  menu.querySelector('.mobile-menu-overlay')?.addEventListener('click', cerrarMenu);
  menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', cerrarMenu));

  menu.querySelectorAll('.mobile-dropdown').forEach((desplegable) => {
    const boton = desplegable.querySelector('.mobile-dropdown-toggle');
    boton?.addEventListener('click', (e) => {
      e.preventDefault();
      boton.setAttribute('aria-expanded', String(desplegable.classList.toggle('open')));
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu.classList.contains('active')) cerrarMenu();
  });
}

/*
  ─── Desplegable de Servicios (escritorio) ───
  Se abre con :hover y :focus-within, sin JavaScript. Lo único que el CSS no
  puede hacer es cerrarlo con Esc mientras el foco o el cursor siguen encima
  (WCAG 1.4.13): .dropdown--cerrado lo fuerza cerrado hasta que se sale.
*/
function initNavDropdown() {
  document.querySelectorAll<HTMLElement>('.nav .dropdown').forEach((desplegable) => {
    desplegable.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      desplegable.classList.add('dropdown--cerrado');
      desplegable.querySelector<HTMLElement>(':scope > a')?.focus();
    });
    const reabrir = () => desplegable.classList.remove('dropdown--cerrado');
    desplegable.addEventListener('mouseleave', reabrir);
    desplegable.addEventListener('focusout', (e) => {
      if (!desplegable.contains(e.relatedTarget as Node | null)) reabrir();
    });
  });
}

/*
  ─── Cabecera ───
  Transparente sobre la foto del hero; al bajar pasa a sólida (.scrolled) y se
  aparta mientras se sigue bajando (.hidden). Vuelve en cuanto se sube.
*/
function initHeaderScroll() {
  const header = document.getElementById('header');
  if (!header) return;

  let ultimoY = window.scrollY;
  let pendiente = false;

  const actualizar = () => {
    const y = window.scrollY;
    header.classList.toggle('scrolled', y > 24);
    // El margen de 6px evita que un temblor del dedo la esconda y la muestre.
    if (y <= 160) header.classList.remove('hidden');
    else if (Math.abs(y - ultimoY) > 6) header.classList.toggle('hidden', y > ultimoY);
    ultimoY = y;
    pendiente = false;
  };

  window.addEventListener('scroll', () => {
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(actualizar);
  }, { passive: true });
  // Una página recargada a mitad de scroll llega ya desplazada.
  actualizar();
}

/* ─── Volver arriba ─── */
/*
  Mientras alguien escribe en un formulario el botón se aparta: en móvil,
  flotando en la esquina, tapaba el texto legal y el final de los campos de
  /contacto/ y del Canal Ético, justo donde se está mirando.
*/
function initBackToTop() {
  const boton = document.getElementById('backToTop');
  if (!boton) return;
  let escribiendo = false;
  const actualizar = () => boton.classList.toggle('visible', window.scrollY > 400 && !escribiendo);
  window.addEventListener('scroll', actualizar, { passive: true });
  document.addEventListener('focusin', (e) => {
    escribiendo = (e.target as Element).matches('form input, form select, form textarea');
    actualizar();
  });
  document.addEventListener('focusout', () => {
    escribiendo = false;
    actualizar();
  });
  boton.addEventListener('click', () => window.scrollTo({ top: 0, behavior: comportamientoScroll }));
}

/*
  ─── Desplegable "Accesos" de la cabecera ───
  Es un <details>: abre, cierra y se anuncia sin JavaScript. Esto suma lo que
  un desplegable tiene que hacer y <details> no hace solo: cerrarse con Esc
  (devolviendo el foco al botón), con un clic fuera y al salir el foco.
*/
function initAccesos() {
  const accesos = document.querySelector<HTMLDetailsElement>('.accesos');
  if (!accesos) return;
  const resumen = accesos.querySelector<HTMLElement>('summary');
  accesos.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !accesos.open) return;
    accesos.open = false;
    resumen?.focus();
  });
  document.addEventListener('click', (e) => {
    if (accesos.open && !accesos.contains(e.target as Node)) accesos.open = false;
  });
  accesos.addEventListener('focusout', (e) => {
    if (!accesos.contains(e.relatedTarget as Node | null)) accesos.open = false;
  });
}

/* ─── Anclas #hash con desplazamiento suave, descontando el header ─── */
function initSmoothScroll() {
  const header = document.getElementById('header');
  document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const destino = document.querySelector<HTMLElement>(a.getAttribute('href') ?? '');
      if (!destino) return;
      e.preventDefault();
      const margen = (header?.offsetHeight ?? 80) + 20;
      window.scrollTo({ top: destino.offsetTop - margen, behavior: comportamientoScroll });
      destino.focus({ preventScroll: true });
    });
  });
}

/* Alterna los dos iconos de un botón de pausa/reproducir. */
function pintarPausa(boton: Element, pausado: boolean) {
  boton.querySelector<HTMLElement>('.icon-pause')?.style.setProperty('display', pausado ? 'none' : 'block');
  boton.querySelector<HTMLElement>('.icon-play')?.style.setProperty('display', pausado ? 'block' : 'none');
}

/*
  ─── Vídeo del hero ───
  El <video> llega sin src: el póster es la imagen LCP y basta en móvil, con
  ahorro de datos o con movimiento reducido. Solo en escritorio se carga el
  vídeo (4,8 MB) y se le da botón de pausa.
*/
function initHeroVideo() {
  const video = document.querySelector<HTMLVideoElement>('.hero-video');
  const boton = document.getElementById('heroPauseBtn');
  if (!video?.dataset.src) return;

  const conexion = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  const conVideo = matchMedia('(min-width: 768px) and (prefers-reduced-motion: no-preference)').matches
    && !conexion?.saveData;
  if (!conVideo) return;

  video.muted = true;
  video.autoplay = true;
  video.src = video.dataset.src;
  video.play().catch(() => {});

  if (!boton) return;
  // El botón refleja lo que hace el vídeo, no lo que se le pidió: si el
  // navegador rechaza el autoplay, el icono queda en "reproducir".
  const sincronizar = () => {
    pintarPausa(boton, video.paused);
    boton.setAttribute('aria-label', video.paused ? 'Reproducir video' : 'Pausar video');
  };
  video.addEventListener('play', sincronizar);
  video.addEventListener('pause', sincronizar);
  boton.addEventListener('click', () => {
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  });
  boton.hidden = false;
  sincronizar();
}

/*
  ─── Mapa de cobertura ───
  Las ciudades llegan en data-ciudades desde src/data/empresa.ts: el mismo
  dato que pinta la lista de al lado, sin una segunda copia aquí. El mapa va
  sobre fondo oscuro: los departamentos son tintes de blanco y los pines,
  naranja.

  Fila y departamento se resaltan juntos con el cursor, con el foco del teclado
  y con un toque: la lista es el control accesible y la alternativa en texto
  del mapa.

  El contenedor NUNCA puede estar en display:none: getBBox() sobre un
  elemento sin caja devuelve ceros y los pines desaparecen sin error.
*/
interface Ciudad { idMapa: string; peso: number }

function initCoverageMap() {
  const contenedor = document.getElementById('peruMapContainer');
  if (!contenedor?.dataset.ciudades) return;
  const ciudades: Ciudad[] = JSON.parse(contenedor.dataset.ciudades);

  const NS = 'http://www.w3.org/2000/svg';
  // El naranja sale del token y no de una copia: si la marca cambia, el pin
  // la sigue. El respaldo evita un pin negro (fill vacío) si el token faltara.
  const NARANJA = getComputedStyle(document.documentElement).getPropertyValue('--c-accent').trim() || '#d9822b';
  // Tintes de blanco sobre el azul profundo. Son propiedades de estilo y no
  // atributos SVG, así que aceptan var() y color-mix().
  const tinte = (porcentaje: number) => `color-mix(in srgb, var(--c-text-white) ${porcentaje}%, transparent)`;
  const RELLENO = ['', tinte(16), tinte(22), tinte(30), tinte(40)];
  const RADIO = ['', 150, 180, 220, 290];

  const circulo = (cx: number, cy: number, r: number, opacidad: number) => {
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', String(cx));
    c.setAttribute('cy', String(cy));
    c.setAttribute('r', String(r));
    c.setAttribute('fill', NARANJA);
    c.setAttribute('opacity', String(opacidad));
    return c;
  };

  const pulso = (cx: number, cy: number, radioMax: number, inicio: number) => {
    const c = circulo(cx, cy, 0, 0);
    for (const [atributo, valores] of [['r', `0;${radioMax}`], ['opacity', '0.60;0']]) {
      const a = document.createElementNS(NS, 'animate');
      a.setAttribute('attributeName', atributo);
      a.setAttribute('values', valores);
      a.setAttribute('dur', '2.6s');
      a.setAttribute('begin', `${inicio}s`);
      a.setAttribute('repeatCount', 'indefinite');
      c.appendChild(a);
    }
    return c;
  };

  // 279 KB que nadie ve hasta llegar a la sección del mapa: se piden cuando
  // la sección está cerca de la pantalla, no al cargar la página.
  const pintar = () => fetch('/assets/imagenes/peru-depts.svg')
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.text();
    })
    .then((texto) => {
      contenedor.innerHTML = texto;
      const svg = contenedor.querySelector('svg');
      if (!svg) throw new Error('peru-depts.svg no trajo un <svg>');

      // Estilo inline y no en el CSS de la página: Astro le pega
      // data-astro-cid al selector, y este SVG inyectado nunca lo lleva.
      svg.removeAttribute('width');
      svg.removeAttribute('height');
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', contenedor.dataset.etiqueta ?? '');
      Object.assign(svg.style, { width: '100%', height: 'auto', display: 'block', overflow: 'visible' });

      svg.querySelectorAll<SVGElement>('.fil0, .str0, .str1, .str2').forEach((p) => {
        if (p.classList.contains('fil0')) p.style.fill = tinte(6);
        p.style.stroke = tinte(30);
        p.style.strokeWidth = '40';
      });
      const titicaca = svg.querySelector<SVGElement>('#Titicaca');
      if (titicaca) titicaca.style.fill = 'color-mix(in srgb, var(--c-secondary) 70%, transparent)';

      const pines = document.createElementNS(NS, 'g');
      svg.appendChild(pines);

      // Todo con element.style: las filas son de la página, pero el resaltado
      // no existe en el HTML estático y el SVG es inyectado (regla 1).
      const filas = new Map<string, HTMLElement>();
      document.querySelectorAll<HTMLElement>('[data-id-mapa]').forEach((f) => filas.set(f.dataset.idMapa ?? '', f));
      const RESALTE = 'color-mix(in srgb, var(--c-accent) 78%, transparent)';
      const enlazar = (depto: SVGGraphicsElement, ciudad: Ciudad) => {
        const fila = filas.get(ciudad.idMapa);
        const barra = fila?.querySelector<HTMLElement>('.map-stat-fill');
        const resaltar = (activo: boolean) => {
          depto.style.fill = activo ? RESALTE : RELLENO[ciudad.peso];
          if (fila) fila.style.background = activo ? 'var(--c-surface-dark-2)' : '';
          if (barra) barra.style.background = activo ? 'var(--c-accent)' : '';
        };
        for (const el of [depto, fila]) {
          el?.addEventListener('pointerenter', () => resaltar(true));
          el?.addEventListener('pointerleave', () => resaltar(false));
        }
        // Teclado y táctil: la fila es enfocable (tabindex en el HTML) y un
        // toque le da el foco; al salir, el resaltado se va con él.
        fila?.addEventListener('focus', () => resaltar(true));
        fila?.addEventListener('blur', () => resaltar(false));
        depto.style.transition = 'fill var(--t)';
      };

      ciudades.forEach((ciudad, i) => {
        const depto = svg.querySelector<SVGGraphicsElement>(`[id="${ciudad.idMapa}"]`);
        if (!depto) return;
        depto.style.fill = RELLENO[ciudad.peso];
        enlazar(depto, ciudad);

        const caja = depto.getBBox();
        if (!caja.width) return;
        const cx = Math.round(caja.x + caja.width / 2);
        const cy = Math.round(caja.y + caja.height / 2);
        const r = Number(RADIO[ciudad.peso]);

        pines.appendChild(circulo(cx, cy, Math.round(r * 2.2), 0.13));
        if (!reducirMovimiento) {
          const retraso = i * 0.45;
          pines.appendChild(pulso(cx, cy, r * 3.8, retraso));
          pines.appendChild(pulso(cx, cy, r * 3.8, retraso + 1.3));
        }
        pines.appendChild(circulo(cx, cy, r, 0.92));
      });
    })
    .catch((err) => console.warn('initCoverageMap: no se pudo pintar el mapa.', err));

  // Se observa la sección y no el contenedor: vacío mide 0 de alto, y no puede
  // ir en display:none (regla 4 de CLAUDE.md) porque getBBox() necesita su caja.
  const zona = contenedor.closest('section') ?? contenedor;
  if (!('IntersectionObserver' in window)) {
    pintar();
    return;
  }
  const observer = new IntersectionObserver((entradas) => {
    if (!entradas.some((e) => e.isIntersecting)) return;
    observer.disconnect();
    pintar();
  }, { rootMargin: '600px 0px' });
  observer.observe(zona);
}

/*
  ─── Pestañas (.tabs del sistema) ───
  Patrón ARIA tablist: solo la pestaña activa entra en el orden de tabulación,
  y las flechas, Inicio y Fin mueven entre pestañas. El panel se oculta con el
  atributo hidden, que también lo saca del árbol de accesibilidad.
*/
function initTabs() {
  document.querySelectorAll<HTMLElement>('[role="tablist"]').forEach((lista) => {
    const pestanas = [...lista.querySelectorAll<HTMLButtonElement>('[role="tab"]')];

    const activar = (activa: HTMLButtonElement) => {
      for (const p of pestanas) {
        const elegida = p === activa;
        p.setAttribute('aria-selected', String(elegida));
        p.tabIndex = elegida ? 0 : -1;
        const panel = document.getElementById(p.getAttribute('aria-controls') ?? '');
        if (panel) panel.hidden = !elegida;
      }
      activa.focus();
    };

    pestanas.forEach((p, i) => {
      p.addEventListener('click', () => activar(p));
      p.addEventListener('keydown', (e) => {
        const n = pestanas.length;
        const destino = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
        if (destino === undefined) return;
        e.preventDefault();
        activar(pestanas[destino]);
      });
    });
  });
}

for (const init of [
  initScrollAnimations,
  initCounters,
  initMobileMenu,
  initNavDropdown,
  initAccesos,
  initHeaderScroll,
  initBackToTop,
  initSmoothScroll,
  initHeroVideo,
  initTabs,
  initCoverageMap,
]) {
  try {
    init();
  } catch (err) {
    console.warn(`${init.name} falló:`, err);
  }
}
