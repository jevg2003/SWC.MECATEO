# Simplificar la información (entrevista del 2026-12-01)

Objetivo: enfocar la app, no agregar ni quitar funciones; quitar ruido de lo que se ve para alguien que no es del sector cafetero.

## Respuestas del usuario (entrevista)
- Quién la usa: "El que vende y comercia con el café (el que produce, el que vende)". Se asume comercializador que compra y vende.
- Primera pregunta de la app: "¿Cuánto le pago hoy?" (Precio máximo es la pantalla de entrada).
- Qué ocultar: "Ajústalo a tu criterio" (decidido abajo).
- Qué automatizar primero: precios del día (FNC, Nueva York, pasilla), historial de años anteriores, precios de competidores, calendario de cosecha.

## Hecho (commits en feat/rediseno-ux)
- Entrada y menú: Precio máximo primero; la app abre en /precio.
- "Pendiente de configuración" dice quién lo completa; el administrador ve enlaces a Contratos y Costos.
- Avisos y noticias: 4 pestañas -> 2 (Avisos, Noticias). Radar y Línea de tiempo salen de la vista; sus enlaces viejos abren Avisos. El código de ambas vistas sigue en el repo sin ruta (pendiente borrar).
- Estacionalidad: sin los filtros que no le afectan; si no hay 3 años de datos, un aviso claro en vez de 12 filas "muestra insuficiente".
- Histórico: la tabla mensual solo lista meses con dato.
- Competencia: sin precios, un aviso claro y la lista de competidores plegada.
- Glosario (`src/lib/glossary.ts`, `Term`): "¿qué es?" en los 3 precios de Mercado, con definición de una línea.
- Verificador de cifras del asistente y herramienta de competencia.

## No se hizo, y por qué
- Automatizar precios del día e historial: la FNC exige autorización escrita; el capturador del PDF existe y está apagado (`src/server/jobs/queues.ts`). Pedir esa autorización es la acción de mayor valor.
- Precios de competidores: no existe fuente automática; solo carga manual o importación.
- Alertas "Sin señal": se dejan; compactarlas rompía el contrato de pruebas y requiere decidir qué mostrar.
- Inventario, "¿vendo hoy o espero?" y decisión de siembra: están en `inteligencia_mercado_cafe.html` pero no en el MVP; son módulos nuevos, no simplificación.
- Precio real de la bolsa de Nueva York: hoy es ingreso manual o del PDF de la FNC; un proveedor con cierre diario (Barchart, Commodities-API, Databento) requiere elegir y revisar licencia.

## Captura automática de la FNC (lista, apagada)
El cliente tiene la autorización; se enciende cuando la entregue en la presentación del MVP, sin cambiar código. Dos interruptores, ambos apagados por defecto:
1. Variable de entorno del servidor `FEATURE_FNC_PDF=true`.
2. Ajuste `market.sources` (global) fuera de "manual", desde Configuración.
Con eso el trabajo de las 16:00 (lunes a viernes) lee el PDF diario de la FNC y guarda precio interno, cierre del contrato C y pasilla con su fuente y fecha (`src/server/jobs/queues.ts`, `src/server/sources/fnc/capture-fnc.ts`). El historial oficial (Excel) y los precios de competidores no están automatizados: el primero necesita la misma autorización y un cargador; los segundos no tienen fuente estructurada.

## Cierre de lo que ya hay
- Se borraron las vistas Radar y Línea de tiempo (ya sin ruta) y sus pruebas.
- Pendiente de ejecutar: pruebas e2e (necesitan base de datos de prueba y servidor) y la comparación visual con los artboards (`odd/design/swc-canvas`).
