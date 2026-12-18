# Umbría · Bosque de Ceniza

Primera incursión individual de extracción. Next.js, TypeScript y Three.js. Funciona en local con teclado, ratón y WebGL 2. El bosque mide 128 × 128 m. Hay 14 stalkers y cinco cajas fijas a más de 45 m entre sí. Las casas son cobertura exterior. El multijugador queda para una fase futura.

## Arranque

Con Node 24, ejecuta `npm ci` si faltan las dependencias y después `npm run dev`. Para producción local usa `npm run build` y luego `npm start`. Ambos modos usan [127.0.0.1:3127](http://127.0.0.1:3127/). Solo puede ejecutarse uno a la vez. Todo el contenido del juego se sirve desde el proyecto.

## Primera salida

Ajusta las balas y los botiquines en **Equipo**. Se equipa una M1911 y un cuchillo si hay existencias. El equipo sale del alijo al entrar. Si mueres, abandonas o recargas la página durante la partida, se pierde lo que llevas. El alijo se guarda en `localStorage` bajo `umbria.stash.1`, en ese navegador y origen. Usa una sola pestaña de juego.

Acércate a la caja marcada en ámbar y pulsa **E**. La flecha verde indica la extracción más cercana. **M** pausa la incursión y muestra tu posición, orientación, caminos, edificios y las tres salidas. Puedes usar cualquiera de ellas. Permanece tres segundos en el círculo para guardar lo recuperado. En **Alijo** puedes reponer munición y cuchillos, y recuperar una pistola si no queda ninguna.

| Entrada | Acción |
| --- | --- |
| WASD | Desplazarse |
| C | Alternar agachado y de pie |
| Mayús | Mantener para esprintar |
| Cursor · botón derecho | Orientarse · Mantener para concentrar la mira y desplazar la cámara |
| Botón izquierdo · R | Disparar · Recargar desde la reserva |
| F · H · E | Cuchillo · Botiquín · Recoger |
| M | Abrir o cerrar el mapa |
| Esc | Pausa y controles |

La M1911 tiene una dispersión muy amplia sin apuntar. Mantén el botón derecho para ver los metros hasta el cursor. La retícula solo se cierra casi por completo a 2,5 m o menos. La cámara se desplaza gradualmente hasta 4,2 unidades del mapa y vuelve al soltar. Moverse o disparar abre la mira. Cada disparo se dirige a un punto dentro del círculo visible en el momento del clic. La cobertura y el alcance de 19 m pueden detenerlo antes. Las vallas bajas bloquean el paso y el cuchillo, pero dejan pasar disparos en ambos sentidos.

Los stalkers tienen un campo visual de 110° y ven hasta 10 m de patrulla o 13 m en alerta. Los edificios, coches, troncos y cajas cortan su visión. Oyen pisadas desde cualquier dirección hasta 2,1 m en sigilo, 8,5 m al caminar o 17 m al esprintar, y disparos del jugador hasta 22 m. Los obstáculos reducen esos radios al 45 %. El signo **!** indica contacto visual. **?** indica que investigan la última pista o buscan alrededor. El ajuste de sonido del menú solo cambia lo que oyes tú.

El esprint tiene prioridad sobre el apuntado mientras te desplazas. Al soltar Mayús recuperas la postura anterior. La precisión de los enemigos depende de la distancia y de la velocidad real del jugador, incluso de cerca. El juego anima las piernas articuladas en función de la postura y de la dirección de marcha.

El efecto local [Weapons_Handun_Shot de unfa](https://freesound.org/people/unfa/sounds/565130/) se distribuye bajo [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Web Audio añade reflejos breves y ajusta la posición estéreo y el volumen de los disparos de los NPC.

## Modelos y pruebas

Los once GLB activos de `public/models` se generaron en Blender 5.3 con `execute_blender_code` del MCP instalado. La instancia abierta no respondió a las órdenes. Se usó una instancia temporal en segundo plano con el complemento local, servidor MCP 2.3.3 y protocolo 16. `tools/host.py` procesa la cola local del complemento en el hilo principal. `tools/blender.py` envía `tools/assets.py` por MCP. El servidor temporal se cierra al terminar. Las medidas están en `tools/bounds.json`. El juego carga los GLB con GLTFLoader y no requiere Blender para jugar.

Con el servidor activo, `npm test` ejecuta Playwright en un perfil temporal de Chromium y guarda capturas y resultados en `evidence/`. Usa el navegador local disponible en este equipo o configura `CHROMIUM_PATH`. Para probar la simulación sin navegador, ejecuta `node --experimental-transform-types tools/logic.mjs`.

