# Los Papus · FPS Benchmark

Prueba visual de fotogramas por segundo: https://lospapusxdd.github.io/Fps/

Sitio estático, sin build: `index.html` + `style.css` + `app.js`.

## Qué hace (y qué no hace)
Mide cuántos fotogramas por segundo puede dibujar **esta prueba** en tu navegador. El máximo que verás es el de tu pantalla (60, 120, 144…).

**No aumenta los FPS de Roblox ni de ningún juego.** No es un "booster", un optimizador ni un medidor de la GPU de un juego: es un benchmark visual en Canvas 2D.

## Modos
- **Normal** — 120 partículas (suave, para ver tus FPS en reposo de la prueba)
- **Medio** — 400 partículas
- **Pesado** — 900 partículas, con brillo
- **Stress max** — 2.000 partículas; es la carga más alta a propósito

También hay **Reset** (reinicia las estadísticas) y **Pantalla completa**. Atajos: `1`–`4` cambian el modo, `R` reinicia, `F` alterna pantalla completa.

Los ratings (DIOS MODE, EXCELENTE, MUY BIEN, ACEPTABLE, LAGGY, DIAPOSITIVAS, TU PC SUFRE) y el subtítulo BLACKARCH FPS BENCHMARK v2026 se conservan del sitio original.

## Rendimiento
El fondo (rejilla, brillos, órbita) es solo CSS. El canvas se reserva para las partículas: se dibujan con sprites y las conexiones usan un hash espacial y trazos agrupados, en vez de una pasada O(n²) con un `stroke` por línea. El bucle se pausa si la pestaña está oculta. Fuentes locales.
