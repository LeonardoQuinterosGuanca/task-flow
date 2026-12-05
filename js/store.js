/* =========================================================
   TASKFLOW · Store (estado + persistencia)
   Toda la lógica de DATOS vive acá; la interfaz (app.js) solo
   llama a estas funciones y vuelve a dibujar.
   Esta separación es la misma idea que usan React, Redux o Zustand.
   ========================================================= */

const CLAVE = 'taskflow:tareas';
const ESTADOS = ['pendiente', 'progreso', 'hecho'];
const PRIORIDADES = { alta: 3, media: 2, baja: 1 };

// Fecha de hoy en formato "AAAA-MM-DD" (hora local, no UTC)
function hoyISO(sumarDias = 0) {
  const d = new Date();
  d.setDate(d.getDate() + sumarDias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// ID único: usamos la API del navegador si existe, y si no, una alternativa simple
const nuevoId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

// Tareas de ejemplo para la primera visita
function tareasDeEjemplo() {
  const t = (titulo, prioridad, estado, fecha = null) => ({ id: nuevoId(), titulo, prioridad, estado, fecha, creada: Date.now() });
  return [
    t('Terminar el diseño del portfolio', 'alta', 'progreso', hoyISO()),
    t('Practicar async/await con una API real', 'media', 'pendiente', hoyISO(2)),
    t('Repasar CSS Grid y Flexbox', 'baja', 'hecho'),
    t('Subir los proyectos a GitHub Pages', 'alta', 'pendiente', hoyISO(1)),
    t('Leer la documentación de React', 'media', 'pendiente', hoyISO(7)),
    t('Actualizar el perfil de LinkedIn', 'baja', 'pendiente'),
    t('Preparar respuestas para entrevistas', 'media', 'progreso', hoyISO(4)),
  ];
}

const store = {
  tareas: [],
  suscriptores: [],

  // Carga desde localStorage (o ejemplos si es la primera vez)
  cargar() {
    try {
      const guardadas = JSON.parse(localStorage.getItem(CLAVE));
      this.tareas = Array.isArray(guardadas) ? guardadas : tareasDeEjemplo();
    } catch (e) {
      this.tareas = tareasDeEjemplo();
    }
  },

  // Guarda y avisa a quien esté "suscripto" (la interfaz) que algo cambió
  guardar() {
    try { localStorage.setItem(CLAVE, JSON.stringify(this.tareas)); } catch (e) { /* sin espacio o modo privado */ }
    this.suscriptores.forEach((fn) => fn(this.tareas));
  },

  suscribir(fn) { this.suscriptores.push(fn); },

  obtener(id) { return this.tareas.find((t) => t.id === id); },

  crear({ titulo, prioridad = 'media', fecha = null }) {
    const tarea = { id: nuevoId(), titulo: titulo.trim(), prioridad, fecha: fecha || null, estado: 'pendiente', creada: Date.now() };
    this.tareas.unshift(tarea); // al principio de la lista
    this.guardar();
    return tarea;
  },

  // Actualiza solo los campos que recibe (spread operator: copia y pisa)
  editar(id, cambios) {
    this.tareas = this.tareas.map((t) => (t.id === id ? { ...t, ...cambios } : t));
    this.guardar();
  },

  eliminar(id) {
    const indice = this.tareas.findIndex((t) => t.id === id);
    const [borrada] = this.tareas.splice(indice, 1);
    this.guardar();
    return { borrada, indice }; // lo devolvemos para poder "deshacer"
  },

  restaurar({ borrada, indice }) {
    this.tareas.splice(indice, 0, borrada);
    this.guardar();
  },

  alternarHecha(id) {
    const t = this.obtener(id);
    this.editar(id, { estado: t.estado === 'hecho' ? 'pendiente' : 'hecho' });
  },

  // Mueve una tarea a otro estado y posición (lo usa el drag and drop)
  mover(id, estado, antesDeId = null) {
    const indice = this.tareas.findIndex((t) => t.id === id);
    const [tarea] = this.tareas.splice(indice, 1);
    tarea.estado = estado;
    const destino = antesDeId ? this.tareas.findIndex((t) => t.id === antesDeId) : -1;
    if (destino >= 0) this.tareas.splice(destino, 0, tarea);
    else this.tareas.push(tarea);
    this.guardar();
  },

  // Datos derivados: se calculan a partir de las tareas, no se guardan
  resumen() {
    const total = this.tareas.length;
    const porEstado = Object.fromEntries(ESTADOS.map((e) => [e, this.tareas.filter((t) => t.estado === e).length]));
    const venceHoy = this.tareas.filter((t) => t.fecha === hoyISO() && t.estado !== 'hecho').length;
    return { total, ...porEstado, venceHoy, porcentaje: total ? Math.round((porEstado.hecho / total) * 100) : 0 };
  },
};
