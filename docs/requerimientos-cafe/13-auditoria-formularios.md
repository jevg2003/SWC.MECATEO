# 13. Auditoría de formularios

Estado antes de los cambios y corrección aplicada. Alcance: `src/features` y `src/components`.

## Tabla

| Formulario | Librería antes | Esquema zod | Entradas antes | Defectos | Corrección |
|---|---|---|---|---|---|
| Precio diario FNC (`mercado/daily-quotes-form.tsx`) | `FormData` + `useState` | `dailyQuotesInput` | `Input` de texto y de fecha nativa | Los precios aceptaban letras, `e`, signos y puntos de miles; punto decimal en la interfaz; errores sin asociar; la confirmación enviaba valores viejos si se editaba después | TanStack Form, `DecimalField`, `DateField`; editar descarta las advertencias; estado "Guardando…" |
| Tipos de café y unidades (`catalogo/catalogo-section.tsx`) | `FormData` | `createCoffeeTypeInput`, `createUnitInput` | `Input` sin controlar | kg por unidad aceptaba letras; errores en lista aparte, sin `aria-invalid`; "solo para el tipo" era texto libre; botón siempre activo | TanStack Form, error por campo, lista de selección para el tipo, bloqueo al enviar |
| Tabla de factor de rendimiento (mismo archivo) | `useState` | `saveYieldTableInput` | `Input inputMode=decimal` | Letras permitidas; conversión manual de coma a punto y `Number`; errores "Fila N" separados | TanStack Form con arreglo de filas, `NumberField` y `DecimalField` |
| Parámetros del servidor, 4 formularios (`configuracion/setting-form.tsx`) | `useState` + barra de guardado | `saveSettingInput` | `Input` de texto, fecha y hora | Porcentaje, paso, zona neutra, FR y lista de factores aceptaban cualquier texto | TanStack Form; numéricos con `DecimalField` (la lista solo admite dígitos, comas y espacios); fecha con `DateField` |
| Operación manual (`operaciones/operation-form.tsx`) | TanStack Form | `operationInputSchema` | `TextField` con `inputMode` | `inputMode` no impide letras; punto decimal; en venta nacional se enviaban cifras internacionales ocultas | `DecimalField` con decimales y signo por campo; precio en COP sin decimales; limpieza de campos ocultos |
| Anulación (`operaciones/operaciones-view.tsx`) | `useState` | `voidOperationInput` | `Input` | Validación manual; error sin asociar al campo | TanStack Form y `TextField` |
| Importar archivo (`operaciones/import-panel.tsx`) | `useState` | `importPreviewInput` | `input type=file` | Error del archivo fuera del campo | TanStack Form, error bajo el campo, estado "Revisando…" |
| Contratos de venta (`precio/contract-form.tsx`) | `useState` | `saleContractSchema` | `Input`, radios, casillas | Sin límites numéricos; errores con rutas técnicas (`formula.kc.value: …`); no había `form`, Enter no enviaba | TanStack Form; cada error bajo su campo; numéricos con signo y decimales según el campo |
| Estructura de costos (`precio/costs-form.tsx`) | `useState` | `costStructureSchema` | `Input inputMode=decimal` | Letras permitidas; un solo mensaje sin indicar el campo | TanStack Form, error por concepto y margen |
| Precio del usuario (`precio/band-view.tsx`) | `useState` | `bandInput.shape.price` | `Input inputMode=decimal` | Letras y signos permitidos | TanStack Form y `DecimalField` entero |
| Preferencias: umbrales y términos (`preferencias/preferencias-view.tsx`) | TanStack Form | `thresholdsSchema`, `termsSchema` | `NumberField`, `ChipListField` | `NumberField` convertía `1e5` pegado en `15` | `NumberField` usa la entrada numérica compartida |
| Nota de aviso (`avisos/signal-detail.tsx`) | TanStack Form | `noteSchema` | `AutoTextareaField` | Ninguno | Sin cambios |
| Rango de historial (`historial/history-view.tsx`) | Estado de vista | `historyInput.safeParse` | `DateRangePicker`, botones | Ninguno | Sin cambios |
| Filtros de avisos y noticias, periodo TRM, casillas de seguimiento | Estado de vista | No aplica (opciones cerradas) | `select`, selector de fechas, `Checkbox` | Ninguno | Sin cambios |
| Radios de tipo de café y FR en `/precio` | Estado de vista | `bandInput` en el servidor | `RadioGroup` | Ninguno | Sin cambios |

## Patrón único

- `@tanstack/react-form` con `revalidateLogic()` y validador `onDynamic`.
- Esquemas de `src/contracts` (o de `src/core`, que ellos reexportan). Cuando los valores del formulario no tienen la forma del contrato, una función los convierte y ubica cada error en su campo.
- Campos compartidos en `src/components/reui/form-fields.tsx`.
- Todo número usa `src/components/forms/numeric-input.tsx`.

## Entrada numérica compartida

- Es un campo de texto: la rueda del ratón no cambia el valor.
- Rechaza letras, `e`, `E`, `+` y `-` (salvo donde se admiten negativos). Un pegado no válido se rechaza completo.
- Muestra coma decimal y entrega al contrato texto con punto decimal.
- Pegar `1.234,5` entrega `1234.5`. Un punto escrito se toma como coma en campos con decimales y se ignora en campos enteros.
- Un pegado con la forma `1.234` se lee como mil doscientos treinta y cuatro.
- Opciones por campo: `integer`, `decimals`, `negative`, `list`.

## Decisiones por confirmar

- Los montos en pesos (precio FNC, pasilla, precio pensado, precio pactado, precio de operación en COP, costos en pesos) son enteros en la interfaz, aunque los contratos admiten decimales.
- En un campo con decimales, escribir puntos de miles a mano (`2.130`) se lee como decimal. La coma se ve en pantalla.

## Pendiente

- Algunos mensajes de `src/core` aún dicen "con punto decimal"; solo se ven con el campo vacío. `src/core` estaba fuera del alcance.
- `react-number-format` ya no se usa; falta quitarlo de `package.json`.
- Sin verificación en navegador real ni en teclado móvil.
