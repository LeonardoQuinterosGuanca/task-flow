/* =========================================================
   TASKFLOW · Interfaz
   1. Utilidades           6. Drag and drop (Kanban)
   2. Estado de la vista   7. Formulario de nueva tarea
   3. Render               8. Atajos de teclado
   4. Acciones             9. Tema, toast y microinteracciones
   5. Edición inline       10. Arranque
   ========================================================= */

/* ---------- 1. UTILIDADES ---------- */
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// IMPORTANTE (seguridad): el texto que escribe el usuario se "escapa" antes de meterlo
// en innerHTML. Si no, alguien podría escribir <img onerror=...> y ejecutar código (XSS).
const escapar = (texto) => texto.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const NOMBRES_ESTADO = { pendiente: 'Pendiente', progreso: 'En progreso', hecho: 'Hecho' };
const NOMBRES_PRIORIDAD = { alta: 'Alta', media: 'Media', baja: 'Baja' };

function formatoFecha(fecha, estado) {
  if (!fecha) return '';
  const hoy = hoyISO();
  const corta = new Date(`${fecha}T12:00`).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }).replace('.', '');
  if (estado !== 'hecho' && fecha < hoy) return `<span class="due due--late">Vencida · ${corta}</span>`;
  if (fecha === hoy) return '<span class="due due--today">Hoy</span>';
  if (fecha === hoyISO(1)) return '<span class="due">Mañana</span>';
  return `<span class="due">${corta}</span>`;
}

// Espera a que termine una animación CSS (devuelve una promesa)
function esperarAnimacion(el, clase) {
  return new Promise((resolve) => {
    if (reduceMotion) return resolve();
    el.classList.add(clase);
    el.addEventListener('animationend', resolve, { once: true });
    setTimeout(resolve, 600); // por las dudas, si el evento no llega
  });
}

/* ---------- 2. ESTADO DE LA VISTA (no se guarda en las tareas) ---------- */
const ui = {
  vista: (() => { try { return localStorage.getItem('taskflow:vista') || 'lista'; } catch (e) { return 'lista'; } })(),
  filtroEstado: 'todas',
  filtroPrioridad: 'todas',
  busqueda: '',
  nuevos: new Set(),   // ids recién creados: para animar su entrada
  todoHechoAntes: null, // para lanzar el confetti solo cuando se completa la última
  editando: null,
};

// ¿La tarea pasa los filtros actuales?
function pasaFiltros(t, ignorarEstado = false) {
  if (!ignorarEstado && ui.filtroEstado !== 'todas' && t.estado !== ui.filtroEstado) return false;
  if (ui.filtroPrioridad !== 'todas' && t.prioridad !== ui.filtroPrioridad) return false;
  if (ui.busqueda && !t.titulo.toLowerCase().includes(ui.busqueda.toLowerCase())) return false;
  return true;
}

/* =========================================================
   3. RENDER
   ========================================================= */
function htmlTarea(t) {
  const hecha = t.estado === 'hecho';
  return `
    <li class="task ${hecha ? 'is-done' : ''} ${ui.nuevos.has(t.id) ? 'is-new' : ''}" data-id="${t.id}" tabindex="0">
      <button class="check" type="button" aria-pressed="${hecha}" aria-label="${hecha ? 'Marcar como pendiente' : 'Completar'}: ${escapar(t.titulo)}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9"/></svg>
      </button>
      <div class="task__main">
        <span class="task__title" title="Doble clic para editar">${escapar(t.titulo)}</span>
        <div class="task__meta">
          <span class="tag tag--${t.prioridad}">${NOMBRES_PRIORIDAD[t.prioridad]}</span>
          ${formatoFecha(t.fecha, t.estado)}
          ${t.estado === 'progreso' ? '<span class="status-pill">En progreso</span>' : ''}
        </div>
      </div>
      <label class="sr-only" for="st-${t.id}">Estado</label>
      <select class="task__status" id="st-${t.id}" data-action="estado">
        ${Object.entries(NOMBRES_ESTADO).map(([v, n]) => `<option value="${v}" ${v === t.estado ? 'selected' : ''}>${n}</option>`).join('')}
      </select>
      <button class="icon-btn" type="button" data-action="editar" aria-label="Editar: ${escapar(t.titulo)}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4Z"/></svg>
      </button>
      <button class="icon-btn icon-btn--danger" type="button" data-action="eliminar" aria-label="Eliminar: ${escapar(t.titulo)}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>
      </button>
    </li>`;
}

function htmlTarjeta(t) {
  return `
    <li class="kcard ${t.estado === 'hecho' ? 'is-done' : ''} ${ui.nuevos.has(t.id) ? 'is-new' : ''}" data-id="${t.id}" tabindex="0"
        aria-label="${escapar(t.titulo)}. Prioridad ${t.prioridad}. Alt más flechas para mover de columna.">
      <div class="kcard__top">
        <span class="tag tag--${t.prioridad}">${NOMBRES_PRIORIDAD[t.prioridad]}</span>
        <button class="icon-btn icon-btn--sm icon-btn--danger" type="button" data-action="eliminar" aria-label="Eliminar: ${escapar(t.titulo)}">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
        </button>
      </div>
      <p class="kcard__title">${escapar(t.titulo)}</p>
      ${t.fecha ? `<div class="kcard__meta">${formatoFecha(t.fecha, t.estado)}</div>` : ''}
    </li>`;
}

function render() {
  // Guardamos qué tarea tenía el foco para devolvérselo después de redibujar
  const idEnfocado = document.activeElement?.closest?.('[data-id]')?.dataset.id;

  const visibles = store.tareas.filter((t) => pasaFiltros(t));
  // En la lista, las hechas van al final (sort estable: respeta el orden original)
  const ordenadas = [...visibles].sort((a, b) => (a.estado === 'hecho') - (b.estado === 'hecho'));
  $('#list').innerHTML = ordenadas.map(htmlTarea).join('');

  // Kanban: cada columna con sus tareas (aquí no se aplica el filtro de estado)
  ESTADOS.forEach((estado) => {
    const tareas = store.tareas.filter((t) => t.estado === estado && pasaFiltros(t, true));
    $(`[data-drop="${estado}"]`).innerHTML = tareas.map(htmlTarjeta).join('')
      || '<li class="column__empty">Soltá una tarea acá</li>';
    $(`[data-count-board="${estado}"]`).textContent = tareas.length;
  });

  // Estado vacío
  const enLista = ui.vista === 'lista';
  const sinTareas = store.tareas.length === 0;
  const vacio = enLista && ordenadas.length === 0;
  $('#empty').hidden = !vacio;
  $('#empty-title').textContent = sinTareas ? 'Empezá a organizarte' : 'Nada por acá';
  $('#empty-text').innerHTML = sinTareas
    ? 'Creá tu primera tarea con el botón <strong>Nueva tarea</strong> o la tecla <kbd>N</kbd>.'
    : 'Ninguna tarea coincide con los filtros o la búsqueda.';

  renderResumen();
  ui.nuevos.clear();

  if (idEnfocado) $(`.view:not([hidden]) [data-id="${idEnfocado}"]`)?.focus({ preventScroll: true });
}

function renderResumen() {
  const r = store.resumen();
  $$('[data-count]').forEach((el) => { el.textContent = el.dataset.count === 'todas' ? r.total : r[el.dataset.count]; });
  $('#due-today').textContent = r.venceHoy;

  // Barra de progreso: animamos transform (scaleX), no width, porque es más eficiente
  $('#progress-bar').style.transform = `scaleX(${r.porcentaje / 100})`;
  $('#progress').setAttribute('aria-valuenow', r.porcentaje);
  animarNumero($('#progress-pct'), r.porcentaje);
  $('#progress-text').textContent = r.total
    ? `${r.hecho} de ${r.total} tareas completadas`
    : 'Sin tareas todavía';

  // Confetti: solo cuando PASAMOS de "faltan tareas" a "todas hechas"
  const todoHecho = r.total > 0 && r.hecho === r.total;
  if (todoHecho && ui.todoHechoAntes === false) {
    lanzarConfetti();
    mostrarToast('🎉 ¡Completaste todas las tareas!');
  }
  ui.todoHechoAntes = todoHecho;
}

function animarNumero(el, hasta) {
  const desde = Number(el.textContent) || 0;
  if (reduceMotion || desde === hasta) { el.textContent = hasta; return; }
  const inicio = performance.now();
  const paso = (ahora) => {
    const t = Math.min((ahora - inicio) / 700, 1);
    el.textContent = Math.round(desde + (hasta - desde) * (1 - Math.pow(1 - t, 3)));
    if (t < 1) requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

/* =========================================================
   4. ACCIONES (clics dentro de la lista y del tablero)
   Delegación de eventos: un listener en el contenedor sirve para todas las tareas,
   incluso las que se crean después.
   ========================================================= */
async function completar(id) {
  const el = $(`.view:not([hidden]) [data-id="${id}"]`);
  const t = store.obtener(id);
  const nuevoEstado = t.estado === 'hecho' ? 'pendiente' : 'hecho';
  if (el) {
    el.classList.toggle('is-done', nuevoEstado === 'hecho');
    $('.check', el)?.setAttribute('aria-pressed', String(nuevoEstado === 'hecho'));
    // Si con el cambio deja de cumplir el filtro, primero la animamos saliendo
    if (!pasaFiltros({ ...t, estado: nuevoEstado })) await esperarAnimacion(el, 'is-leaving');
    else await new Promise((r) => setTimeout(r, reduceMotion ? 0 : 350)); // tiempo para ver el tilde
  }
  store.alternarHecha(id);
}

async function eliminar(id) {
  const el = $(`.view:not([hidden]) [data-id="${id}"]`);
  if (el) await esperarAnimacion(el, 'is-leaving');
  const info = store.eliminar(id);
  mostrarToast(`Tarea eliminada: "${info.borrada.titulo}"`, () => {
    ui.nuevos.add(info.borrada.id);
    store.restaurar(info);
  });
}

function initAcciones() {
  const manejarClic = (e) => {
    const item = e.target.closest('[data-id]');
    if (!item) return;
    const id = item.dataset.id;
    if (e.target.closest('.check')) completar(id);
    else if (e.target.closest('[data-action="eliminar"]')) eliminar(id);
    else if (e.target.closest('[data-action="editar"]')) editarInline(id);
  };
  $('#list').addEventListener('click', manejarClic);
  $('#board').addEventListener('click', manejarClic);

  $('#list').addEventListener('change', (e) => {
    if (e.target.dataset.action === 'estado') store.editar(e.target.closest('[data-id]').dataset.id, { estado: e.target.value });
  });

  // Doble clic en el título = editar
  $('#list').addEventListener('dblclick', (e) => {
    const item = e.target.closest('.task__title') && e.target.closest('[data-id]');
    if (item) editarInline(item.dataset.id);
  });
  $('#board').addEventListener('dblclick', (e) => {
    const item = e.target.closest('.kcard__title') && e.target.closest('[data-id]');
    if (item) editarInline(item.dataset.id);
  });

  // Teclado sobre una tarea enfocada
  document.addEventListener('keydown', (e) => {
    const item = e.target.closest?.('[data-id]');
    if (!item || e.target !== item) return; // solo si el foco está en la tarea misma
    const id = item.dataset.id;
    if (e.key === 'Enter') { e.preventDefault(); editarInline(id); }
    else if (e.key === ' ') { e.preventDefault(); completar(id); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); eliminar(id); }
    else if (e.altKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft') && item.classList.contains('kcard')) {
      // Alternativa accesible al drag and drop
      e.preventDefault();
      const t = store.obtener(id);
      const i = ESTADOS.indexOf(t.estado) + (e.key === 'ArrowRight' ? 1 : -1);
      if (i >= 0 && i < ESTADOS.length) { store.mover(id, ESTADOS[i]); $(`.kcard[data-id="${id}"]`)?.focus(); }
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      // Flechas para moverse entre tareas
      e.preventDefault();
      const todos = $$('.view:not([hidden]) [data-id]');
      todos[todos.indexOf(item) + (e.key === 'ArrowDown' ? 1 : -1)]?.focus();
    }
  });
}

/* =========================================================
   5. EDICIÓN INLINE: el título se convierte en un input
   ========================================================= */
function editarInline(id) {
  const item = $(`.view:not([hidden]) [data-id="${id}"]`);
  const span = item && $('.task__title, .kcard__title', item);
  if (!span || ui.editando) return;
  ui.editando = id;
  const original = store.obtener(id).titulo;

  const input = document.createElement('input');
  input.className = 'inline-edit';
  input.value = original;
  input.maxLength = 120;
  input.setAttribute('aria-label', 'Editar título');
  span.replaceWith(input);
  input.focus();
  input.select();

  let terminado = false;
  const terminar = (guardar) => {
    if (terminado) return;
    terminado = true;
    ui.editando = null;
    const nuevo = input.value.trim();
    if (guardar && nuevo && nuevo !== original) store.editar(id, { titulo: nuevo });
    else render();
    $(`.view:not([hidden]) [data-id="${id}"]`)?.focus();
  };
  input.addEventListener('keydown', (e) => {
    e.stopPropagation(); // que los atajos globales no se disparen mientras escribimos
    if (e.key === 'Enter') terminar(true);
    if (e.key === 'Escape') terminar(false);
  });
  input.addEventListener('blur', () => terminar(true));
}

/* =========================================================
   6. DRAG AND DROP en el Kanban (Pointer Events: mouse + táctil)
   La API nativa de HTML5 (draggable) no funciona en celulares,
   por eso lo hacemos a mano.
   ========================================================= */
// Técnica FLIP: anima elementos que cambiaron de lugar en el DOM
function flip(elementos, mutar) {
  const antes = new Map(elementos.map((el) => [el, el.getBoundingClientRect()]));
  mutar();
  if (reduceMotion) return;
  elementos.forEach((el) => {
    const a = antes.get(el);
    const b = el.getBoundingClientRect();
    const dx = a.left - b.left, dy = a.top - b.top;
    if (!dx && !dy) return;
    // Invert: lo ponemos donde estaba... Play: y lo dejamos volver a su lugar nuevo
    el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 250, easing: 'cubic-bezier(.22,1,.36,1)' });
  });
}

function initDragAndDrop() {
  const board = $('#board');
  let arrastre = null; // datos del arrastre en curso

  board.addEventListener('pointerdown', (e) => {
    const card = e.target.closest('.kcard');
    if (!card || e.button !== 0 || e.target.closest('button, input')) return;
    const r = card.getBoundingClientRect();
    arrastre = {
      card, id: card.dataset.id, inicioX: e.clientX, inicioY: e.clientY,
      offX: e.clientX - r.left, offY: e.clientY - r.top, activo: false, tactil: e.pointerType === 'touch',
      listo: e.pointerType !== 'touch', // en táctil hay que mantener apretado un instante
    };
    if (arrastre.tactil) {
      arrastre.timer = setTimeout(() => { if (arrastre) { arrastre.listo = true; card.classList.add('is-armed'); navigator.vibrate?.(15); } }, 220);
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (!arrastre) return;
    const dist = Math.hypot(e.clientX - arrastre.inicioX, e.clientY - arrastre.inicioY);
    if (!arrastre.activo) {
      if (!arrastre.listo) { if (dist > 8) cancelar(); return; } // el usuario quiere hacer scroll
      if (dist < 6) return;
      empezar();
    }
    // Movemos el "fantasma" con transform (no top/left) para que sea fluido
    arrastre.ghost.style.transform = `translate(${e.clientX - arrastre.offX}px, ${e.clientY - arrastre.offY}px) rotate(3deg) scale(1.03)`;
    ubicarPlaceholder(e.clientX, e.clientY);
  });

  // Mientras arrastramos en el celular, bloqueamos el scroll de la página
  document.addEventListener('touchmove', (e) => { if (arrastre?.activo) e.preventDefault(); }, { passive: false });

  function empezar() {
    const { card } = arrastre;
    const r = card.getBoundingClientRect();
    const ghost = card.cloneNode(true);
    ghost.classList.add('kcard--ghost');
    ghost.removeAttribute('tabindex');
    ghost.style.width = `${r.width}px`;
    document.body.appendChild(ghost);
    card.classList.add('is-placeholder');
    card.classList.remove('is-armed');
    document.body.classList.add('is-dragging');
    arrastre.ghost = ghost;
    arrastre.activo = true;
  }

  function ubicarPlaceholder(x, y) {
    const destino = document.elementFromPoint(x, y)?.closest('[data-drop]');
    $$('.column').forEach((c) => c.classList.toggle('is-over', c.contains(destino)));
    if (!destino) return;
    const tarjetas = $$('.kcard:not(.is-placeholder)', destino);
    // La primera tarjeta cuyo centro está por debajo del puntero: insertamos antes de ella
    const siguiente = tarjetas.find((c) => { const r = c.getBoundingClientRect(); return y < r.top + r.height / 2; }) || null;
    const { card } = arrastre;
    if (card.parentElement === destino && card.nextElementSibling === siguiente) return; // ya está ahí
    const afectados = [...new Set([...$$('.kcard', destino), ...$$('.kcard', card.parentElement)])];
    flip(afectados, () => {
      $('.column__empty', destino)?.remove();
      destino.insertBefore(card, siguiente);
    });
  }

  function cancelar() {
    clearTimeout(arrastre?.timer);
    arrastre?.card.classList.remove('is-armed');
    arrastre = null;
  }

  window.addEventListener('pointerup', terminar);
  window.addEventListener('pointercancel', terminar);

  function terminar() {
    if (!arrastre) return;
    clearTimeout(arrastre.timer);
    if (!arrastre.activo) { cancelar(); return; }
    const { card, ghost, id } = arrastre;
    const estado = card.parentElement.dataset.drop;
    const antesDeId = card.nextElementSibling?.dataset?.id || null;
    arrastre = null;
    document.body.classList.remove('is-dragging');
    $$('.column').forEach((c) => c.classList.remove('is-over'));

    // El fantasma "aterriza" en el lugar del placeholder y después actualizamos los datos
    const r = card.getBoundingClientRect();
    const aterrizar = ghost.animate(
      [{ transform: ghost.style.transform }, { transform: `translate(${r.left}px, ${r.top}px) rotate(0) scale(1)` }],
      { duration: reduceMotion ? 0 : 220, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' },
    );
    let hecho = false;
    const finalizar = () => {
      if (hecho) return; // se ejecuta una sola vez
      hecho = true;
      ghost.remove();
      store.mover(id, estado, antesDeId);
      $(`.kcard[data-id="${id}"]`)?.classList.add('is-dropped');
    };
    aterrizar.onfinish = finalizar;
    // Respaldo: si el navegador pausa la animación (pestaña en segundo plano), igual terminamos
    setTimeout(finalizar, 300);
  }
}

/* =========================================================
   7. FORMULARIO DE NUEVA TAREA
   ========================================================= */
function abrirComposer() {
  const form = $('#composer');
  form.hidden = false;
  $('#new-title').focus();
}
function cerrarComposer() {
  const form = $('#composer');
  form.reset();
  form.hidden = true;
}
function initComposer() {
  const form = $('#composer');
  $('#new-btn').addEventListener('click', abrirComposer);
  $('#cancel-new').addEventListener('click', cerrarComposer);
  form.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrarComposer(); });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const datos = new FormData(form);
    const titulo = datos.get('titulo').trim();
    if (!titulo) { $('#new-title').focus(); return; }
    // Si hay filtros que ocultarían la tarea nueva, los limpiamos para que se vea
    if (ui.filtroEstado === 'hecho' || ui.filtroEstado === 'progreso') setFiltro('estado', 'todas');
    if (ui.filtroPrioridad !== 'todas' && ui.filtroPrioridad !== datos.get('prioridad')) setFiltro('prioridad', 'todas');
    if (ui.busqueda) { ui.busqueda = ''; $('#search').value = ''; }
    const tarea = store.crear({ titulo, prioridad: datos.get('prioridad'), fecha: datos.get('fecha') });
    ui.nuevos.add(tarea.id);
    render();
    form.reset();
    $('#new-title').focus(); // listo para cargar otra
  });
}

/* =========================================================
   FILTROS, BÚSQUEDA Y VISTAS
   ========================================================= */
function setFiltro(tipo, valor) {
  if (tipo === 'estado') ui.filtroEstado = valor;
  else { ui.filtroPrioridad = valor; $('#mobile-filter').value = valor; }
  $$(`[data-filter-${tipo}]`).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[`filter${tipo[0].toUpperCase()}${tipo.slice(1)}`] === valor)));
  render();
}

function setVista(vista) {
  ui.vista = vista;
  try { localStorage.setItem('taskflow:vista', vista); } catch (e) {}
  $$('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === vista)));
  $('#view-lista').hidden = vista !== 'lista';
  $('#view-kanban').hidden = vista !== 'kanban';
  document.body.dataset.vista = vista;
  // El filtro de estado no tiene sentido en Kanban (las columnas ya son los estados)
  $$('[data-filter-estado]').forEach((b) => { b.disabled = vista === 'kanban'; });
  render();
}

function initFiltros() {
  $$('[data-filter-estado]').forEach((b) => b.addEventListener('click', () => setFiltro('estado', b.dataset.filterEstado)));
  $$('[data-filter-prioridad]').forEach((b) => b.addEventListener('click', () => setFiltro('prioridad', b.dataset.filterPrioridad)));
  $('#mobile-filter').addEventListener('change', (e) => setFiltro('prioridad', e.target.value));
  $$('[data-view]').forEach((b) => b.addEventListener('click', () => setVista(b.dataset.view)));
  $('#search').addEventListener('input', (e) => { ui.busqueda = e.target.value.trim(); render(); });
}

/* =========================================================
   8. ATAJOS DE TECLADO GLOBALES
   ========================================================= */
function initAtajos() {
  document.addEventListener('keydown', (e) => {
    // No interceptamos teclas si el usuario está escribiendo o hay un diálogo abierto
    const escribiendo = e.target.closest('input, textarea, select, [contenteditable]');
    if (e.key === 'Escape' && e.target.id === 'search') { e.target.value = ''; ui.busqueda = ''; render(); e.target.blur(); return; }
    if (escribiendo || e.ctrlKey || e.metaKey || e.altKey || $('#shortcuts').open) return;

    const atajos = {
      n: () => abrirComposer(),
      '/': () => $('#search').focus(),
      l: () => setVista('lista'),
      k: () => setVista('kanban'),
      t: () => alternarTema(),
      '?': () => $('#shortcuts').showModal(),
    };
    const accion = atajos[e.key.toLowerCase()];
    if (accion) { e.preventDefault(); accion(); }
  });
  $('#shortcuts-btn').addEventListener('click', () => $('#shortcuts').showModal());
}

/* =========================================================
   9. TEMA, TOAST Y MICROINTERACCIONES
   ========================================================= */
function alternarTema() {
  const root = document.documentElement;
  // Activamos transiciones de color solo durante el cambio (si estuvieran siempre, todo se sentiría lento)
  root.classList.add('theme-transition');
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('taskflow:tema', root.dataset.theme); } catch (e) {}
  $('.theme-label').textContent = root.dataset.theme === 'dark' ? 'Modo claro' : 'Modo oscuro';
  setTimeout(() => root.classList.remove('theme-transition'), 500);
}

let timerToast;
function mostrarToast(texto, deshacer) {
  const toast = $('#toast');
  const btn = $('#toast-undo');
  $('#toast-text').textContent = texto;
  btn.hidden = !deshacer;
  btn.onclick = () => { deshacer?.(); ocultar(); };
  toast.hidden = false;
  toast.classList.remove('is-out');
  clearTimeout(timerToast);
  const ocultar = () => { toast.classList.add('is-out'); setTimeout(() => { toast.hidden = true; }, 300); };
  timerToast = setTimeout(ocultar, 5000);
}

function initMicro() {
  if (reduceMotion || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  // Tilt 3D en las tarjetas del resumen
  $$('.tilt').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty('--rx', `${-py * 8}deg`);
      card.style.setProperty('--ry', `${px * 8}deg`);
      card.style.setProperty('--gx', `${(px + 0.5) * 100}%`);
      card.style.setProperty('--gy', `${(py + 0.5) * 100}%`);
    });
    card.addEventListener('pointerleave', () => { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); });
  });
  // Botón magnético
  $$('.magnetic').forEach((btn) => {
    btn.addEventListener('pointermove', (e) => {
      const r = btn.getBoundingClientRect();
      btn.style.setProperty('--mx', `${(e.clientX - r.left - r.width / 2) * 0.3}px`);
      btn.style.setProperty('--my', `${(e.clientY - r.top - r.height / 2) * 0.35}px`);
    });
    btn.addEventListener('pointerleave', () => { btn.style.setProperty('--mx', '0px'); btn.style.setProperty('--my', '0px'); });
  });
}

/* =========================================================
   10. ARRANQUE
   ========================================================= */
document.addEventListener('DOMContentLoaded', () => {
  $('#today').textContent = new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
  $('.theme-label').textContent = document.documentElement.dataset.theme === 'dark' ? 'Modo claro' : 'Modo oscuro';

  store.cargar();
  store.suscribir(render); // cada vez que cambian los datos, se redibuja la interfaz

  initAcciones();
  initDragAndDrop();
  initComposer();
  initFiltros();
  initAtajos();
  initMicro();
  setVista(ui.vista === 'kanban' ? 'kanban' : 'lista'); // también hace el primer render
});
