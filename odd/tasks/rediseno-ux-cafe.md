# Rediseño UX Smart Work Core (café)

Objetivo: llevar la app al diseño del artefacto https://claude.ai/artifact/KETDUm1z9SUogXWqD1vWzg, pixel perfect, sin romper datos, roles ni accesos.
Rama: `feat/rediseno-ux` (desde `feat/cafe-mvp`). Entrega: `ask-on-risk`. Runner: `pnpm test` (vitest), `pnpm typecheck`, `pnpm lint`, `pnpm test:e2e` (playwright).
Estado: PLAN v2 (corregido tras la ronda 1 del jurado). Ningún código tocado.
Regla de lectura: antes de T3 y T8 leer `node_modules/next/dist/docs/` (redirects con `has`, `searchParams`), como pide `AGENTS.md`.

## Specs

S1. Navegación en 3 grupos y 5 destinos: DECIDIR (Mercado, Precio máximo), REGISTRAR (Operaciones, Competencia), ENTORNO (Avisos y noticias, con insignia cereza de avisos nuevos). Configuración en el pie (solo ADMIN). Sidebar plana expandida de 240 px por defecto en escritorio, colapsable a iconos.
S2. Cada página abre con `PageHeader`: título 22/600, descripción 14 (máx. 62ch), acción principal a la derecha. El título de la página puede diferir del texto del menú (Precio: menú "Precio máximo", título "Precio máximo pagable", como en el artefacto).
S3. Sin tarjetas para contenido: secciones con encabezado y filas con divisores. Borde de caja solo para el panel lateral (formulario o detalle) y el resultado en vivo.
S4. Formularios largos en secciones numeradas, con resultado en vivo sticky y un solo guardado.
S5. Historial pasa a pestañas de Mercado: Gráfico, Histórico, Estacionalidad.
S6. Resumen y Noticias se fusionan en "Avisos y noticias" (`/entorno`): pestañas Avisos, Noticias, Línea de tiempo. Radar se absorbe en Avisos sin perder funciones (ver Q1 resuelta).
S7. La página `/asistente` se elimina; queda el botón "Asistente" (icono sparkles) arriba a la derecha que abre el sheet (512 px; móvil pantalla completa).
S8. El sheet ofrece, en este orden de entrega: contexto de la pantalla actual, Internet, historial, inicio con sugerencias (T10); documentos, otras páginas, adjuntos con vista previa y "Cómo lo pensó" (T12, con backend). Ningún control se entrega sin efecto real.
S9. Paleta café en claro y oscuro (tabla de tokens). Geist.
S10. Móvil: drawer lateral; tablas con scroll horizontal en caja; paneles laterales pasan a `Sheet`; toques >= 44 px.
S11. Todo dato lleva unidad, fecha y fuente en su línea de apoyo.
S12. Rutas viejas redirigen en un solo salto y con la pestaña conservada (tabla de redirects).
S13. Acceso: el cambio de rutas actualiza `access-destinations.ts` y su test; la aplicación de Cloudflare Access se cambia a mano por el usuario (ver Despliegue).

## Hallazgos del análisis (código vs artefacto)

- No existe `PageHeader`: el h1 se repite en 8 sitios con `text-xl` (20 px) y `PageTabs` lo renderiza junto a las pestañas con iconos (`page-tabs.tsx:43`).
- Sidebar: `variant="inset"` con `SidebarInset` bordeado y radio, `defaultOpen={false}`, `--header-height` 50 px, contenedor con `lg:overflow-y-hidden` (`app-shell.tsx:85,129,158`). El artefacto es una sidebar plana con `border-right`, topbar 52 px y página que hace scroll.
- No existen `Switch`, `Table`, `Frame`; tablas a mano; `Card` solo en alerts-zone y onboarding.
- `--focus` indefinido pero usado por `reui/badge.tsx:23,38`; `band-view.tsx:21-23` usa `bg-green-600/red-600`.
- `--success` y `--warning` son rellenos sólidos con `-foreground` de texto; 33 usos de `bg-success|bg-warning|text-white` en 18 archivos.
- El chat envía `{route,title,keyNumbers}` solo en modo sheet; no hay adjuntos, vista previa, razonamiento ni otras páginas. Con Internet activo ya se retiran las herramientas de administrador (`handle-chat.ts`); es comportamiento existente que el panel solo debe explicar.
- La vista previa de precio del código es `postPreview` (POST `/api/pricing/preview`, `useMutation` en `contract-form.tsx:132`); sus tests están en `admin-forms.test.tsx`. No existe `previewPrice`.
- `access-destinations.ts` lista las carpetas de página (`PAGE_ROUTES`) y tiene un test de sincronía; `/entorno` hay que añadirla y quitar las 4 rutas borradas.
- Contraste calculado: todo el texto cumple AA salvo tostado `#b8741a` sobre pergamino (3,36:1): solo relleno, línea de gráfico, o con texto `#6b4210` (6,97:1) encima.

## Decisiones tomadas por el jurado (resuelven las preguntas abiertas)

- Q1 Radar: "TRM hoy" pasa a una línea compacta arriba de Avisos; se conservan los filtros Estado, Gravedad, Tema y Periodo y el "Resumen por tema" del aside. Nada se pierde.
- Q2 "Inicio": se conserva como enlace pequeño bajo Configuración (el artefacto Sidebar se actualiza para mostrarlo).
- Logo: se conserva `SwcSymbol` (el "SW" del artefacto es un marcador) a 28 px junto a "Smart Work Core".
- Título de Precio: se conserva "Precio máximo pagable" (artefacto); breadcrumb usa el texto del menú. No es un defecto.
- Botón Asistente: icono sparkles (ya existe en código y en el título del sheet); los artefactos Mercado/Precio/etc. se actualizan del robot a sparkles.
- Sidebar usa superficie `#fbf8f1` (`--sidebar` = `--card`), no el fondo.
- Q3 adjuntos: en esta entrega PDF, TXT y MD, 5 MB como hoy; "subir todo" (Excel, imágenes) queda fuera y se decide aparte por privacidad.
- Q4 razonamiento: "Cómo lo pensó" muestra siempre las consultas realizadas; la frase de razonamiento solo si el proveedor devuelve partes `reasoning`; con el respaldo sin ellas, solo consultas.
- Q5 oscuro: propuesta derivada con contraste calculado; se valida con captura en T13.

## Plan de cambios

### A. Crear

| Pieza | Ruta | Medidas (fuente: artboard) |
|---|---|---|
| Referencia de diseño | `odd/design/swc-canvas/*.dc.html` + `odd/design/ref/*.png` (1440 y 390) | copia inmutable de los artboards y capturas; es la fuente de toda medida |
| `PageHeader` | `src/components/shell/page-header.tsx` | h1 22/600 tracking -.01em; desc 14, 62ch; acciones derecha con wrap; móvil h1 20, desc 13.5 (`MercadoMovil`) |
| `SectionHeader` | `src/components/layouts/section-header.tsx` | título 15/600; desc 13; acciones/filtros derecha; mb 10-12 |
| `FormSection` | `src/components/forms/form-section.tsx` | grid `32px 1fr`, gap 14, py 18, borde superior; círculo 26 px `primary-light` |
| `LiveResult` | `src/components/layouts/live-result.tsx` | 360 px, borde, radio 10, p 18, sticky top 16; móvil estático. Alimentado por `postPreview` con debounce 400 ms cuando el formulario es válido |
| `DetailAside` | `src/components/layouts/detail-aside.tsx` | borde, radio 10, p 18, gap 14; ancho por prop: Mercado 340, Precio 360, Operaciones 380, Competencia 360, Entorno 340; móvil: `Sheet` |
| `ui/switch.tsx`, `ui/table.tsx` | `src/components/ui/` | switch 40x24, thumb 18; th 12/500 apoyo py8 px10, td py10, divisor `#ece3d3`, tabulares, caja `overflow-x-auto` |
| `NavGroup` + insignia | `app-shell.tsx`, `nav.ts` | etiqueta 12/500 +.04em; ítem 40 px radio 8, activo `primary-light` 600; insignia cereza pill min-w 20, 12/500, con `aria-label` "N avisos nuevos", dato de `/api/alerts` (conteo de no vistos) |
| `EntornoView` | `src/features/entorno/*` | pestañas Avisos (con insignia "N nuevos"), Noticias, Línea de tiempo; reutiliza vistas actuales |
| `AssistantContextBar`/`Panel` | `src/features/asistente/` | chips 30 px `aria-pressed`; panel con switches |
| `AttachmentChip`, `FilePreview` | `.../attachments/` | chip 34 px; PDF en iframe blob; MD/TXT texto; pestaña "Texto que lee el asistente" con pasaje resaltado |
| `ReasoningBlock`, `SourcesCollapsible` | `.../reasoning-block.tsx` | `details`, fondo apoyo, radio 10, punto 18 px |

### B. Eliminar

- `src/app/(app)/asistente/page.tsx`, `assistant-page.tsx` y su test; vista "página" de `conversation-history.tsx`. Migración: en `chat.store` el campo `mode` de conversación se ignora; las conversaciones de modo página pasan a ser conversaciones normales del sheet (test de migración).
- Páginas `/historial`, `/resumen`, `/noticias` (pasan a redirects). `PageTabs` de una sola pestaña (Noticias). El h1 de `PageTabs`.
- Ítems del `NAV`: Historial, Resumen, Noticias, Asistente.
- Clases `bg-green-600/red-600`; variante `focus` rota (se define `--focus`).
- Ramas `pathname === "/asistente"` de `app-shell.tsx:155,160` (en T10, cuando la página ya no existe; T3 las deja intactas).
- Entradas viejas de `PAGE_ROUTES`: historial, resumen, noticias, asistente.

### C. Modificar

| Área | Cambio |
|---|---|
| Tokens | tabla abajo. Nuevos `--*-light` explícitos (primary, success, warning, destructive, info); `--success`/`--warning` siguen sólidos (success `#44601a`+blanco; warning `#b8741a`+texto `#1a120c`, verificado en test). Auditoría de los 33 usos. `--sidebar*` por referencia a `--card`/`--border`/`--primary`. Radio 0.5rem. Charts: cafeto, tostado, oliva, `#8a6a4a`, cereza. |
| Shell | `Sidebar variant="sidebar"` plana con `border-right`, `SidebarInset` sin borde ni radio, ancho 15rem, `defaultOpen` true en escritorio, topbar 52 px fondo superficie, switcher 44 px con etiqueta "Empresa activa", logo 28 px, pie: Configuración, Inicio, rol + tema (32 px). Scroll de página normal (se quita `lg:overflow-y-hidden`; revisar `ChartPanel` y alturas fijas). Padding `24px 28px 40px`; móvil 16. Botón Asistente 36 px (móvil 44x44, solo icono). Drawer móvil. |
| `PageTabs` | Sin h1 ni iconos; variante línea (borde inferior, activa 2 px primario, 13.5 px). Si hay <2 pestañas visibles, no renderiza barra. Estado en `?tab=`. |
| Acciones de cabecera | "Cargar precio del día", "Nueva operación", etc. abren el aside por URL (`?panel=nuevo` o `?panel=<id>`), independiente de la pestaña activa. |
| Mercado | `PageHeader` + "Cargar precio del día" (solo con `canLoadDailyPrice`); alertas en filas; franja KPI de 3 celdas (borde inferior 3 px la activa); pestañas Gráfico/Histórico/Estacionalidad (absorbe `history-view`, `seasonality-panel`, `news-by-day`); aside 340. |
| Precio | Pestañas Consulta / Cálculo / Contratos / Costos (USER: solo Consulta, sin barra); `contract-form` en 4 `FormSection` + `LiveResult`; `band-view` con tokens. |
| Operaciones | Pestañas Registro / Comparar; filtros; `ui/table`; fila seleccionada abre aside 380 (3 secciones + "Más datos"); Importar en `Dialog`; Anular conserva su confirmación. Permisos actuales sin cambio. |
| Competencia | Tabla de último precio; aside 360 "Registrar un precio"; "Agregar competidor" en `Dialog` solo ADMIN (como hoy). |
| Entorno | Ruta `/entorno?tab=avisos|noticias|linea-de-tiempo`; filtros Estado/Gravedad/Tema/Periodo; lista con divisores; aside 340. |
| Configuración, Empresas, Onboarding | `PageHeader`, tokens, `PageTabs` línea. Sin cambio funcional. |
| Asistente (sheet) | Medidas de `AsistentePanel/Inicio/Movil`; historial menú 300; partir `assistant-sheet.tsx` en header/log/composer; móvil `100dvh`. |
| Chat backend (T12) | Ver T12a-c. |

### Tokens (claro / oscuro propuesto)

| Token | Claro | Oscuro |
|---|---|---|
| background | `#f6f1e7` | `#14100c` |
| card / popover / sidebar | `#fbf8f1` | `#1d1812` |
| foreground | `#231a14` | `#f1e9dc` |
| muted-foreground | `#6b5f55` | `#a89c8c` |
| muted / secondary / accent | `#eee6d6` | `#2a231b` |
| border / input | `#e3d9c8` / `#d3c7b3` | `rgba(255,240,220,.12)` / `.16` |
| row divider (`--divider`) | `#ece3d3` | `rgba(255,240,220,.08)` |
| primary (fg) | `#1f5a44` (`#fff`) | `#5fb08c` (`#0f1d16`) |
| primary-light (bg/fg) | `#dcebe0` / `#174634` | `#1c2c23` / `#9fd3b9` |
| destructive (fg) | `#a8322b` (`#fff`) | `#e8806f` |
| warning sólido / light | `#b8741a` / bg `#f7e4bf` fg `#6b4210` | `#e0a24a` / `#2e2412` fg `#e0a24a` |
| success sólido / light | `#44601a` / bg `#e8f0d4` fg `#44601a` | `#a7c866` / `#222a14` fg `#a7c866` |
| info | = primary-light | = primary-light |
| ring | `#1f5a44` | `#5fb08c` |

## Método pixel perfect

1. Fuente única: `odd/design/swc-canvas/*.dc.html` (copia inmutable) y capturas `odd/design/ref/*.png`. Toda medida se cita como `artboard:línea`.
2. Cada tarea de pantalla incluye su comprobación: Playwright con datos fijos (fixtures por interceptación de `/api/*`), capturas 1440x900 y 390x844. Las líneas base se generan en T0 a partir de los artboards publicados (misma resolución, Chromium, un solo SO en CI, fuente Geist cargada), y la app se compara contra ellas con `maxDiffPixelRatio` 0,005 y máscara solo en texto de datos variable; además un test de medidas lee `getBoundingClientRect` de los elementos clave (topbar 52, ítem nav 40, control 36, sidebar 240, asideros) contra la tabla de medidas con tolerancia 1 px. Cada medida de las tablas se cita como `artboard:línea` al implementar. Se revisa por tarea, no solo al final.
3. Lista por pantalla: título/desc, alturas (control 36, ítem nav 40, topbar 52, switcher 44), gaps, bordes, estados vacío/carga/error, foco visible, contraste, sin scroll horizontal de página en móvil.

## Redirects (S12) y acceso (S13)

| Origen | Destino (un salto, 308) |
|---|---|
| `/historial` | `/mercado?tab=historico` |
| `/resumen` (`tab` ausente, `radar`, `avisos` o cualquier valor desconocido) | `/entorno?tab=avisos` (regla general al final, después de la de `linea-de-tiempo`) |
| `/resumen?tab=linea-de-tiempo` | `/entorno?tab=linea-de-tiempo` |
| `/noticias` | `/entorno?tab=noticias` |
| `/asistente` | `/mercado` |
| `/senales` | `/entorno?tab=avisos` |
| `/linea-de-tiempo` | `/entorno?tab=linea-de-tiempo` |
| (sin cambio) `/seguimiento`, `/preferencias` | `/configuracion?tab=reglas` |
| (sin cambio) `/fuentes`, `/acerca` | `/configuracion?tab=fuentes`, `/configuracion?tab=acerca` |

Archivos: `legacy-redirects.ts` y su test (deja de afirmar que `/resumen` y `/noticias` no redirigen), `next.config.ts` (reglas con `has` por query), `access-destinations.ts` (+`entorno`, −4) y su test, `access-paths.test.ts:22-23`, e2e `smoke.spec.ts:38-45,85`, `avisos-view.test`, `noticias-view.test`, `radar-view.test`, `pages.test`, `nav.test`, `page-tabs.test`.

Despliegue (manual, lo hace el usuario): añadir `swc.mecateo.co/entorno*` a la aplicación privada de Cloudflare Access y retirar las 4 rutas viejas. No se toca Cloudflare desde aquí. Mientras tanto un origen viejo solo devuelve un 308 hacia una ruta protegida y `proxy.ts` sigue exigiendo JWT.

## Plan de implementación

Rama `feat/rediseno-ux`. Un commit convencional por tarea (~400 líneas) con tests. Cada pantalla: test-first donde haya test relevante, captura pixel al cierre. `Risk:` por tarea.

| ID | Spec | Ruta | Contenido | Risk |
|---|---|---|---|---|
| T0 | todas | inline | Crear rama, commitear plan, copiar artboards y capturas a `odd/design/`; fixtures e2e y utilidad de captura. | none |
| T1 | S9 | inline | Tokens claro/oscuro, `--focus`, `--*-light`, radio, charts, sidebar por referencia; auditar los 33 usos; arreglar `band-view`. Test de contraste por par. | item 6: test de contraste + captura |
| T2 | S2,S3 | inline | `PageHeader`, `SectionHeader`, `ui/table`, `ui/switch`, `FormSection`, `LiveResult`, `DetailAside`, `PageTabs` línea + tests. | none |
| T3 | S1,S10 | inline | Shell: variante plana, topbar 52, switcher, logo, pie, scroll de página, drawer móvil, botón Asistente (sin tocar `NAV` todavía). Revisar `ChartPanel`/alturas fijas. | none |
| T4 | S5 | inline | Mercado (incluye pestañas Histórico y Estacionalidad). | none |
| T5 | S4 | inline | Precio: pestañas, 4 secciones, `LiveResult` con `postPreview`, `band-view`. Conservar `admin-forms.test`. | none |
| T6 | S3 | inline | Operaciones. | none |
| T7 | S3 | inline | Competencia. | none |
| T8 | S1,S6,S12,S13 | inline | Entorno + nav de 5 ítems/3 grupos + insignia + redirects + `access-destinations` + todos los tests de la lista, en un solo commit coherente. | item 3 (rutas y etiquetas consumidas por tests/Cloudflare); verificador independiente |
| T9 | S2 | inline | Configuración, Empresas, Onboarding. | none |
| T10 | S7,S8 | inline | Sheet: layout, chips (pantalla actual, Internet), inicio con 4 sugerencias, historial (menú), móvil, borrar página y migración de `chat.store`. | item 3 (borra ruta) |
| T11 | S8 | inline | `ReasoningBlock` y `SourcesCollapsible` con datos de `tool-trace` existentes; razonamiento solo si hay partes `reasoning`. | none |
| T12a | S8 | inline | Backend: `useDocuments` (activa/desactiva `search_documents`), `pages[]` con snapshots de otras páginas (herramientas de lectura ya existentes, con el rol del actor); UI de panel de contexto. | item 2 (alcance por rol/empresa): verificador |
| T12b | S8 | delegado | Adjuntos efímeros: PDF/TXT/MD, 5 MB, máx. 3 por mensaje, texto extraído tope 40 000 caracteres, sin persistir en RAG ni en servidor, scoping por empresa del actor, borrado al eliminar la conversación; vista previa y "Texto que lee el asistente". Superficies: server `src/server/assistant/**`, UI `src/features/asistente/attachments/**`. | items 1,2: verificador |
| T12c | S8 | inline | "Guardar en Documentos" desde un adjunto (reutiliza el uploader existente, audiencia por defecto solo administradores). | item 2 |
| T13 | todas | inline | e2e completo, capturas finales (claro y oscuro), limpieza, README/docs, actualizar artefacto (Inicio, sparkles, logo). | none |

Orden: T0 → T1 → T2 → T3 → T4 → T5 → T6 → T7 → T8 → T9 → T10 → T11 → T12a → T12b → T12c → T13. Sin controles muertos: lo que depende de backend no se muestra hasta su tarea.

## Log

L1 (2026-12-01, usuario): "Ahora quiero que analices todo el artefacto y analices con lo que yo tengo. Quiero que comiences a crear el plan de qué vas a crear, cómo lo vas a crear, qué vas a eliminar, cómo lo vas a modificar para que todo esté pixel perfect. Tienes la comparación. Cuando termines de crear todos los componentes, de mejorarlos, de hacer los ajustes, quiero que crees un plan para poder implementarlo. Termines todo eso, levanta un pequeño jurado que se encargue de revisar todo eso, que no haga falta nada, para luego hacer la implementación y la organización de todo."
L2: inventario del código y contraste calculado; plan v1.
L3 (jurado, ronda 1): ambos jueces confirman 2 graves: (a) `access-destinations`/Cloudflare sin cubrir; (b) redirects sin destino ni un solo salto. Un juez: `previewPrice` no existe (verificado: es `postPreview`); controles de contexto sin backend (ambos); variante `inset` y modelo de scroll; insignia; título de Precio; tokens `success/warning`; Q1; orden T4/T9; adjuntos sin criterios. Corregido en v2.
L4 (jurado, ronda 1 re-juicio): ambos jueces marcan F1-F11 RESUELTOS y F12 parcial. Sin graves abiertos. Se aplican las sugerencias: numeración sin hueco (T4..T9), línea base de capturas desde los artboards con tolerancia 0,005 y test de medidas, regla de `/resumen` con valores desconocidos, tabla de redirects explícita, ramas `/asistente` movidas a T11. VEREDICTO: APPROVED.
