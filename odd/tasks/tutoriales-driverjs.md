# Plan: tutoriales con Driver.js (uno por módulo y uno completo, repetibles)

Fecha: 2026-12-02. Estado: plan, sin código. Librería: [Driver.js](https://driverjs.com/) 1.x (`driver.js`, MIT, sin dependencias).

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

## Diseño
**Registro de tutoriales** (`src/features/tutorial/tours/`): un archivo por módulo que exporta `{ id, title, route, roles, steps }`, y `full.ts` que los encadena en este orden: Precio máximo → Mercado → Operaciones → Competencia → Avisos y noticias → Asistente → Configuración (solo administrador).
**Anclas estables**: cada paso apunta a `[data-tour="mercado.precios"]`, nunca a clases de CSS ni a texto, así un rediseño no rompe el tutorial. Un test comprueba que todo `data-tour` citado existe en el código.
**Lanzador** (`TourProvider` en el shell): carga `driver.js` y su CSS solo al pedirlo (no pesa en el arranque), traduce los textos y expone `startTour(id)`.
**Recorrido completo entre páginas**: al pulsar «Siguiente» en el último paso de una pantalla, `onNextClick` navega con el router a la siguiente ruta y espera su primer elemento (`waitForElement`). Si la persona cierra, se guarda en qué paso quedó para «Continuar».
**Por rol**: los pasos llevan `roles`; un Usuario nunca ve costos, contratos ni Configuración, igual que no los ve en la app.
**Móvil**: en pantallas pequeñas la barra lateral es un cajón; el paso que señala el menú abre el cajón y los demás usan elementos de la propia pantalla. Cuadros de ancho máximo 90 vw, botones de 44 px.
**Estado**: `localStorage` por empresa y persona (`tour:<empresa>:<persona>` con `{ visto: [ids], ultimoPaso }`). Nada en el servidor al principio; si más adelante hace falta saber quién lo vio, se pasa a una tabla.

## Cómo se repite
1. **Botón «Ayuda» en la barra superior** (junto al de Asistente): menú con «Tutorial de esta pantalla», «Recorrido completo» y la lista de módulos. Siempre disponible.
2. **Enlace «Ver tutorial»** al pie de cada pantalla, y en los estados vacíos (Competencia, Histórico).
3. **Primera vez**: una tarjeta pequeña («¿Quiere un recorrido de 2 minutos?» · Empezar · Ahora no) en la primera sesión de una persona; «Ahora no» no vuelve a insistir.
4. **Parámetro `?tutorial=mercado`** en la dirección: sirve para enviar el tutorial por mensaje a un cliente.
5. **Asistente**: la IA puede ofrecer «¿Quiere que le muestre cómo se lee esta pantalla?» y lanzarlo (misma función `startTour`).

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

## Tareas
| ID | Contenido | Prueba |
|---|---|---|
| D1 | `pnpm add driver.js`; `TourProvider`, `startTour`, textos en español, carga diferida, estilos con los tokens (cafeto/pergamino, claro y oscuro) | unitaria del proveedor: arranca, cierra, no se carga hasta pedirse |
| D2 | Anclas `data-tour` en las 7 pantallas y el shell; test de que todo ancla citada existe | test de anclas |
| D3 | Tutoriales por módulo (7) con roles | un test por módulo: pasos visibles según rol |
| D4 | Recorrido completo con navegación entre páginas, «Continuar» y progreso | e2e (Playwright): del paso 1 al último sin errores |
| D5 | Botón «Ayuda», enlaces por pantalla, tarjeta de primera vez, `?tutorial=` | e2e: se repite tras terminarlo; «Ahora no» no reaparece |
| D6 | Móvil (390 px) y accesibilidad: teclado, foco, `closeBtnLabel`, `animate: false` si hay preferencia de menos movimiento | e2e móvil; revisión manual con lector de pantalla |
| D7 | Opción del asistente para lanzar un tutorial | prueba de la herramienta |

Estimación: D1–D3 de 2 a 3 días, D4–D5 2 días, D6–D7 1–2 días. Va después de que producción tenga base de datos, porque los pasos de Mercado y Competencia necesitan datos reales para tener sentido.

## Riesgos
- **Pasos que apuntan a datos que aún no cargaron**: `waitForElement` con tope y, si falla, `skipMissingElement` con un cuadro centrado.
- **Rediseños que rompen anclas**: el test de anclas lo detecta en CI.
- **Textos desactualizados frente a la app**: cada módulo declara de qué componente depende; un cambio de pantalla debería revisar su tutorial (lista de verificación en la plantilla de PR).
- **Dependencia nueva**: Driver.js es de un solo mantenedor; es pequeña y sin dependencias, y el registro de pasos es nuestro, así que se puede cambiar de librería sin reescribir el contenido.
