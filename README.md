# ✅ TaskFlow

Gestor de tareas inspirado en apps de productividad como **Linear** y **Notion**. Tiene vista lista y tablero **Kanban con drag and drop**, atajos de teclado y modo claro/oscuro. Está hecho con **JavaScript puro**, sin frameworks ni librerías.

🔗 **Demo:** https://leonardoquinterosguanca.github.io/task-flow/

![Captura de TaskFlow](screenshot.png)

## ✨ Funcionalidades

- **Crear, editar y eliminar tareas**: la edición es *inline* (doble clic o `Enter`) y el borrado se puede **deshacer**. Las tareas entran y salen con animación.
- **Completar tareas** con un checkbox animado y tachado suave.
- **Prioridad** alta, media o baja, con etiquetas de color, y **fecha límite opcional**. Muestra avisos de "Hoy", "Mañana" y "Vencida".
- **Vista lista y vista Kanban** (Pendiente, En progreso, Hecho).
- **Drag and drop animado**: funciona con mouse y en el celular (mantené apretada la tarjeta). Las tarjetas se reacomodan con la técnica FLIP.
- **Filtros** por estado y prioridad, más **búsqueda** en tiempo real.
- **Barra de progreso animada** y resumen en tarjetas con efecto *tilt* 3D.
- **Confetti** 🎉 al completar todas las tareas, dibujado en `<canvas>`.
- **Persistencia** en `localStorage`: las tareas, la vista y el tema quedan guardados.
- **Modo claro/oscuro** con transición suave.

### ⌨️ Atajos de teclado

| Tecla | Acción |
|---|---|
| `N` | Nueva tarea |
| `/` | Buscar |
| `L` / `K` | Vista lista / Kanban |
| `T` | Cambiar tema |
| `?` | Ver todos los atajos |
| `Enter` / `Espacio` / `Supr` | Editar / completar / eliminar la tarea enfocada |
| `Alt` + `←` `→` | Mover una tarjeta de columna (alternativa accesible al arrastre) |

## 🛠️ Tecnologías

- HTML5 semántico y accesible (`<dialog>`, ARIA, navegación completa con teclado)
- CSS3: variables para los temas, Grid, `color-mix()`, animaciones
- JavaScript (ES6+): Pointer Events, Web Animations API, Canvas 2D, `localStorage`
- Sin dependencias

## 🧠 Decisiones técnicas

- **Store separado de la interfaz** (`store.js`): los datos cambian solo con funciones como `crear`, `editar` o `mover`. Cada cambio guarda en `localStorage` y avisa a la interfaz para que se vuelva a dibujar. Es la misma idea de "estado → vista" que usa React.
- **Seguridad**: los títulos se escapan antes de insertarlos en el HTML para evitar ataques XSS.
- **Drag and drop propio con Pointer Events**: la API nativa de HTML5 no funciona en pantallas táctiles.
- **Delegación de eventos**: hay un solo listener por contenedor, en lugar de uno por cada tarea.

## 📁 Estructura

```
task-flow/
├── index.html
├── css/styles.css
└── js/
    ├── store.js     → estado de las tareas y persistencia
    ├── confetti.js  → animación de confetti en canvas
    └── app.js       → render, acciones, drag and drop, atajos
```

## 🚀 Cómo correrlo localmente

```bash
git clone https://github.com/LeonardoQuinterosGuanca/task-flow.git
```

Abrí `index.html` en el navegador (doble clic) o usá **Live Server** en VS Code. La primera vez se cargan tareas de ejemplo.

---

Hecho por **Máximo**, desarrollador frontend de Salta, Argentina · [GitHub](https://github.com/LeonardoQuinterosGuanca)
