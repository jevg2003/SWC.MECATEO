# Plan: menos configuración, más automatización, IA que propone

Fecha: 2026-12-01. Estado: fases 0, 1 y 2 implementadas (migración 0013; las pruebas con Postgres quedan por correr). Objetivo: que la persona a cargo no configure «mil y una cosas», que la información llegue sola y que el sistema tenga iniciativa. Lo único que la persona hace a diario: comprar, vender, registrar.

## Principios
1. **La información entra sola.** Una persona solo digita lo que ninguna fuente publica (su propia compra o venta).
2. **Cada dato dice de dónde viene** (automático, manual, histórico) y cuándo; si falta o está viejo, el sistema lo dice solo.
3. **La IA propone, la persona confirma con un clic.** Nunca escribe directo en datos del negocio.
4. **Lo que no se puede inventar no se inventa**: toda cifra del asistente sale de una consulta (verificador de cifras ya activo).
5. **Un interruptor por fuente**, en el entorno del servidor, no en pantallas de configuración.

## Fase 0 — hecha (rama `feat/rediseno-ux`)
- Captura diaria de la FNC (precio interno, contrato C, pasilla) con enlace leído de la página, 3 veces por día hábil, una vez al arrancar. Interruptor `FEATURE_FNC_PDF`.
- Historial diario del precio interno desde 2003 (8.730 días) desde el libro de Excel de la FNC, mensual. Con eso Histórico y Estacionalidad dejan de estar vacíos.
- TRM (07:00) y noticias RSS (06:00 y 15:00) ya eran automáticas. Banda publicada a las 17:00.
- Etiqueta de origen real del dato en Mercado («captura automática del PDF diario» o «ingreso manual»).

## Fase 1 — salud de los datos y resumen del día (sin escritura de IA) — hecha
Qué: un worker `data.health` (cada hora hábil) que compara lo esperado con lo guardado: precio de hoy, TRM, noticias, banda publicada. Y un worker `briefing.daily` (17:05, después de la banda) que usa las herramientas de lectura del asistente para escribir un resumen de 5 líneas: precio máximo de hoy, qué cambió respecto de ayer, qué falta.
BD: tabla `data_health(source, expected_at, last_ok_at, state, detail)` y `briefing(company_id, day, text, evidence jsonb, created_at)`.
UI: franja de una línea en Precio máximo («Todo al día» / «Falta el precio de la FNC de hoy: se reintenta a las 12:00») y tarjeta «Resumen de hoy» en el panel del asistente. El resumen pasa por el verificador de cifras antes de guardarse; si una cifra no está respaldada, no se publica.
Hecho cuando: un día sin PDF se ve en la franja antes de que alguien pregunte, y el resumen cita la fuente de cada cifra.

## Fase 2 — «MCP interno»: el mismo registro de herramientas, con propuestas — hecha
Qué: el registro de herramientas del asistente (`src/infrastructure/ai/tools.ts`) pasa a ser el único punto de acceso de la IA a los datos, con dos clases: **lectura** (hoy) y **propuesta** (nueva). Una propuesta no escribe: crea una fila pendiente.
Herramientas de propuesta: `propose_operation` (a partir de un mensaje o un archivo adjunto: «compré 40 cargas a 2.140.000 a Juan»), `propose_competitor_price` (de un mensaje o de un PDF/Excel adjunto), `propose_contract` y `propose_costs` (a partir de un contrato PDF subido a Documentos; solo ADMIN).
BD: tabla `ai_proposal(id, company_id, kind, payload jsonb, evidence jsonb, status pending|applied|rejected, proposed_by, decided_by, decided_at)`.
UI: en el panel, la propuesta aparece como una tarjeta con los campos ya llenos y dos botones, «Aplicar» y «Descartar». «Aplicar» llama a los mismos endpoints de hoy (`operations`, `competition`, `pricing`) con el actor de la persona: mismos permisos, misma validación, mismo registro de auditoría.
Guardas: sin evidencia (archivo, mensaje o fuente) no se crea la propuesta; límite de propuestas por persona y hora; el rol no se amplía (un USER no recibe herramientas de costos); todo texto del archivo sigue marcado como no confiable.
Hecho cuando: una compra dictada en el chat se registra con un clic, y una propuesta no aplicada no cambia ningún dato.

## Fase 3 — entradas externas por webhook y workers que buscan
- `POST /api/hooks/:fuente` con firma HMAC y registro en `ingest_event` (payload, estado, error). Fuentes previstas: operaciones desde la contabilidad o una hoja de Google, y avisos de un formulario. Cada evento se valida con el mismo esquema que el formulario manual y, si algo no cuadra, queda como propuesta (fase 2) y no como dato.
- Worker de competencia: leer de la hoja diaria de la FNC la referencia de Almacafé por ciudad (ya viene en el PDF) y guardarla como precio de competidor con origen «automático». Para las demás compradoras, un lector por fuente solo cuando el cliente indique la página y su permiso; hasta entonces, propuestas desde archivos o mensajes (fase 2).
- Cierre diario del contrato C: hoy llega con la hoja de la FNC. Si el cliente necesita más (intradía, otros vencimientos), elegir un proveedor con licencia (Barchart, Commodities-API, Databento) y guardarlo en `quote` con su fuente.
- Notificaciones: cola de salida (`outbox`) para enviar el resumen del día o una alerta por correo o WhatsApp cuando el cliente lo pida.

## Fase 4 — iniciativa
- El panel del asistente abre con lo que importa hoy («Falta cargar la compra de ayer», «El precio máximo subió 1,2 %») calculado por `data.health` y `briefing.daily`, no por la IA improvisando.
- Sugerencias de simplificación de la configuración: al crear la empresa, la IA propone tipos de café, factores y un contrato inicial a partir del perfil y de un documento subido; la persona confirma.

## Orden y esfuerzo (estimado)
Fase 1: 2–3 días. Fase 2: 4–5 días. Fase 3: 3–4 días por entrada. Fase 4: 2 días.
Decisiones que necesito del cliente antes de la fase 3: qué sistema usa para ventas y compras (hoja, ERP, WhatsApp), a qué hora publica su equipo el precio, y quién recibe las alertas.

## Riesgos
- Una cifra mal leída del PDF: ya hay umbral de variación y rango plausible; el historial es solo de lectura.
- Propuestas de IA con datos falsos en archivos: nada se aplica sin clic y todo se audita.
- Dependencia de la estructura de la página de la FNC: el enlace se lee de la página con respaldo, y si el PDF cambia de formato el lector rechaza todo en vez de guardar a medias (la hoja manual sigue disponible).

## Actualización 2026-12-01 (tarde)
- Fases 1 y 2 implementadas por un subagente y verificadas (typecheck y 1.148 pruebas; las de Postgres no se pudieron correr aquí).
- Se borraron de la base de desarrollo los 9 valores manuales de prueba. La hoja de la FNC ahora gana a un primer valor manual del día; una corrección manual posterior se conserva.
- Bolsa de Nueva York: segunda fuente con API Ninjas (`NINJAS_API_KEY`, cola `capture.ny` a las 17:30 días hábiles). La hoja de la FNC sigue siendo la fuente oficial del cierre; esta solo llena si no hay uno. Unidad (USc/lb) de la respuesta sin verificar con una llave real.
- Con la captura encendida, el formulario «Precio diario FNC» pasa a ser «Corregir un precio», plegado.
