# Umbría · Ash Forest

Prototipo de extracción para un jugador en Next.js, TypeScript y Three.js. Requiere teclado, ratón, WebGL 2 y Node 24. Los modelos, sonidos y fuentes se sirven en local. Tras instalar las dependencias puedes jugar sin conexión. El texto del juego está en inglés.

## Arranque

Ejecuta `npm ci` y luego `npm run dev`. Para producción local usa `npm run build` y después `npm start`. Ambos modos usan [127.0.0.1:3127](http://127.0.0.1:3127/). Solo puede ejecutarse uno a la vez. En PowerShell, si la política de ejecución bloquea npm.ps1, usa `npm.cmd` en los mismos comandos.

## Base e inventario

Abre **Stash & equipment**. Arrastra un objeto o haz clic para recogerlo y otro para soltarlo. Gira con **R** o el botón **Rotate**. El verde indica una colocación válida. El rojo, los límites del tablero, soltar fuera, perder el foco y **Esc** dejan el objeto en su sitio. Suelta una pila sobre otra del mismo tipo para combinarlas. Cada tipo de munición admite 99 unidades y cada tipo de cura o vendaje admite 10. El sobrante se queda en la celda de origen. El equipo nunca se apila. Para equipar, suelta en la ranura correspondiente. El equipo sustituido vuelve al tablero de origen solo si cabe.

- El alijo tiene 8 × 7 celdas por página. Las páginas adicionales se crean únicamente para la migración de partidas grandes. **Restock** completa pilas del alijo y añade otras si hay espacio para todo el lote. **Pack from stash** equipa la primera pieza disponible de cada ranura vacía y mueve a la mochila una pila de cada suministro que falte (munición compatible, vendajes y botiquines) si cabe. Solo utiliza existencias del alijo.
- Los bolsillos dan 6 × 3, Field pack 6 × 5 y Expedition pack 6 × 7. Para reducir la capacidad debes despejar las filas sobrantes.
- La M1911 usa M1911 ammo, Wisp usa 9 mm ammo y Ashfall usa Shells. Al iniciar la incursión se llena la carga con munición de la mochila. El HUD muestra carga y reserva por separado. Solo puedes recargar con la reserva compatible de la mochila. Abrir el inventario pausa la recarga y cambiar de arma la cancela. La carga acompaña al objeto al moverlo. Los valores son reglas abstractas de juego.
- Pulsa **Start raid**. Mira hacia una caja o cadáver cercano, abre con **E** o **I** y transfiere solo lo que necesites. Lo demás sigue en el contenedor. Sigue la flecha verde y permanece tres segundos dentro de cualquiera de las tres salidas.
- Al entrar se guarda solo el alijo. Si mueres, abandonas o recargas se pierde el equipo de la salida y el botín llevado. Al extraer se guarda también lo equipado y la mochila con su distribución, aunque el alijo esté lleno. Si falla la escritura al salir, conserva la pestaña y usa **Retry save** tras liberar espacio.
- Usa una pestaña por origen. La primera lectura de `umbria.stash.1` copia los contadores a `umbria.stash.2`, mantiene las victorias, añade el equipo nuevo y deja intacta la clave anterior. Al leer pilas antiguas por encima del límite, se reparte el exceso en la misma cuadrícula o, si está llena, en el alijo. Un guardado que no se puede validar bloquea la salida y se conserva.

| Entrada | Acción |
| --- | --- |
| WASD · C · Mayús | Desplazarse, alternar agachado, mantener para esprintar |
| Espacio | Saltar una valla o el capó de un coche |
| Cursor · botón derecho | Girar y mantener para concentrar la mira |
| Botón izquierdo · R · F | Atacar, recargar, usar cuchillo |
| E · I · H | Registrar, inventario, atención por zona |
| M · Esc | Mapa, pausa y controles |
| V | Cambiar de cámara durante la incursión |

## Cámaras

Cada incursión empieza en **Isometric**, con el ángulo original y un encuadre alrededor de un 10 % más amplio. Pulsa **V** para pasar a **Tactical** (cenital y amplia), **Low angle** (más baja y próxima) y **Close follow** (más centrada en el personaje). Otra pulsación vuelve a **Isometric**. La orientación horizontal se mantiene para que WASD siga las mismas direcciones.

Al mantener el botón derecho, la cámara se desplaza hacia el cursor y amplía gradualmente el encuadre un 16 %. Al soltarlo, se recentra y vuelve a su escala normal. La proyección del cursor y la selección de superficies siguen la inclinación y la escala de cada fotograma, también durante los cambios de vista.

## Zonas y atención

Los seis volúmenes independientes giran con el personaje y ajustan la altura según la postura. Son aproximaciones del personaje, sin seguir cada vértice de las animaciones. Se proyecta el cursor de la cámara activa y se compara la primera intersección del segmento de juego con cada zona y obstáculo. Una valla baja puede proteger las piernas y deja el torso de pie al descubierto. El cuchillo queda bloqueado por la valla. Los NPC desvían el punto de destino según distancia y movimiento. La zona depende exclusivamente de la geometría.

La sangre global y la vitalidad de cada zona son independientes. Una herida efectiva en la cabeza mata. Antes de que haya herida, el casco Mist puede bloquear el contacto un 20 % de las veces y el Ironwood un 40 %. Trail vest y Warden vest reducen el daño al torso un 25 % y un 50 %. Cada lesión de pierna multiplica la velocidad por 0,70. Con ambas queda el 49 %. La lesión del brazo dominante amplía mucho la retícula y la marca en naranja. El otro brazo no tiene efecto secundario.

Cada zona viva con sangrado pierde 1,5 puntos por segundo de vitalidad y otros tantos de sangre general. En **Field care** el tiempo se detiene. Usa **Bandage** para cortar el sangrado de esa zona. Después **Medkit** recupera hasta 40 puntos locales, con límite del 80 %. Ningún consumible repone sangre. La zona que llega a cero deja de sangrar y se pierde para esa incursión. Las penalizaciones por lesión permanecen hasta volver a la base. La muerte ocurre al agotar la sangre o sufrir una herida efectiva de cabeza.

## Visibilidad e interiores

La vista del jugador cubre 140° y 15 unidades. Una máscara de 181 muestras oscurece el terreno fuera del campo o tras obstáculos. Es independiente de la niebla ambiental de Three.js. Cada modelo de enemigo y caja, cadáver, marcador y aviso de registro se comprueba por separado contra un segmento de visión. El círculo que permite ver al personaje no revela objetos ocultos. Hay que mirar hacia el contenedor para abrirlo.

Dos refugios de madera tienen entrada en el centro del lado +Z y dos ventanas. Se puede ver por ellas y no atravesarlas. El techo y la parte alta de las paredes cercanas a la cámara se retiran para ver el interior. Hay una caja en cada casa y un guardia en la segunda. El resto de edificios conserva su función de cobertura. Para encontrar el primer refugio desde el inicio, avanza con **S + A** unas 16 unidades, luego con **S + D** unas 5 y entra con **W + D**. Mira hacia arriba a la izquierda para ver la caja.

Los stalkers tienen un campo visual de 110° y ven hasta 10 m de patrulla o 13 m en alerta. Los edificios, coches, troncos y cajas cortan su visión. Oyen pisadas desde cualquier dirección hasta 2,1 m en sigilo, 8,5 m al caminar o 17 m al esprintar, y disparos del jugador hasta 22 m. Los obstáculos reducen esos radios al 45 %. El signo **!** indica contacto visual. **?** indica que investigan la última pista o buscan alrededor. El ajuste de sonido del menú solo cambia lo que oyes tú.

El esprint tiene prioridad sobre el apuntado mientras te desplazas. Al soltar Mayús recuperas la postura anterior. La precisión de los enemigos depende de la distancia y de la velocidad real del jugador, incluso de cerca. El juego anima las piernas articuladas en función de la postura y de la dirección de marcha.

El efecto local [Weapons_Handun_Shot de unfa](https://freesound.org/people/unfa/sounds/565130/) se distribuye bajo [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Web Audio añade reflejos breves y ajusta la posición estéreo y el volumen de los disparos de los NPC.

## Modelos y pruebas

El juego reutiliza los once GLB activos de `public/models` mediante GLTFLoader. Los nuevos objetos se distinguen en el inventario y en el HUD. El modelo en mano se comparte entre las tres armas. Las paredes y los techos desmontables de los dos refugios se construyen en Three.js. No se necesita Blender para jugar.

## Verificación con Node 24

Sin servidor, `npm run test:logic` ejecuta las pruebas de inventario, simulación y salud. Incluyen migración, rechazo sin pérdida, cajas, cadáveres, equipo, cada tipo de munición, extracción, colisiones y las seis zonas desde el cursor. Se comprueban cobertura, cambio de orientación, protección con valores de azar fijos, acumulación de penalizaciones, muerte y consumo de ambos recursos.

Con el servidor activo, `npm test` ejecuta Playwright sobre la entrada real del juego. `node tools/cameras.mjs` comprueba las cuatro perspectivas, el encuadre, el movimiento, la repetición de tecla y la retícula en tres formatos de pantalla. Con `--compare` guarda cuatro capturas desde el mismo lugar. `node tools/restock.mjs` prueba la migración y el equipo. `node tools/stacks.mjs` comprueba guardados v2, límites de pilas, rechazos, recarga y preparación tras abandonar una incursión. `node tools/vault.mjs` prueba los saltos, el registro de un cadáver, el giro del campo de visión, la entrada y salida del primer refugio y el cambio de cámara al apuntar dentro de él. Los perfiles son temporales y las capturas quedan en `evidence/`. Para repetir los encuentros se fija el generador de la incursión en las pruebas de navegador. Puedes indicar la ruta de Chromium con `CHROMIUM_PATH` o usar `npx playwright install chromium` si falta. En equipos sin aceleración puedes reducir la escala de la prueba con `$env:TEST_SCALE='0.5'` en PowerShell.
