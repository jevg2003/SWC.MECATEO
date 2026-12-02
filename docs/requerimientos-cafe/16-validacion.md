# 16. Validación de aceptación (R-01..R-33)

Fecha: 2026-12-01. Rama: `feat/cafe-mvp` (commit `5782325`). Requisitos: `14-plan-v3.md` sección (a). No se modificó código de la aplicación.

**Entorno:** `next dev` en `:3200`, base desechable `cafe_playground`, Edge headless con `@playwright/test`, sin claves de IA. La TRM y las noticias son reales (las captura la app); el resto son datos de MUESTRA.

**Capturas:** carpeta `<S>` = `C:\Users\arbel\AppData\Local\Temp\claude\677b5f47ad31cd8a\20edbca3-cb42-446c-81fd-3db61b5bee33\scratchpad\shots`. Es temporal: copiar lo que se quiera conservar.

**Resultado:** 34 filas (R-01..R-33 más R-21b): **PASA 18, PARCIAL 13, FALLA 2, NO PROBADO 1.**

## Resultado por requisito

| ID | Resultado | Qué se hizo y qué se vio | Captura en `<S>` |
|---|---|---|---|
| R-01 Base de datos | PASA | Base vacía creada, migraciones aplicadas y app funcionando sobre Postgres. | (log del playground) |
| R-02 Precios históricos | PASA | Carga manual guardó la versión 2 en `quote`; la TRM se capturó sola (92 filas). | `20-quotes-valido` |
| R-03 Noticias guardadas | PASA | El job guardó 192 a 217 titulares en `news_item` con URL y fecha de captura. | `63-noticias` |
| R-04 Compras/ventas por empresa | PASA | Una empresa nueva no ve operaciones, contratos ni documentos de la otra. | `73-newco-operaciones` |
| R-05 Resultado de cada alerta | PARCIAL | Las alertas quedan en `alert` con su evidencia. `observed_result` nunca se escribe (búsqueda en el código). | `55-alert-evidence` |
| R-06 Multiempresa en BD | PASA | Dos y tres empresas; cabecera de otra empresa da 409 `COMPANY_CHANGED`; cookie ajena da 403 y lleva a `/empresas`. | `75-foreign-cookie` |
| R-07 Crawler diario | PARCIAL | TRM automática. FNC y contrato C son manuales (decisión legal del plan); la captura del PDF está apagada. | `10-mercado` |
| R-08 Último dato desactualizado | PARCIAL | Borrando los datos recientes aparece "Desactualizado" en los tres precios. No se pudo forzar una fuente caída. | `97-stale` |
| R-09 Historial con noticias | PARCIAL | Marcas por fecha y lista de titulares por día. Muchos titulares no son de café (D6). | `66-hist-news-open` |
| R-10 Estacionalidad | PASA | Con 2 meses: "muestra insuficiente". Con historia sintética 2021-2026: promedios por mes con N=6. Sombreado de cosechas de Colombia y Brasil. | `81-seasonality`, `65-hist-brasil` |
| R-11 Registrar compras/ventas | PARCIAL | Alta, validaciones, duplicado, fecha futura rechazada y anulación funcionan. El precio con decimales se guarda mal (D1). | `35-op-valid`, `39-op-decimal-after` |
| R-12 Importar Excel | PASA | XLSX y CSV válidos importados; errores por fila y columna; duplicado detectado; rechaza falso `.xlsx`, `.png`, vacío y más de 5 MB; plantilla descargable. | `37-import-errores-csv`, `37-import-valido-xlsx` |
| R-13 Comparar con mercado/competencia | FALLA | No hay vista que compare las operaciones propias con el mercado o la competencia. | `10-operaciones`, `10-competencia` |
| R-14 Fórmula por contrato | PASA | Contrato nuevo con ejemplo: 2.363.045 - 110.000 - 177.228 = 2.075.816 (redondeo). | `41-contract-filled` |
| R-15 Internacional y nacional | PASA | Nacional (FNC del día) e internacional (diferencial -12, FOB) guardados y calculados. | `42-precio-after` |
| R-16 Costos con certificaciones | PASA | Transporte, trilla, comisiones y certificaciones aparecen en el desglose. | `42-precio-after` |
| R-17 Margen mínimo | PASA | Margen 7,5 % guardado y aplicado; 150 % rechazado. | `40-costs-neg` |
| R-18 Configurar por contrato/cliente | PASA | Contrato con cliente y costos y margen propios, persistidos. Ver D1 sobre decimales. | `41-contract-filled` |
| R-19 Alerta guardar/vender | PARCIAL | Con historia sintética salió "Guardar el café" (30 días) y "Sin señal" (60 días). "Vender" no se observó. | `80-alerts-long` |
| R-20 Probabilidad y base | PASA | "Históricamente, en 33 de cada 39 casos parecidos (del ... al ...) el precio subió a 30 días", más "En qué se basa" (datos sintéticos). | `80-alerts-long` |
| R-21b Backtesting | PASA | "Backtest ... (58 casos): ... habría ganado ... COP/carga"; regla no aprobada marcada; con datos cortos, "histórico insuficiente: 41 días". | `80-alerts-long`, `55-alert-evidence` |
| R-22 Alertas solo en el tablero | PASA | Se ven en `/mercado`; "Marcar como vista" baja el contador y se guarda por usuario. | `30-mercado-alerts` |
| R-21 Competencia | PARCIAL | Precio manual con etiqueta MANUAL, cobertura "X de Y", URL `javascript:` y precio 0 rechazados. No hay captura automática. | `53-comp` |
| R-23 Catálogo, unidades, taza | PASA | Tipo nuevo con puntaje 87,5; 500 rechazado; borrar tipo o unidad en uso da 409 con mensaje claro. No se probó editar la tabla de factor de rendimiento. | `50-catalog` |
| R-24 Solo los tipos de la empresa | FALLA | Empresa creada solo con pergamino: el formulario ofrece los 4 tipos (D2). | `98-r24` |
| R-25 Login y 2 roles | PARCIAL | Roles ADMIN y USER aplicados en servidor. No hay login propio (identidad por Cloudflare Access, aquí simulada). | `90-user-mercado` |
| R-26 Administrador | PASA | Costos, márgenes, fórmulas, banda y usuarios: correo inválido rechazado, invitación creada, no deja desactivar al último ADMIN. No se probó cambiar el rol de alguien ya registrado. | `54-users`, `51-settings` |
| R-27 Usuario sin costos ni márgenes | PASA | USER ve solo la banda 2.350.000-2.400.000 y semáforo. `/configuracion` redirige; las APIs de costos, contratos, ajustes, miembros y documentos dan 403. Sin costos, márgenes ni precio exacto en las 35 respuestas revisadas. USER sí ve los precios de venta registrados en Operaciones. | `90-user-precio`, `91-user-band-2400000` |
| R-28 Agregar otro rol | NO PROBADO | Es una propiedad del código; no se observa desde la interfaz. | n/a |
| R-29 Trazabilidad | PARCIAL | Noticias: medio, URL y captura. Precios: fuente, autor y hora, pero `quote` y `trm_rate` no guardan URL por dato. | `68-fuentes` |
| R-30 Tareas programadas | PARCIAL | 5 cron registrados en `pgboss.schedule`; TRM y noticias corren al arrancar. No se vio disparar un cron; la banda no se publicó (antes de las 17:00 de Bogotá). | (consulta a la BD) |
| R-31 Resiliencia de fuentes | PARCIAL | Marca "Desactualizado" y panel Fuentes con "Reintentar". El aviso de fuente fallida no se pudo provocar. | `97-stale`, `68-fuentes` |
| R-32 Celular 390x844 | PARCIAL | 11 pantallas sin desborde horizontal de página (ADMIN y USER). El precio FNC queda fuera de vista y la tabla de operaciones se recorta (D12). | `95-m-user-mercado`, `montage-mobile` |
| R-33 Nombre y marca propios | PARCIAL | El encabezado y el selector muestran el nombre de la empresa. No se probó una "Marca" distinta del nombre. | `74-switcher` |

## Otros recorridos pedidos

| Recorrido | Resultado | Observación | Captura |
|---|---|---|---|
| Landing | PASA | Contenido de café, secciones y enlaces; sin errores de consola. | `02-landing-scrolled` |
| Pantalla de carga | PASA | Intro al entrar desde la landing; no bloquea después. | `03-intro-from-landing` |
| Onboarding y cambio de empresa | PASA | Sin IA usa preguntas básicas, valida nombre y NIT, crea la empresa y el selector permite volver. | `71-onb-9`, `72-picker` |
| Documentos | PASA | TXT/MD procesados; PDF falso queda "Falló" con motivo; `.jpg`, vacío y 6 MB rechazados. | `60-doc-falso-pdf` |
| Asistente sin clave | PASA | "El asistente no está configurado: falta la clave..." (503), sin llamadas pagas. Respuestas y RAG: NO PROBADO. | `61-assistant-nokey` |
| Precio diario (negativos) | PASA con defectos | Vacío y cero rechazados; variación de 94 % pide confirmación. Ver D4, D9, D10. | `20-quotes-variacion` |

**Consola y red:** sin `pageerror` en las pantallas recorridas. Los 4xx/503 registrados son los provocados por las pruebas negativas. `POST /api/news net::ERR_ABORTED` aparece al salir de la pantalla antes de que responda.

## Defectos por severidad

### Alta

**D1. Los campos de dinero borran la coma decimal y multiplican el valor sin avisar.**
Pasos: `/operaciones` > Nueva operación > unidad de precio por kilo > escribir `19200,50` en Precio unitario > Guardar. Se guarda **1.920.050 COP/KG**, sin ninguna advertencia.
También: costos (`45000,5` queda `450005`), consulta de banda (`2400000,5` queda `24000005`, semáforo Rojo), `2.400.000,5` queda `24000005`. En Cantidad, `2.400.000` queda `2,400`. El precio diario FNC/KC y el precio de competencia sí conservan la coma.

### Media

**D2. El catálogo por empresa se guarda pero no se usa (R-24).** Crear una empresa con solo "Pergamino seco" > Operaciones > Tipo de café: salen todos. `company_coffee_type` se inserta y no se lee; `getCompanyCatalog` devuelve el catálogo global.

**D3. Falta la comparación empresa vs mercado/competencia (R-13).**

**D4. Letras y signos se eliminan en silencio y cambian el número.** `1e5` queda `15`, `1e6` queda `16`, `-5` queda `5`, `abc1e5` queda `15` (operaciones, precio diario, banda, competencia). Debería rechazarse con un mensaje.

**D5. La banda acepta precio 0 y responde "Verde: su precio está por debajo de la banda".** USER > Precio máximo > `0` > Consultar.

**D6. Noticias "de café" que no lo son (R-09).** `/historial` > abrir un día: aparecen capturas, juegos de combate u obras del "Eje Cafetero", porque el término coincide con la región.

**D7. Titulares repetidos en Resumen.** El mismo titular aparece dos veces seguidas, una por el término "café" y otra por "coffee" (`10-resumen`).

**D8. El resultado observado de las alertas nunca se registra (R-05).**

### Baja

- **D9.** Campos obligatorios rotulados "(opcional)": fecha y los tres precios diarios, Competidor, Fecha del dato, Correo al invitar (`20-quotes-vacio`, `52-comp-empty`).
- **D10.** Precio diario vacío muestra dos mensajes por campo ("Ingrese un número mayor que cero" y "Debe ser mayor que cero").
- **D11.** Tras invitar con éxito, aparece "Escriba un correo válido" junto al mensaje de éxito (`54-users`).
- **D12.** Móvil: la tarjeta del precio FNC queda fuera de la vista (carrusel), la tabla de operaciones muestra 3 columnas y el selector "Medio" de Noticias se recorta.
- **D13.** Textos en inglés: "Displays the mobile sidebar." (`components/ui/sidebar.tsx`) y "Failed after" (`LatticeLoader`).
- **D14.** Subir un archivo vacío dice "Envíe un archivo con su tamaño."
- **D15.** Solo desarrollo: al abortar peticiones el servidor registra `uncaughtException: Error: aborted (ECONNRESET)`.

### Incidencia del entorno (no es de la aplicación)

Después de matar `next dev` a la fuerza, el navegador entró en un bucle de recarga (90 peticiones del documento en 13 s). Turbopack respondía `restart` por una caché vieja. Se resolvió borrando `.next/dev` (4,2 GB de caché regenerable, se borró durante esta validación); después, 1 petición por pantalla.

## Cómo ejecutar el playground

```bash
docker compose up -d                          # Postgres local en 5433
node scripts/playground.mjs                   # como ADMIN, en http://localhost:3200
node scripts/playground.mjs --role USER       # como Usuario
node scripts/playground.mjs --reset           # borra y vuelve a sembrar cafe_playground
```

- `Ctrl+C` detiene el servidor; la base queda. Solo puede haber un `next dev` por carpeta.
- Solo acepta bases cuyo nombre contenga `playground` (`PLAYGROUND_DB=cafe` se rechaza); nunca toca `cafe`.
- Las claves de IA y de Cloudflare Access se pasan vacías. El resto de `.env.local` (por ejemplo los flags de noticias) sí aplica.
- Siembra: empresa `[MUESTRA]`, ADMIN y USER, 8 semanas de FNC/contrato C/pasilla/TRM, costos, un contrato, dos operaciones, un competidor, una noticia, un documento, la evaluación de alertas y una banda del día hábil anterior (insertada directo, porque la publicación real es a las 17:00).
- El primer documento descarga el modelo de embeddings (~130 MB) si no está en caché.
- Si la página se recarga sin parar: detener y borrar `.next/dev`.

## Correcciones

Fecha: 2026-12-01, sobre `feat/cafe-mvp` (sin commit). Las secciones anteriores se conservan como foto de la validación. "Observado" es el playground reiniciado (`--reset`) en Edge, como ADMIN y como USER; capturas en `<S>\..\fixshots`.

### Defectos

| ID | Estado | Causa y arreglo | Evidencia observada |
|----|--------|-----------------|---------------------|
| D1 | Corregido | `NumericInput` rechazaba la tecla de la coma y los dígitos siguientes se pegaban. Ahora nunca altera el texto; si no es un número válido muestra el motivo y envía un valor que ningún esquema acepta. Precio unitario, costos, contrato, precio diario y banda admiten decimales, como su contrato de datos. | `19200,50` se guardó `19200.50`; costo `45000,5` se guardó `45000.5`; `2.400.000` queda igual en Cantidad. |
| D2 | Corregido (R-24) | Ver abajo. | |
| D3 | Corregido (R-13) | Ver abajo. | |
| D4 | Corregido | Igual que D1. | `1e5`, `1e6`, `abc1e5`: "No es un número válido"; `-5`: "No se admiten números negativos"; el texto queda como se escribió. |
| D5 | Corregido | `bandInput.price` exige mayor que 0. | `0`: "El precio debe ser mayor que 0", sin petición. |
| D6 | Corregido para capturas nuevas | "Eje Cafetero" ya no cuenta como el término "cafetero". Los titulares guardados antes conservan su marca `coffee` (no se escribió migración). | Prueba unitaria; los 50 titulares de `/api/history` no traían "Eje Cafetero". |
| D7 | Corregido | Una señal por titular (el primer grupo que coincide), no una por grupo. | Resumen sin titulares repetidos (116 líneas largas revisadas). |
| D8 | Corregido | `signals.evaluate` escribe `observed_result` cuando vence el horizonte (`SUBIO`/`NO_SUBIO`, precios y fechas). No se muestra en pantalla. | Prueba con Postgres; en el playground ningún horizonte ha vencido. |
| D9 | Corregido | La marca de obligatorio ahora respeta patrones (fechas, ids, regex); correo, cantidad y precio unitario declaran longitud mínima. | Sin "(opcional)" en precio diario, invitación, fecha, competidor. |
| D10 | Corregido | Un solo mensaje por precio diario. | 3 mensajes para 3 campos vacíos. |
| D11 | No reproducido | No se identificó ni cambió una causa específica; se agregó una prueba. | Envío vacío, inválido y luego válido, y Enter: tras el éxito no aparece "Escriba un correo válido". |
| D12 | Corregido | Móvil: indicadores apilados, operaciones como bloques "etiqueta: valor", selector de filtro limitado al ancho. | 390x844: precio FNC visible, selector Medio completo, tabla completa, sin desborde. |
| D13 | Corregido | Textos en español. | Cambio de texto; no se observó en pantalla. |
| D14 | Corregido | Un archivo de 0 bytes llega a la comprobación de vacío. | 400 "El archivo está vacío." |
| D15 | No corregido | Solo desarrollo: el mensaje sale del servidor de `next dev` al abortar una petición, no de código de la app. | |

En la consulta de banda, cuando el texto se rechaza, debajo queda visible el resultado de la consulta anterior.

### Requisitos

- **R-24, corregido.** `company_coffee_type` se lee en catálogo (USER recibe solo los suyos), operaciones e importación, competencia, contratos y banda. El ADMIN de la empresa los asigna en Configuración, "Tipos de café de la empresa" (`POST /api/catalog/company-types`, mínimo uno). Un tipo nuevo del catálogo no se asigna solo. Observado: con solo pergamino, el formulario y la banda ofrecen solo pergamino; registrar `excelso` por API da 409; un USER no puede asignar (403).
- **R-13, corregido (versión simple).** Operaciones, "Comparar con el mercado": promedio propio de compras y ventas (ponderado por kg, COP por carga) frente al promedio FNC (solo pergamino) y de la competencia, por período y tipo. Sin ajuste por factor de rendimiento; las operaciones en USD sin TRM se excluyen y se cuentan. Sin costos ni márgenes: la respuesta de USER solo trae precios.

### Filas PARCIAL

- Resueltas por los defectos: R-05 (D8), R-09 (D6), R-11 y R-18 (D1), R-32 (D12).
- Siguen igual: R-07 y R-21 (captura automática de FNC, contrato C y competencia: decisión legal del plan); R-08, R-30 y R-31 (falta observar fuente caída y disparo de cron, no hay defecto conocido); R-19 (no se observó "Vender": depende de los datos); R-25 (login por Cloudflare Access, decisión de arquitectura); R-29 (URL por dato en `quote` y `trm_rate` pide migración y cambios en la captura); R-33 (no se probó una marca distinta del nombre).

### Entorno

El bucle de recarga descrito arriba volvió a aparecer en la primera corrida (con `pnpm build` previo); se resolvió borrando `.next/dev`.
