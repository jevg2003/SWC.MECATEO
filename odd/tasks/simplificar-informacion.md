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
