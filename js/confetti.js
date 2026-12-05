/* =========================================================
   TASKFLOW · Confetti en <canvas> (sin librerías)
   Cada papelito es un objeto con posición, velocidad y rotación.
   En cada frame aplicamos "gravedad" y lo dibujamos.
   ========================================================= */

function lanzarConfetti() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const canvas = document.getElementById('confetti');
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1; // pantallas retina: dibujamos con más píxeles
  canvas.width = innerWidth * dpr;
  canvas.height = innerHeight * dpr;
  ctx.scale(dpr, dpr);

  const colores = ['#7C5CFF', '#22D3EE', '#F472B6', '#FACC15', '#34D399', '#FB7185'];
  const papelitos = Array.from({ length: 160 }, (_, i) => {
    const desdeIzquierda = i % 2 === 0; // dos "cañones", uno en cada esquina inferior
    return {
      x: desdeIzquierda ? 0 : innerWidth,
      y: innerHeight * 0.85,
      vx: (desdeIzquierda ? 1 : -1) * (4 + Math.random() * 9),
      vy: -(10 + Math.random() * 12),
      ancho: 6 + Math.random() * 6,
      alto: 8 + Math.random() * 8,
      giro: Math.random() * Math.PI,
      velGiro: (Math.random() - 0.5) * 0.3,
      color: colores[i % colores.length],
    };
  });

  const inicio = performance.now();
  const DURACION = 3200;

  function frame(ahora) {
    const t = ahora - inicio;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    papelitos.forEach((p) => {
      p.vy += 0.35;            // gravedad
      p.vx *= 0.985;           // resistencia del aire
      p.x += p.vx;
      p.y += p.vy;
      p.giro += p.velGiro;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t / DURACION); // se desvanece al final
      ctx.translate(p.x, p.y);
      ctx.rotate(p.giro);
      // Escalamos en Y con un coseno para simular que el papel gira en 3D
      ctx.scale(1, Math.cos(p.giro * 2));
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.ancho / 2, -p.alto / 2, p.ancho, p.alto);
      ctx.restore();
    });
    if (t < DURACION) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, innerWidth, innerHeight);
  }
  requestAnimationFrame(frame);
}
