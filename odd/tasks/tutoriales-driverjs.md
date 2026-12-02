# Plan: tutoriales con Driver.js (uno por módulo y uno completo, repetibles)

Fecha: 2026-12-02. Estado: D1, D2, D3, D4, D5 y D6b implementados (ver «Estado» al final). D6 (móvil y lector de pantalla) y D7 pendientes. Librería: [Driver.js](https://driverjs.com/) 1.x (`driver.js`, MIT, sin dependencias).

## Objetivo
Que alguien que no es del sector cafetero entienda cada pantalla en dos minutos, sin leer documentación: un **tutorial corto por módulo** (se lanza desde esa pantalla) y un **recorrido completo** (todas las pantallas en orden). Se pueden **repetir cuando quiera**, no solo la primera vez.

## Lo que Driver.js ya resuelve (verificado en su documentación)
- Tour con pasos: cada paso resalta un elemento (selector, nodo o función) y muestra un cuadro con título y descripción (acepta HTML), `side` y `align`.
- Textos en español: `nextBtnText`, `prevBtnText`, `doneBtnText`, `progressText` («{{current}} de {{total}}») y `closeBtnLabel` (etiqueta accesible del botón cerrar).
- Teclado (flechas y Esc), foco inicial en el cuadro y lectores de pantalla; `animate: false` para quien prefiere menos movimiento.
- Si el elemento no existe: `waitForElement` (espera) o `skipMissingElement` (salta), útil porque nuestras vistas cargan datos después de pintar.
- Métodos `drive()`, `moveTo(i)`, `moveNext()`, `destroy()`, `isActive()` y ganchos `onNextClick`, `onDestroyed`.
- No documenta SSR: se usa solo en el navegador (importación dinámica dentro de un efecto o un clic).
- Seguridad: nuestra política de contenido ya permite estilos en línea (`style-src 'self' 'unsafe-inline'`), que es lo que inyecta la librería. Los textos se escriben en el código, nunca de datos del usuario (el cuadro acepta HTML).

## Skills revisados para integrar Driver.js (2026-12-02)
Se buscó con `npx skills find` (driver.js, product tour, onboarding walkthrough, react tour) y en skills.sh. Resultado: **no existe un skill de Driver.js que pase la barra de calidad**, así que no se instala ninguno de tours.

| Skill | Instalaciones | Veredicto |
|---|---|---|
| `rvanbaalen/skills@driverjs-guide` | 5, 0 estrellas, alerta Snyk «Warn» | Se descarta. Es genérico y no cubre React ni Next.js |
| `wp-guided-tour`, `frigade-engage`, `product-tour*` | de 1 a 13 | Se descartan: son de WordPress, un producto de pago distinto o casi sin uso |
| `addyosmani/web-quality-skills@accessibility` | 76,4 K | Opcional, para revisar foco y lectores de pantalla del cuadro |
| `currents-dev/playwright-best-practices-skill` | 114,2 K | Opcional, para el e2e del tour. Ya está instalado `playwright-best-practices` |

**Decisión:** se integra con la receta oficial para React (https://driverjs.com/docs/react-and-vue), no con un skill.
- El tour vive en un componente de cliente (`"use client"`), y `driver.js` se importa con `import()` dinámico solo al iniciar el tour (así no entra al servidor ni a la primera carga).
- Se arranca desde un clic o desde `useEffect`, y al desmontar se llama `destroy()`.
- Los pasos usan selectores `data-tour="..."`, no referencias guardadas, porque sobreviven a una nueva pintura de la pantalla.

## Diseño
**Registro de tutoriales** (`src/features/tutorial/tours/`): un archivo por módulo que exporta `{ id, title, route, roles, steps }`, y `full.ts` que los encadena en este orden: Precio máximo → Mercado → Operaciones → Competencia → Avisos y noticias → Asistente → Configuración (solo administrador).
**Anclas estables**: cada paso apunta a `[data-tour="mercado.precios"]`, nunca a clases de CSS ni a texto, así un rediseño no rompe el tutorial. Un test comprueba que todo `data-tour` citado existe en el código.
**Lanzador** (`TourProvider` en el shell): carga `driver.js` y su CSS solo al pedirlo (no pesa en el arranque), traduce los textos y expone `startTour(id)`.
**Recorrido completo entre páginas**: al pulsar «Siguiente» en el último paso de una pantalla, `onNextClick` navega con el router a la siguiente ruta y espera su primer elemento (`waitForElement`). Si la persona cierra, se guarda en qué paso quedó para «Continuar».
**Por rol**: los pasos llevan `roles`; un Usuario nunca ve costos, contratos ni Configuración, igual que no los ve en la app.
**Móvil**: en pantallas pequeñas la barra lateral es un cajón; el paso que señala el menú abre el cajón y los demás usan elementos de la propia pantalla. Cuadros de ancho máximo 90 vw, botones de 44 px.
**Estado**: `localStorage` por empresa y persona (`tour:<empresa>:<persona>` con `{ visto: [ids], ultimoPaso }`). Nada en el servidor al principio; si más adelante hace falta saber quién lo vio, se pasa a una tabla.

## Cómo se repite
1. **Botón «Ayuda» en la barra superior** (junto al de Asistente): menú con «Tutorial», «Recorrido completo» y la lista de módulos. Siempre disponible.
2. **Enlace «Tutorial»** al pie de cada pantalla, y en los estados vacíos (Competencia, Histórico).
3. **Primera vez**: una tarjeta pequeña («Le mostramos cómo leer esta pantalla.» con «Ver tutorial» y «Ahora no») en la primera sesión de una persona; «Ahora no» no vuelve a insistir.
4. **Parámetro `?tutorial=mercado`** en la dirección: sirve para enviar el tutorial por mensaje a un cliente.
5. **Asistente**: la IA puede ofrecer el tutorial de la pantalla y lanzarlo (misma función `startTour`).

## Contenido de cada módulo (borrador, en lenguaje llano)
| Módulo | Pasos |
|---|---|
| Precio máximo | 1) qué es esta pantalla («lo más que puede pagar hoy»); 2) la banda y su fecha; 3) el campo «¿y si pago…?» y el semáforo; 4) la franja «Todo al día»; 5) (administrador) pestañas Cálculo, Contratos, Costos |
| Mercado | 1) los 3 precios y qué es cada uno (FNC, bolsa de Nueva York, dólar) con «¿qué es?»; 2) de dónde viene el dato (origen y fecha); 3) la gráfica y cómo leerla; 4) pestañas Histórico y Estacionalidad; 5) «Corregir un precio» |
| Operaciones | 1) tabla de compras y ventas; 2) «Nueva operación»; 3) «Importar» una hoja; 4) pestaña «Comparar con el mercado» |
| Competencia | 1) qué es Almacafé y por qué llega solo; 2) «Registrar un precio»; 3) qué significa «desactualizado» |
| Avisos y noticias | 1) Avisos frente a Noticias; 2) cómo se genera un aviso; 3) la insignia del menú |
| Asistente | 1) abrir el panel; 2) elegir contexto (pantalla, documentos, internet); 3) adjuntar un archivo; 4) «Cómo lo pensó» y las fuentes; 5) las tarjetas con «Aplicar» |
| Configuración | 1) reglas; 2) usuarios; 3) documentos del asistente; 4) fuentes y su estado |
| Completo | los anteriores en orden, con una pantalla inicial («cómo funciona el mercado del café en 5 pasos»: siembra → cosecha → compra → trilla → venta; precio = bolsa + diferencial × dólar) |

Los textos se redactan con el cliente y se pasan por la guía de lenguaje simple; los términos del sector usan el glosario (`src/lib/glossary.ts`) para no definir lo mismo dos veces.

## Diseño visual (ajustado con `design-taste-frontend`)
Ese skill está pensado para páginas de marketing y declara fuera de su alcance los tableros de producto. Aquí solo se aplica a lo que sí es una superficie nueva: el cuadro del tutorial y la tarjeta de bienvenida. El resto de la app mantiene el sistema de diseño ya acordado.

**Lectura de diseño:** ayuda contextual para un comprador de café que no es técnico, con un lenguaje sobrio y de confianza, apoyada en los tokens que ya existen (pergamino, cafeto, espresso). Diales: variación 3, movimiento 3, densidad 5. El movimiento es poco porque la persona está aprendiendo, no mirando un escaparate.

**Reglas visuales del cuadro**
- **Un solo color de acento:** el cafeto (`--primary`) en el botón principal y en el borde del elemento resaltado. Nada de gradientes, brillos ni degradados en el cuadro.
- **Forma:** radio de 10 px, el mismo de los paneles laterales y tarjetas de la app; botones con el radio de los botones existentes. Una sola escala, sin mezclar píldoras.
- **Superficie y sombra:** fondo `--card`, borde de 1 px `--border` y sombra con el tono del fondo, no negra. Sin `backdrop-filter`.
- **Velo:** espresso `#231a14` al 55 %, nunca `#000`. Contraste del texto del cuadro contra su fondo de al menos 4,5 a 1 en claro y oscuro (los pares ya los comprueba `tokens.test.ts`; se añaden los del cuadro).
- **Modo oscuro desde el principio:** el cuadro lee los mismos tokens, y se revisa en los dos modos antes de dar un paso por terminado.
- **Movimiento con motivo:** el resaltado se desliza entre pasos (le dice a la persona hacia dónde mirar) y nada más; 250 ms, sin resortes ni rebotes. Con `prefers-reduced-motion` se pone `animate: false` y `smoothScroll: false`. Sin bucles infinitos ni pulsos en el botón de Ayuda.
- **Tamaños:** cuadro de 320 px de ancho máximo y 90 vw en móvil; botones de 44 px de alto; texto del cuerpo de 14 px.
- **Iconos:** los que ya usa la app (una sola familia). Sin emojis y sin dibujar iconos a mano.

**Reglas de texto (se revisan una por una antes de publicar)**
- **Cero guiones largos** en cualquier texto visible. Se usan punto, coma, dos puntos o paréntesis.
- Título de 6 palabras como máximo, descripción de 25 palabras como máximo, tratamiento de usted, verbos concretos. Fuera «potencie», «descubra», «sin fricciones» y similares.
- Sin etiquetas genéricas tipo «Paso 1». Cada título dice qué es lo que se mira («Los tres precios de hoy»). El contador «2 de 7» sí se queda porque informa.
- **Una etiqueta por intención:** «Tutorial» abre el de la pantalla y «Recorrido completo» abre el completo, igual en la barra superior, en el pie y en la tarjeta de bienvenida. No se alternan «Ayuda», «Guía» y «Tour».
- Botones de una sola línea: «Siguiente», «Atrás», «Listo», «Cerrar». Ninguno se parte en dos líneas.
- **Tarjeta de bienvenida:** una frase de 20 palabras como máximo, un botón principal («Ver tutorial») y uno secundario («Ahora no»). Sin viñetas ni contadores de tiempo inventados.
- Un solo registro de lenguaje en todo el tutorial: llano, sin jerga del sector sin explicar; los términos salen del glosario.
- Estados de carga y fallo del tutorial: si no se pudo cargar, un aviso corto («No se pudo abrir el tutorial. Intente de nuevo»), nunca un cuadro vacío.

**Lo que se descarta de ese skill por no aplicar a una ayuda dentro de un producto:** hero, bento, marquee, imágenes de portada y gancho de scroll.

## Tareas
| ID | Contenido | Prueba |
|---|---|---|
| D1 | `pnpm add driver.js`; `TourProvider`, `startTour`, textos en español, carga diferida, estilos con los tokens (cafeto/pergamino, claro y oscuro) y las reglas visuales de arriba | unitaria del proveedor: arranca, cierra, no se carga hasta pedirse; contraste del cuadro en `tokens.test.ts` |
| D2 | Anclas `data-tour` en las 7 pantallas y el shell; test de que todo ancla citada existe | test de anclas |
| D3 | Tutoriales por módulo (7) con roles | un test por módulo: pasos visibles según rol |
| D4 | Recorrido completo con navegación entre páginas, «Continuar» y progreso | e2e (Playwright): del paso 1 al último sin errores |
| D5 | Botón «Ayuda», enlaces por pantalla, tarjeta de primera vez, `?tutorial=` | e2e: se repite tras terminarlo; «Ahora no» no reaparece |
| D6 | Móvil (390 px) y accesibilidad: teclado, foco, `closeBtnLabel`, `animate: false` si hay preferencia de menos movimiento, revisión en claro y oscuro | e2e móvil; revisión manual con lector de pantalla |
| D6b | Auditoría de textos: ningún guion largo, límites de palabras, etiquetas únicas | test que recorre todos los pasos y falla ante `—`, títulos de más de 6 palabras o descripciones de más de 25 |
| D7 | Opción del asistente para lanzar un tutorial | prueba de la herramienta |

Estimación: D1–D3 de 2 a 3 días, D4–D5 2 días, D6–D7 1–2 días. Va después de que producción tenga base de datos, porque los pasos de Mercado y Competencia necesitan datos reales para tener sentido.

## Riesgos
- **Pasos que apuntan a datos que aún no cargaron**: `waitForElement` con tope y, si falla, `skipMissingElement` con un cuadro centrado.
- **Rediseños que rompen anclas**: el test de anclas lo detecta en CI.
- **Textos desactualizados frente a la app**: cada módulo declara de qué componente depende; un cambio de pantalla debería revisar su tutorial (lista de verificación en la plantilla de PR).
- **Dependencia nueva**: Driver.js es de un solo mantenedor; es pequeña y sin dependencias, y el registro de pasos es nuestro, así que se puede cambiar de librería sin reescribir el contenido.

## Estado (2026-12-02)
- **Hecho:** Driver.js 1.14.0 con carga diferida (`src/features/tutorial/`): registro `tours.ts` (7 pantallas, completo, por rol), `TutorialProvider`, botón «Ayuda» en la barra superior, tarjeta de bienvenida de una sola vez, `?tutorial=mercado` y `?tutorial=completo`, anclas `data-tour` en las pantallas, estilos con los tokens (acento cafeto, radio 10, velo espresso, `prefers-reduced-motion`).
- **Pruebas:** 42 (textos sin guion largo, límites de palabras, tratamiento de usted, cada ancla existe en el código, composición por rol, proveedor con Driver.js simulado, menú de ayuda, tarjeta de bienvenida).
- **Diferencias frente al plan:** no se guarda en qué paso quedó la persona («Continuar» queda fuera); el recorrido del asistente usa pasos centrados para el contexto y el compositor, porque el panel es un diálogo modal que bloquea los botones del cuadro; la tarjeta de bienvenida usa «Ver tutorial» para respetar una etiqueta por intención.
- **Sin hacer:** revisión en 390 px y con lector de pantalla (D6), prueba e2e con Playwright, y que el asistente lance un tutorial (D7). No se comprobó visualmente nada: el navegador de pruebas no está instalado.
