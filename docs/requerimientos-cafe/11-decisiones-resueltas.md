# 11. Decisiones resueltas por defecto para construir el MVP

Fecha: 2026-11-30. Estado: PROPUESTA del analista, reversible. No modifica código ni configuración.
Entradas: `01` (secciones 14 y 15), `02` (permisos y ADRs), `04`, `05` (respuestas del cliente), `06`, `07`, `08`, `09`. `10-plan-mvp-v1.md` no existía al escribir este documento.

## 0. Reglas de este documento

- **Se respeta lo decidido en `05`**: una sola empresa; costos y margen en mezcla fija/porcentaje; el Usuario ve un rango aproximado del PMP; MVP sin gasto; noticias en español e inglés; menos de 10 usuarios con Cloudflare Access; sin Excel previo; competencia parcial (cooperativas y comercializadoras); las alertas cubren café físico, precio de compra y cobertura.
- Cada decisión trae: **Decisión**, **Justificación** (con fuente y fecha), **Descartadas**, **Configuración** (clave/valor o esquema zod conceptual), **Reversibilidad**, y dos listas separadas: **Resuelto por defecto** y **Requiere cliente**.
- Etiquetas de fuente: **[V]** leído en el original (en este documento o en `04`/`06`/`07`, todos consultados el 2026-11-30); **[R]** visto solo en resumen de buscador; **[D]** derivado por aritmética; **A VALIDAR** sin fuente suficiente. Los valores de ejemplo que no salen de una fuente se marcan **ILUSTRATIVO**.
- Principio común (RNF-13 de `01`): todo número que pueda cambiar es **dato con vigencia y fuente** en la base, editable por el Administrador; cambiarlo no exige código. Las variantes de fórmula son un enum cerrado (ADR-003); añadir una variante sí es código.
- Toda configuración se versiona con `vigenteDesde`, `fuente`, `aValidar: boolean` y `editadoPor`; los cálculos guardan la versión usada (RNF-08).

Esquema base reutilizado en todas las secciones (zod conceptual):

```ts
const Procedencia = z.object({
  fuente: z.string().min(1),          // URL o "cliente", "analista"
  consultadoEn: z.string().date(),
  aValidar: z.boolean(),
  nota: z.string().optional(),
});
const Versionado = z.object({ vigenteDesde: z.string().date(), procedencia: Procedencia });
```

---

## DEC-01 (P-01/P-02). Alertas: horizonte, criterio de aceptación del backtesting y «sin señal»

**Decisión propuesta.**
1. **Variable objetivo única**: precio interno FNC en COP por carga FR 94 (`FNC_CARGA_FR94`). Para las tres decisiones de `05` (bodega, fijar precio de compra, cobertura) se calcula **una sola probabilidad** y cambia solo el umbral de costo por uso (recomendación de `04`, sección 5).
2. **Horizontes**: 30 y 60 días calendario. 30 días es el horizonte que se muestra por defecto; 90 queda definido pero inactivo.
3. **Evento que se predice** (para un horizonte `h` y un uso `u`): `P( FNC(t+h) > FNC(t) × (1 + costoGuardar_u(h)) )`. Si la probabilidad es alta, se recomienda «guardar»; si es baja, «vender». En el uso «cobertura» la redacción cambia a «riesgo de baja: considerar cubrir» y **nunca** recomienda abrir una posición (lección de 2025 en `04`, sección 1).
4. **Costo de guardar por defecto** (configurable, A VALIDAR): `costoGuardar(h) = tasaFinanciacionAnual × h/365 + almacenamientoMensual × h/30 + mermaAlmacenamiento`. Valores iniciales: tasa y almacenamiento **vacíos**. Mientras estén vacíos, el uso «bodega» se evalúa con costo 0 y la alerta lo dice en la evidencia («sin costo de guardar configurado»).
5. **Criterio de aceptación del backtesting** (una regla pasa a `activa` solo si cumple los cuatro, en walk-forward con purga y embargo de `h` días):
   - a. Brier skill score frente a la frecuencia histórica (benchmark «ingenuo» c de `04`) **> 0**, y el límite inferior de su intervalo bootstrap por bloques al 80 % también > 0.
   - b. Al menos **24 eventos no solapados** en el periodo de prueba (con `h` = 30, unos 2 años de prueba).
   - c. Calibración: en cada tramo con al menos 5 casos (tramos de 10 puntos), |predicho − observado| ≤ 15 puntos.
   - d. Resultado económico en COP/carga, neto del costo de guardar, **no peor** que «vender siempre hoy» en el mismo periodo.
6. **Cómo se muestra «sin señal»**: la tarjeta de alerta muestra «Sin señal», sin flecha ni color de recomendación, con el motivo exacto, que sale de un enum cerrado: `SIN_BACKTEST_APROBADO`, `NO_SUPERA_REFERENCIA`, `DATOS_INSUFICIENTES`, `DATOS_DESACTUALIZADOS`, `PROBABILIDAD_EN_ZONA_NEUTRA`. Zona neutra: probabilidad entre 40 % y 60 %. La frecuencia histórica del evento se muestra como contexto («históricamente, a 30 días el precio subió más que el costo de guardar en el X % de los casos»), **sin** presentarla como recomendación.

**Justificación.**
- `04` (sección 2) propone «si no mejora el Brier de la frecuencia histórica fuera de muestra, no hay señal» y documenta walk-forward, purga y embargo y reglas propias de puntuación: [FPP3 §5.10](https://otexts.com/fpp3/tscv.html), [Gneiting & Raftery 2007](https://heibib.ub.uni-heidelberg.de/search/Record/1628649828), [scikit-learn calibration](https://scikit-learn.org/stable/modules/calibration.html) [V, 2026-11-30, vía `04`].
- La tesis del Rosario citada en `04` sugiere que el modelo ingenuo es difícil de batir a 1 mes [R]. Por eso el umbral pide «mejor que el ingenuo con margen estadístico», no un porcentaje de acierto arbitrario.
- Se usa el precio FNC como objetivo porque ya combina KC, TRM y prima (`04`, sección 1 [V]) y porque es el único histórico diario largo que existe (XLSX FNC desde 2003, `07` a.2 [V]). Su uso depende de DEC-06.
- 24 eventos y 15 puntos son **umbrales del analista** (A VALIDAR): con menos de unos 2 años de prueba no hay forma de distinguir una señal del ruido. Si el histórico autorizado no alcanza, la salida es «sin señal», que es lo honesto.

**Descartadas.** Un acierto mínimo fijo (por ejemplo 60 %): no es una regla propia de puntuación y se puede cumplir con un sesgo. Diebold-Mariano como criterio: tiene distorsión de tamaño en muestras pequeñas y el propio Diebold desaconseja usarlo de rutina (`04`). Un horizonte de 7 días: tiene más ruido y la decisión de bodega no se toma a una semana. Un modelo por cada uso: triplica el backtest con los mismos datos.

**Configuración.**
```ts
const ConfigAlertas = z.object({
  objetivo: z.literal("FNC_CARGA_FR94"),
  horizontesDias: z.array(z.number().int().positive()).default([30, 60]),
  horizontePorDefecto: z.number().int().default(30),
  zonaNeutra: z.tuple([z.number(), z.number()]).default([0.40, 0.60]),
  aceptacion: z.object({
    brierSkillMin: z.number().default(0),
    nivelIntervalo: z.number().default(0.80),
    eventosMinimos: z.number().int().default(24),
    desvioCalibracionMax: z.number().default(0.15),
    casosMinPorTramo: z.number().int().default(5),
    exigirNoPeorQueVenderHoy: z.boolean().default(true),
  }),
  costoGuardar: z.record(z.enum(["bodega", "compra", "cobertura"]), z.object({
    tasaFinanciacionAnual: z.number().min(0).nullable(),   // null = no configurado
    almacenamientoCopCargaMes: z.number().min(0).nullable(),
    mermaPct: z.number().min(0).nullable(),
  })),
}).and(Versionado);
```

**Reversibilidad.** Alta. Los umbrales y horizontes son datos. Cambiarlos invalida las aprobaciones de backtest anteriores (la regla vuelve a `validada` y hay que reaprobarla), y eso queda auditado.

**Resuelto por defecto:** objetivo, horizontes, criterio a–d, zona neutra y presentación de «sin señal».
**Requiere cliente:** (1) tasa de financiación y costo de almacenamiento reales, sin los cuales «guardar» no tiene costo; (2) aceptar que, con el histórico disponible, lo más probable en el arranque es «sin señal».

---

## DEC-02 (P-04). Contrato y fórmulas por defecto sin contratos reales

**Decisión propuesta.** Dos plantillas de contrato precargadas (inactivas hasta que el Administrador las revise) y tres variantes cerradas de `FormulaDeVenta` (ADR-003, `06` sección 6):

| Variante | Fórmula (por carga, a un FR dado) | Entradas del contrato | Entradas de mercado |
|---|---|---|---|
| `INTL_BOLSA_MAS_DIF` | `PV = kgExc(FR) × (KC + D)/100 × 2,20462 × TRM` | `D` (USc/lb), `referencia` FOT/FOB, `trmFuente` (DIA o FIJADA + valor), `kcFuente` (CIERRE_DIA o FIJADO + valor) | KC, TRM |
| `NAC_FNC_DIA` | `PV = FNC_carga(FR) + ajuste` | `ajuste` (COP/carga o % de FNC) | FNC del día |
| `NAC_PRECIO_FIJO` | `PV = precio pactado` | precio, unidad | ninguna |

donde `kgExc(FR) = 125 × 70 / FR` y `FNC_carga(FR)` es el total de la tabla FNC para ese FR (no la proporción lineal; `06` sección 2 [D]).

Variables que expone el **editor** (formulario, no texto libre): tipo de venta, variante, `D` con su unidad, referencia FOT/FOB, fuente del KC (cierre del día o valor fijado con fecha de fijación), fuente de la TRM (día o fijada), ajuste nacional (valor y modo), tipo de café, FR del contrato (base o por lote), tratamiento de la pasilla (DEC-03), estructura de costos asignada (DEC-04), vigencia. El editor muestra un **cálculo de ejemplo con los datos del día** antes de guardar y bloquea el guardado si falta una entrada (regla de `01` RF-05).

**Ejemplo con datos de `06`** (30-nov-2026: KC 268,20 USc/lb [V]; TRM 3.497 [R]; FR 94 [V]; pasilla 8,16 kg × 12.000 COP/kg [V]). `D` = 26,3 USc/lb es **ILUSTRATIVO**: es la prima de referencia FNC de feb-2026 [R], no un diferencial pactado. Comisión 1 % y margen 5 % son **ILUSTRATIVOS**.

| Paso | Internacional (`INTL_BOLSA_MAS_DIF`) | COP/carga [D] |
|---|---|---|
| Factor COP/kg por USc/lb | 2,20462 × 3.497 / 100 = 77,0956 | |
| kg excelso por carga | 8.750 / 94 = 93,0851 | |
| PV excelso | 93,0851 × (268,20 + 26,3) × 77,0956 | 2.113.464 |
| + pasilla (precio FNC) | 8,16 × 12.000 | 97.920 |
| = Ingreso bruto (base de %) | | 2.211.384 |
| − Costos fijos (DEC-04, 22,0 USc/lb exc.) | 22,0 × 77,0956 × 93,0851 | 157.882 |
| − Comisión 1 % del ingreso bruto | | 22.114 |
| − Margen 5 % del ingreso bruto | | 110.569 |
| **= PMP** | | **1.920.819** (15.366,6 COP/kg perg.) |

| Paso | Nacional (`NAC_FNC_DIA`, ajuste 0) | COP/carga [D] |
|---|---|---|
| PV = FNC FR 94 (incluye pasilla) | hoja FNC 30-nov-2026 [V] | 2.130.000 |
| − Transporte (2 USc/lb exc. convertido) | 2 × 77,0956 × 93,0851 | 14.353 |
| − Comisión 1 % | | 21.300 |
| − Margen 5 % | | 106.500 |
| **= PMP** | | **1.987.847** (15.902,8 COP/kg perg.) |

Lectura: con esos supuestos, comprar al precio FNC y vender a precio FNC **no es viable**. Es coherente con que las cooperativas cubren el acopio con cargo al precio (`06` sección 3 [V]). El ejemplo sirve como caso de prueba (RNF-14), no como cifra de negocio.

**Justificación.** `01` RF-05 define las dos fórmulas; ADR-003 elige la unión tipada; `06` sección 6 propone el enum. La fijación de KC o TRM (`kcFuente`/`trmFuente` = FIJADO) cubre la venta «a fijar» y la «TRM fijada» que ADR-003 deja abiertas, sin código adicional.

**Descartadas.** Expresiones libres (ADR-003 B: errores silenciosos e inyección). Precargar contratos «típicos» con D numérico: sería inventar un dato comercial.

**Configuración.**
```ts
const FormulaDeVenta = z.discriminatedUnion("variante", [
  z.object({ variante: z.literal("INTL_BOLSA_MAS_DIF"),
    diferencialUscLb: z.number(), referencia: z.enum(["FOT", "FOB"]),
    kc: z.union([z.object({ fuente: z.literal("CIERRE_DIA") }),
                 z.object({ fuente: z.literal("FIJADO"), valorUscLb: z.number().positive(), fijadoEn: z.string().date() })]),
    trm: z.union([z.object({ fuente: z.literal("DIA") }),
                  z.object({ fuente: z.literal("FIJADA"), valor: z.number().positive(), fijadaEn: z.string().date() })]) }),
  z.object({ variante: z.literal("NAC_FNC_DIA"),
    ajuste: z.object({ modo: z.enum(["COP_CARGA", "PCT"]), valor: z.number() }) }),
  z.object({ variante: z.literal("NAC_PRECIO_FIJO"),
    precioCopCarga: z.number().positive() }),
]);
const ContratoDeVenta = z.object({
  nombre: z.string(), tipoVenta: z.enum(["INTERNACIONAL", "NACIONAL"]),
  formula: FormulaDeVenta, tipoCafe: z.string(),
  frFuente: z.enum(["BASE", "LOTE"]), pasilla: z.enum(["PRECIO_FNC", "PRECIO_PROPIO", "CERO"]),
  estructuraCostosId: z.string(), estado: z.enum(["borrador", "activo", "cerrado"]),
}).and(Versionado);
```

**Reversibilidad.** Alta para los valores. Media para las variantes: una forma de contrato nueva (primas por puntaje, por ejemplo) exige una variante nueva.

**Resuelto por defecto:** variantes, campos del editor, plantillas y casos de prueba.
**Requiere cliente:** un contrato real (aunque sea anonimizado) para validar el PMP de punta a punta. Mientras no exista, el tablero del Administrador muestra «fórmula no validada con caso real».

---

## DEC-03 (P-05). Unidad base, factor de rendimiento, pasilla y catálogo

**Decisión propuesta.**
- **Unidad base de cálculo**: COP por carga de 125 kg de pergamino seco a un FR dado. **Presentación**: COP/carga y COP/kg (kilo = carga/125). La arroba (carga/10) solo se muestra si el Administrador la activa.
- **FR base**: 94, vigente desde 2024-04-01, fuente: hoja FNC del 30-nov-2026 [V] y nota de Vanguardia (21-mar-2024) sobre el cambio de 88 a 94 [R]. Se guarda como parámetro con vigencia porque las fuentes se contradicen (Cenicafé AT-295 menciona 92,8) (`06` sección 2).
- **FR por operación**: opcional; si falta, se usa el FR base. Rango aceptado: 80 a 130, con 2 decimales. Fuera de 88 a 100 (rango de la tabla FNC) se pide confirmación, porque Cenicafé reporta promedios de 88 a 112 [V, `06`].
- **Pasilla**: se valora, no se desprecia (regla de `01`). Por defecto `PRECIO_FNC`: kg de pasilla de la **tabla FNC** para el FR (sin interpolar; un FR no entero se redondea al entero más cercano y queda registrado) × precio FNC de la pasilla del día. Fuera de 88 a 100 no hay dato de tabla: la pasilla vale 0 y se avisa.
- **Historial de factores**: las operaciones conservan el FR y la tabla con que se registraron. No se recalculan. Esto responde a la pregunta abierta de RF-08.
- **Merma**: no es un costo aparte. Ya está dentro de `kgExc = 8750/FR` y de la tabla de pasilla. Así se evita contarla dos veces.

**Catálogo inicial** (editable; todos `aValidar: true` salvo donde hay [V]):

| Código | Nombre | Unidad base | Conversión | Fuente |
|---|---|---|---|---|
| `pergamino_seco` | Café pergamino seco | kg | carga = 125 kg; arroba = 12,5 kg | FNC hoja diaria [V] |
| `excelso` | Excelso (verde exportable) | kg | `kg_exc = kg_perg × 70 / FR`; saco = 70 kg | Cenicafé AT-295 [V]; saco 70 FNC [V] |
| `pasilla` | Pasilla (subproducto) | kg | `kg_pas = tabla_FNC(FR) × kg_perg/125` | Tabla FNC [V] |
| `especial` | Café especial | kg (pergamino) | igual a pergamino; atributo `puntaje` opcional 0–100 | Escala A VALIDAR: la SCA reemplazó el puntaje en nov-2024 [R, `06`] |
| unidades | kg, lb, carga_125, arroba_12_5, saco_70_exc | | 1 kg = 2,20462 lb | conversión física |

El saco de 60 kg no se carga en el MVP porque no está verificado (`06`); se añade como dato si aparece.

**Descartadas.** Base COP/kg de excelso: no es la unidad en que se le paga al productor. Proporción lineal `FRo/fr × Po` para otros FR: `06` muestra que difiere de la tabla FNC (2,275 M frente a 2,196 M a FR 88).

**Configuración.**
```ts
const ParametroRendimiento = z.object({ frBase: z.number().positive() }).and(Versionado);
const FilaTablaRendimiento = z.object({
  fr: z.number().int(), kgExcelsoCarga: z.number().positive(),
  kgPasillaCarga: z.number().min(0), precioPasillaCopKg: z.number().min(0),
}).and(Versionado);  // control: |kgExcelsoCarga − 8750/fr| < 0,01
const TipoCafe = z.object({
  codigo: z.string(), nombre: z.string(), unidadBase: z.enum(["kg"]),
  requierePuntaje: z.boolean(), activo: z.boolean(),
});
// clave/valor: precios.unidadPresentacion = ["carga_125","kg"]; precios.frRango = [80,130]
```

**Reversibilidad.** Alta: cambiar el FR base crea una nueva versión que solo afecta los cálculos nuevos.

**Resuelto por defecto:** unidad, FR base 94 con vigencia, valoración de la pasilla, catálogo y regla de historial.
**Requiere cliente:** (1) confirmar que paga por carga a FR medido por lote, o a precio por kg; (2) si revende la pasilla a un precio propio (variante `PRECIO_PROPIO`).

---

## DEC-04 (P-06). Base del porcentaje y conceptos iniciales de costos

**Decisión propuesta.**
- **Base de todo porcentaje (comisiones y margen)**: el **ingreso bruto del contrato por carga** = PV del excelso (o PV nacional) + ingreso de pasilla. No es circular, es la convención de «margen sobre ventas» y la puede verificar alguien que no conoce el sistema.
- **Orden de cálculo fijo**: ingreso bruto → menos costos fijos convertidos a COP/carga → menos porcentajes sobre ingreso bruto → menos margen → PMP. Si el PMP ≤ 0, el resultado es «no viable» (`01`, `06` sección 6).
- **Costos fijos** en su unidad de origen (USc/lb de excelso, COP/carga o COP/kg de pergamino), convertidos con la TRM y el FR del cálculo.

**Conceptos iniciales** (todos configurables, `aValidar: true`). Los valores en USc/lb son la guía Fairtrade Colombia del 24-mar-2025, a tasa de agosto de 2023, que **no está vigente** ([Fairtrade](https://www.fairtrade.net/content/dam/fairtrade/fairtrade-international/standards/small-scale-producer/coffee/Coffee%20Guidance%20Colombia%20FOB-Price-Deduction_SP.pdf) [V vía `06`, 2026-11-30]):

| Concepto | Aplica a | Modo | Valor inicial | Fuente / estado |
|---|---|---|---|---|
| Transporte a planta | INTL, NAC | fijo USc/lb exc. | 2 | Fairtrade [V], A VALIDAR |
| Trilla | INTL | fijo USc/lb exc. | 3,15 | Fairtrade [V], A VALIDAR |
| Sacos (tipo 7) | INTL | fijo USc/lb exc. | 1,75 | Fairtrade [V], A VALIDAR |
| Muestreo y análisis | INTL | fijo USc/lb exc. | 2 | Fairtrade [V], A VALIDAR |
| Transporte a puerto | INTL (FOB) | fijo USc/lb exc. | 3 | Fairtrade [V]; 0 si el contrato es FOT (`06` sección 4) |
| Logística de exportación | INTL (FOB) | fijo USc/lb exc. | 1,6 | Fairtrade [V], A VALIDAR |
| Financiación | INTL, NAC | fijo USc/lb exc. | 2,5 | Fairtrade «gastos financieros» [V], A VALIDAR |
| Contribución cafetera | INTL | fijo USc/lb exc. | 6 | Fairtrade «fondo cafetero» [V] y Semana [R]; recae en la exportación |
| Comisiones | INTL, NAC | % ingreso bruto | **vacío** | Sin fuente: requiere cliente |
| Margen mínimo | INTL, NAC | % ingreso bruto | **vacío** | Decisión de negocio: requiere cliente |
| Merma | — | — | no se carga | Ya incluida en FR y tabla (DEC-03) |
| Retención en la fuente | — | informativa | 0,5 % si la compra supera 160 UVT | Boletín Cafetero 21 [R]: es un anticipo de impuesto retenido al vendedor, **no un costo** de la empresa; se muestra en la compra. Confirmar con contador |

Los «gastos y margen exportador» (5,3 USc/lb en Fairtrade) **no se cargan**, porque el margen se configura aparte y se contaría dos veces.

Si comisión o margen están vacíos, el PMP se calcula para el Administrador con la marca «estructura incompleta» y **no se publica la banda del Usuario** (DEC-05).

**Descartadas.** Base «precio de compra» (markup): es circular (`PMP = (…)/(1+m)`); queda como opción del enum, no por defecto. Base «PV sin pasilla»: subestima la base cuando la pasilla se valora.

**Configuración.**
```ts
const Costo = z.discriminatedUnion("modo", [
  z.object({ modo: z.literal("FIJO"), valor: z.number().min(0),
    unidad: z.enum(["USC_LB_EXC", "COP_CARGA", "COP_KG_PERG"]) }),
  z.object({ modo: z.literal("PCT"), valorPct: z.number().min(0).max(100),
    base: z.enum(["INGRESO_BRUTO", "PRECIO_COMPRA"]).default("INGRESO_BRUTO") }),
]);
const ConceptoCosto = z.object({
  concepto: z.enum(["TRANSPORTE_PLANTA", "TRILLA", "SACOS", "MUESTREO", "TRANSPORTE_PUERTO",
    "LOGISTICA_EXPORT", "FINANCIACION", "CONTRIBUCION", "COMISION", "OTRO"]),
  nombreOtro: z.string().optional(),
  aplicaA: z.array(z.enum(["INTERNACIONAL", "NACIONAL"])),
  soloSiReferencia: z.enum(["FOB", "FOT"]).optional(),
  costo: Costo.nullable(),                 // null = pendiente
}).and(Versionado);
const EstructuraCostos = z.object({
  conceptos: z.array(ConceptoCosto), margenMinimo: Costo.nullable(),
}).and(Versionado);
```

**Reversibilidad.** Alta: son datos versionados y los cálculos pasados conservan su versión.

**Resuelto por defecto:** base del porcentaje, orden de cálculo, lista de conceptos y valores de referencia.
**Requiere cliente:** % de comisiones, % de margen mínimo y valores reales de transporte, trilla y financiación.

---

## DEC-05 (P-07). Banda y semáforo del PMP para el Usuario

**Decisión propuesta.**
1. **Banda en rejilla fija, no centrada**: `L = floor(PMP / S) × S`, con `S` = 50.000 COP/carga. El Usuario ve «Hasta aprox. $L – $L+S por carga» y su equivalente por kg (`L/125`). La rejilla está anclada en múltiplos de `S`: la banda no revela en qué punto de su intervalo cae el PMP.
2. **Semáforo de oferta**: el Usuario escribe el precio que piensa pagar `p`. Verde si `p ≤ L − S`; amarillo si `L − S < p ≤ L`; rojo si `p > L`. Los cortes son bordes de la banda, así que el semáforo no da más información que la banda (consultar muchas veces no permite afinar).
3. **Una banda por tipo de café y FR**, calculada con el **contrato de referencia** que elija el Administrador. El Usuario no sabe qué contrato es. Si hay varios contratos activos y el Administrador no eligió uno, se usa el de **PMP más bajo** (conservador).
4. **Instantánea diaria**: la banda se calcula una vez al día, con el cierre que se ingresa (DEC-06), y no cambia con cada consulta.
5. **Qué se oculta al Usuario** (además de la lista de `02` sección d): PMP exacto, `L` antes de redondear, contrato de referencia, D, fórmula, costos, margen, ingreso bruto y pasilla valorada. Si la estructura está incompleta o el PMP ≤ 0: «Sin precio de referencia hoy» o «No hay precio viable», sin cifra.
6. **Prueba de contrato** (`09` fase 3): serializa la respuesta del Usuario y falla si aparece cualquier número que no sea múltiplo de `S` en el bloque de PMP.

**Fuga residual aceptada.** Con el precio FNC visible, en un contrato nacional `FNC − L` revela «costos + margen» con un error de hasta `S`: ±2,4 % sobre 2,13 M. Es inherente a mostrar un rango. Un `S` mayor protege más y sirve menos. El Usuario que registra ventas ya conoce el PV de esas ventas (`02` sección d, punto 5).

**Ejemplo** (DEC-02): PMP internacional 1.920.819 → el Usuario ve «$1.900.000 – $1.950.000 por carga (≈ $15.200 – $15.600 por kg)». Con `p` = 1.880.000 el semáforo da amarillo; con `p` = 1.840.000, verde; con `p` = 1.910.000, rojo.

**Descartadas.** Semáforo con cortes en el PMP exacto: con búsqueda binaria se recupera el PMP en unas 20 consultas. Banda centrada (PMP ± x): revela el PMP como el centro. Ruido aleatorio: no es reproducible (RNF-08) y promediarlo lo elimina. Ocultar todo: contradice `05`.

**Configuración.**
```ts
const BandaUsuario = z.object({
  pasoCopCarga: z.number().int().positive().default(50_000),
  verdeSiPrecioMenorOIgualA: z.literal("L_MENOS_PASO"),
  contratoReferenciaPorTipo: z.record(z.string(), z.string().nullable()), // null = PMP más bajo
  frPublicados: z.array(z.number().int()).default([94]),
  horaInstantanea: z.string().default("17:00"),       // America/Bogota
}).and(Versionado);
```

**Reversibilidad.** Alta (es un dato). Reducir `S` aumenta la fuga y queda auditado.

**Resuelto por defecto:** forma, rejilla, semáforo, contrato de referencia y ocultamientos.
**Requiere cliente:** ninguno bloqueante. Conviene que el cliente confirme si `S` = 50.000 le resulta útil en campo.

---

## DEC-06 (P-08 y licencias). Contrato C y precio FNC con costo cero y riesgo legal mínimo

**Decisión propuesta.**
1. **Modo por defecto: ingreso manual diario asistido.** Una persona (Administrador o Usuario designado) copia de la página pública de la FNC tres datos: precio interno FR 94 (COP/carga), cierre del contrato C (USc/lb) y precio de la pasilla. El formulario enlaza la fuente, guarda quién lo cargó y cuándo, y avisa si el valor cambia más de 5 % frente al día anterior o si cae en fin de semana (el KC no cierra).
2. **TRM automática** desde datos.gov.co `32sa-8pi3` (CC BY-SA 4.0, con atribución a la Superfinanciera; `07` c [P]). Es la **TRM oficial del tablero**. La TRM que muestra la FNC (3.497 contra 3.498,46) se guarda solo como dato de la hoja.
3. **Captura automática del PDF FNC**: se construye y se prueba (`09` fase 0), pero queda **apagada** (`fuentes.fnc.modo = "manual"`) hasta tener la **autorización escrita** de la FNC. Con autorización pasa a `"pdf_auto"` y el ingreso manual queda como respaldo (ADR-004 C).
4. **Histórico**: el XLSX oficial FNC (2003 a hoy, `07` a.2) se carga una vez **solo con autorización**. Sin ella, el histórico empieza el primer día de captura y las alertas quedan en «sin señal» (DEC-01). **Yahoo Finance queda prohibido** en el producto y en el backfill: sus términos prohíben la recolección automática y el uso comercial (`07` b [L]). FRED/Pink Sheet no se usan en el MVP: exigen permiso del dueño del dato para uso no personal, o sus términos son no comerciales (`07` b [L]).
5. El KC del tablero se rotula «Cierre contrato C publicado por la FNC». Con esto deja de aplicar la regla de cambio de mes de RF-01 (DEC-13).

**Justificación.** Los términos de la FNC dicen «sólo para uso personal y no para fines comerciales» y «No está autorizado para usar robots, spiders…» «sin previa autorización otorgada, por escrito» ([términos FNC](https://federaciondecafeteros.org/terminos-y-condiciones-de-uso-contenido-web/) [L, 2026-11-30, vía `07`]). Un robot contradice la letra; transcribir a mano un precio de referencia público es el menor riesgo práctico disponible, pero **sigue siendo A VALIDAR jurídicamente**: los términos también limitan el uso comercial del contenido. No existe fuente gratuita, diaria y con licencia comercial limpia para el KC (`07` b, veredicto).

**Descartadas.** Licencia ICE o proveedor (costo, contradice `05`). Scraping sin permiso (incumple términos). Yahoo para el backfill (prohibido por términos). Stooq (bloqueado).

**Configuración.**
```ts
const FuentesMercado = z.object({
  fnc: z.object({
    modo: z.enum(["manual", "pdf_auto"]).default("manual"),
    autorizacionEscrita: z.object({ fecha: z.string().date(), referencia: z.string() }).nullable(),
    urlPublica: z.string().url().default("https://federaciondecafeteros.org/public/"),
    alertaVariacionPct: z.number().default(5),
  }),
  trm: z.object({ dataset: z.literal("32sa-8pi3"), atribucion: z.string().default("Superintendencia Financiera de Colombia") }),
  historicoFnc: z.object({ cargado: z.boolean().default(false), requiereAutorizacion: z.literal(true) }),
  fuentesProhibidas: z.array(z.string()).default(["yahoo_finance", "stooq", "investing", "tradingeconomics"]),
});
```
Regla de código: `pdf_auto` no se puede activar si `autorizacionEscrita` es null (validación zod con `refine`).

**Reversibilidad.** Alta: el cambio de modo es una opción, y el adaptador PDF ya existe.

**Texto del correo de solicitud de autorización** (lo envía el cliente desde su dominio; destinatario: canal de contacto de la FNC, `https://federaciondecafeteros.org/wp/contactanos/` según un procedimiento FNC de 2020 [R], **A VALIDAR** que siga vigente y si conviene dirigirlo a la Dirección de Investigaciones Económicas):

> **Asunto:** Solicitud de autorización escrita para uso interno de la información de precios publicada por la FNC
>
> Señores Federación Nacional de Cafeteros de Colombia
>
> [Razón social], NIT [número], comercializadora de café con sede en [ciudad], solicita respetuosamente autorización escrita, conforme a los Términos y Condiciones de Uso del contenido web de la Federación, para:
>
> 1. Consultar de forma automatizada, una vez al día y en horario posterior a su publicación, el documento «precio_cafe.pdf» publicado en federaciondecafeteros.org, para registrar el precio interno de referencia, el cierre del contrato C reportado, el precio de la pasilla y la tabla por factor de rendimiento.
> 2. Descargar una vez y, después, mensualmente el archivo «Precios, área y producción de café» (XLSX) publicado en la sección de Estadísticas Cafeteras.
>
> El uso es exclusivamente interno: un tablero privado con acceso restringido a menos de diez empleados de nuestra empresa, para seguimiento de mercado y análisis de precios de compra. No redistribuiremos, venderemos ni publicaremos la información a terceros. Citaremos siempre a la Federación Nacional de Cafeteros como fuente. La consulta automática se limitará a una petición diaria e identificará a nuestra empresa.
>
> Si la Federación dispone de un canal oficial (servicio de datos, archivo o suscripción) que prefiera para este fin, agradecemos nos lo indique. Quedamos atentos a las condiciones que estimen necesarias.
>
> Cordialmente,
> [Nombre], [cargo], [correo], [teléfono]

**Resuelto por defecto:** modo manual, TRM automática, fuentes prohibidas y texto del correo.
**Requiere cliente:** (1) enviar el correo y firmarlo como empresa; (2) designar quién carga el dato diario y a qué hora; (3) revisión jurídica del ingreso manual frente a los términos de la FNC (el analista no da asesoría legal).

---

## DEC-07 (P-09). Plantilla Excel de compras y ventas

**Decisión propuesta.** Un archivo `.xlsx` (también `.csv` UTF-8 con separador `;` y coma decimal) con una hoja `operaciones`, una hoja `instrucciones` y una hoja `catalogos` (listas válidas). Máximo 5.000 filas y 5 MB.

| Columna | Tipo | Obligatoria | Regla |
|---|---|---|---|
| `id_externo` | texto ≤ 64 | no | Si viene, es la clave de duplicado |
| `fecha` | fecha (celda fecha o `AAAA-MM-DD`) | sí | No futura; no anterior a 2000-01-01 |
| `tipo_operacion` | `COMPRA` \| `VENTA` | sí | |
| `tipo_cafe` | código del catálogo | sí | Debe existir y estar activo |
| `cantidad` | decimal > 0, hasta 3 decimales | sí | |
| `unidad` | `KG` \| `CARGA` \| `ARROBA` \| `SACO_70` \| `LB` | sí | Coherente con el tipo (`SACO_70` solo con `excelso`) |
| `factor_rendimiento` | decimal 80–130 | no | Si falta, se usa el FR base vigente en `fecha` |
| `precio_unitario` | decimal > 0 | sí | |
| `moneda` | `COP` \| `USD` | sí | |
| `unidad_precio` | `CARGA` \| `KG` \| `ARROBA` \| `LB` \| `USC_LB` | sí | `USC_LB` exige `moneda` = USD |
| `contraparte` | texto ≤ 120 | sí | Se normaliza (mayúsculas, sin tildes ni espacios dobles) para la deduplicación |
| `tipo_venta` | `INTERNACIONAL` \| `NACIONAL` | solo VENTA | Vacío en COMPRA |
| `bolsa_usc_lb` | decimal > 0 | VENTA internacional | |
| `diferencial_usc_lb` | decimal (puede ser negativo) | VENTA internacional | |
| `trm` | decimal > 0 | VENTA internacional | Si falta, se usa la TRM vigente en `fecha` y se avisa |
| `documento_soporte` | texto ≤ 64 | no | Factura o remisión |
| `observaciones` | texto ≤ 500 | no | |

**Duplicados.** La clave es `id_externo` si viene; si no, un hash de (`fecha`, `tipo_operacion`, `tipo_cafe`, cantidad normalizada a kg, `precio_unitario`, `moneda`, `contraparte` normalizada). Se detectan dentro del archivo y contra la base. Un duplicado **no se importa** y se informa como «duplicado de fila N» u «operación existente #id».

**Errores y vista previa.** El archivo se valida completo con zod y la pantalla muestra una vista previa: totales (válidas, con error, duplicadas, con aviso) y una tabla por fila con número de fila de Excel, columna y motivo en español. El usuario elige entre «Importar N filas válidas» y «Cancelar». La importación de las válidas es **una sola transacción** (o entran todas o ninguna). Se puede descargar el archivo de errores (mismas columnas + `motivo`) para corregirlo y volver a subirlo. Los avisos (FR o TRM tomados por defecto) no bloquean la fila.

**Permisos (resuelve RF-04 abierto).** Administradores y Usuarios importan y registran. El Usuario ve todas las operaciones (equipo de menos de 10) y edita o anula **solo las propias**. Anular es una baja lógica con motivo. El Administrador puede todo. Todo queda auditado.

**Descartadas.** Rechazar el archivo completo ante el primer error: frustra al usuario sin aportar seguridad, porque la vista previa ya evita importar datos corruptos. Una hoja por tipo de operación: duplica las columnas comunes.

**Configuración.** `importacion.maxFilas = 5000`, `importacion.maxMB = 5`, `importacion.modo = "validas_con_confirmacion"`, `importacion.claveDuplicado = ["id_externo"] | "hash_campos"`, `operaciones.usuarioEditaSoloPropias = true`. El esquema zod de la fila es el contrato que comparten la plantilla y el formulario manual.

**Reversibilidad.** Alta. Agregar una columna opcional no rompe plantillas anteriores.

**Resuelto por defecto:** todo lo anterior.
**Requiere cliente:** ninguno bloqueante; solo confirmar si registra bodega o lote (queda fuera del MVP según `01` sección 12).

---

## DEC-08 (P-10). Competidores iniciales y fuentes públicas

**Decisión propuesta.** Comparación por **ingreso manual con fuente** (`07` d). Se precarga esta lista, que el Administrador edita. La cobertura se muestra siempre («datos para X de Y»).

| Competidor | Tipo | Fuente pública verificable | Estado del dato |
|---|---|---|---|
| Almacafé / FNC por ciudad | referencia oficial | Tabla por ciudad en el PDF diario FNC ([precio_cafe.pdf](https://federaciondecafeteros.org/wp-content/uploads/2026/03/precio_cafe.pdf), [P] en `07`, 2026-11-30) | Disponible (16 ciudades); misma restricción de términos (DEC-06) |
| Comité de Cafeteros de Antioquia (FNC) | referencia regional | [antioquia.federaciondecafeteros.org](https://antioquia.federaciondecafeteros.org/aliados/invias/?lang=en): el resumen del buscador muestra un «Domestic Reference Price» fechado 2025-10-17 [R, 2026-11-30] | Posiblemente desactualizado; A VALIDAR |
| Cooperativa de Caficultores de los Andes | cooperativa | [delosandescooperativa.com/caficultor#precios-del-dia](https://delosandescooperativa.com/caficultor#precios-del-dia): tiene una sección «Precios del día» [L, `07`] | Cifras no extraídas: ingreso manual |
| Cadefihuila | cooperativa | [cadefihuila.co](https://cadefihuila.co): sin precio visible en la portada [L, `07`] | Sin dato |
| Coocentral (Huila) | cooperativa | Existe y representa a más de 3.500 caficultores en el Huila ([Portafolio](https://www.portafolio.co/economia/cafe-coocentral-de-talla-mundial-para-el-consumo-local-533486) [R, 2026-11-30]) | Sin dato público hallado |
| Olam Agro Colombia, Sucafina Colombia, Racafé, Sucden Colombia, Louis Dreyfus Company Colombia, Carcafé, Condor Specialty Coffee | comercializadoras y exportadoras | Principales exportadoras de 2025 después de la FNC ([Portafolio](https://www.portafolio.co/economia/agro/crecen-exportaciones-de-cafe-colombiano-en-2025-con-huila-y-antioquia-al-frente-637387), [Analdex](https://analdex.org/2025/08/06/los-15-departamentos-que-aceleraron-sus-exportaciones-gracias-al-cafe/) [R, 2026-11-30]) | No se encontró precio de compra público: «reportado manualmente» con soporte (foto o URL) |

Cada dato guarda: competidor, punto/ciudad, tipo de café, precio, unidad, FR si aplica, fecha del dato, fuente (URL o «reportado por [usuario]» con adjunto), confianza (`oficial | publicado | reportado`). Se marca desactualizado a los 7 días. Cualquier usuario puede registrar datos con confianza `reportado`; solo el Administrador edita la lista de competidores.

**Descartadas.** Scraping de sitios en JavaScript o de redes sociales: es frágil y de legalidad incierta (`07` d). Estimar el precio de quien no tiene dato: prohibido por RF-07.

**Configuración.**
```ts
const Competidor = z.object({ nombre: z.string(), tipo: z.enum(["referencia", "cooperativa", "comercializadora"]),
  url: z.string().url().nullable(), region: z.string().nullable(), activo: z.boolean() });
// clave/valor: competencia.diasDesactualizado = 7; competencia.permiteReporteUsuario = true
```

**Reversibilidad.** Alta.
**Resuelto por defecto:** lista inicial, modo manual, campos y vencimiento.
**Requiere cliente:** **en qué regiones compra** (define qué cooperativas importan) y quiénes son sus competidores directos. La lista anterior es nacional y genérica.

---

## DEC-09 (P-11). Fuentes de noticias y administración

**Decisión propuesta.**
- **Activas por defecto** (pipeline existente, filtrado a café):

| Fuente | Idioma | URL | Base |
|---|---|---|---|
| GDELT DOC 2.0 | ES y EN | `api.gdeltproject.org/api/v2/doc/doc` (1 petición cada 5 s) | Uso comercial permitido con cita y enlace ([GDELT about](https://www.gdeltproject.org/about.html) [L, `07`]) |
| Agronegocios | ES | `https://www.agronegocios.co/rss` | [P, `07`]; términos [NV] |
| Valora Analitik | ES | `https://www.valoraanalitik.com/feed/` | [P]; términos [NV] |
| Portafolio (economía) | ES | `https://www.portafolio.co/rss/economia.xml` | [P]; términos [NV] |
| El Tiempo (economía) | ES | `https://www.eltiempo.com/rss/economia.xml` | [P]; términos [NV] |
| Daily Coffee News | EN | `https://dailycoffeenews.com/feed/` | [P]; términos [NV] |
| Perfect Daily Grind | EN | `https://perfectdailygrind.com/feed/` | [P]; términos [NV] |

- **Registrada pero inactiva**: Google News RSS. Su propio feed dice «personal, non-commercial use» (`07` e [P]). Esto se aparta en parte de `05`, que menciona Google News; reactivarla es un interruptor del Administrador que asume ese riesgo.
- Solo se guardan **titular, enlace, fuente y fecha de publicación**, nunca el cuerpo.
- **Filtro de relevancia** (editable): ES `café, cafetero, caficultor, Federación Nacional de Cafeteros, cosecha cafetera, mitaca, roya, broca, precio interno`; EN `coffee, arabica, robusta, ICE coffee, Conab, Brazil frost, coffee harvest`. Categorías por reglas de palabras clave: clima, cosechas, exportaciones, mercado, política, otra. La clasificación automática se marca como tal y el Administrador puede corregirla.
- **Quién administra**: el Administrador (alta, baja y activación de fuentes, palabras clave y corrección de categorías). El Usuario solo lee y puede marcar «no relevante», que queda como sugerencia para el Administrador.

**Descartadas.** NewsAPI gratis (sus términos lo limitan a desarrollo). Reuters (sin respuesta) y La República (404) (`07` e). IA para clasificar en el MVP: tiene costo y la regla de palabras clave basta para menos de 100 noticias diarias (supuesto).

**Configuración.**
```ts
const FuenteNoticias = z.object({ nombre: z.string(), tipo: z.enum(["rss", "gdelt", "google_news"]),
  url: z.string().url(), idioma: z.enum(["es", "en"]), activa: z.boolean(),
  riesgoTerminos: z.enum(["bajo", "no_verificado", "alto"]), nota: z.string().optional() });
const FiltroNoticias = z.object({ palabras: z.record(z.enum(["es", "en"]), z.array(z.string())),
  categorias: z.record(z.string(), z.array(z.string())) });
```

**Reversibilidad.** Alta.
**Resuelto por defecto:** fuentes, filtro, categorías y responsable.
**Requiere cliente:** solo si quiere activar Google News asumiendo el riesgo de sus términos.

---

## DEC-10 (P-12). Calendarios de cosecha

**Decisión propuesta.** Calendarios como datos editables, todos `aValidar: true`. Las bandas de la gráfica se sombrean por grupo.

| Calendario | Periodo principal | Periodo secundario | Fuente |
|---|---|---|---|
| Colombia grupo A: Antioquia, Caldas, Risaralda, Valle del Cauca, sur del Huila, parte de Santander, mitad del Quindío | Cosecha principal **sep–dic** | Mitaca / traviesa **mar–jun** | Agronegocios, 25-mar-2021: estas regiones «estarán en traviesa o mitaca» en el primer semestre [L, 2026-11-30, [enlace](https://www.agronegocios.co/agricultura/cosecha-de-cafe-estaria-en-alrededor-de-seis-millones-de-sacos-en-el-primer-semestre-3144408)]. Para la zona central, Cenicafé: principal desde agosto, sube en septiembre y cae en diciembre; traviesa de marzo a mayo [R, resumen de buscador de publicaciones Cenicafé] |
| Colombia grupo B: Boyacá, Cundinamarca, norte del Huila, Cauca, Nariño, centro y sur del Tolima, otra mitad del Quindío | Cosecha principal **mar–jun** | Mitaca **sep–dic** | Misma nota de Agronegocios: estas regiones «estarán en cosecha principal» en el primer semestre [L]. Los meses exactos son A VALIDAR |
| Colombia nacional | Segundo semestre, unos 55 % de la cosecha | Primer semestre | Contexto Ganadero [R] |
| Brasil (arábica) | Cosecha **may–sep**, pico **jun–ago** | Ventana de helada **fin de jun–jul** | StoneX, 28-abr-2026: «typically begins in earnest in late April or early May and runs through September»; heladas «late June through July» [L, 2026-11-30, [enlace](https://www.stonex.com/en-gb/insights/brazil-s-coffee-harvest-begins-why-weather-during-the-harvest-window-matters-so-much/)] |
| Brasil (informes Conab) | Boletines en feb, may y sep | — | Conab 2026 (`04`, `07` [L]) |

Cuando exista autorización de la FNC (DEC-06), la estacionalidad colombiana se **deriva** de la producción mensual del XLSX FNC (hoja 8) y se muestra junto al calendario, que pasa a ser una referencia. El calendario Cenicafé 2027 (`07` f) lo carga a mano el Administrador si quiere más detalle por departamento.

**Descartadas.** Un único calendario nacional fijo en el código (incumple RF-02). Esperar a la tabla departamental de Cenicafé (avt0411, no se pudo abrir en esta sesión).

**Configuración.**
```ts
const Temporada = z.object({ calendario: z.string(), nombre: z.enum(["principal", "mitaca", "helada", "conab"]),
  mesInicio: z.number().int().min(1).max(12), mesFin: z.number().int().min(1).max(12),
  regiones: z.array(z.string()), color: z.string() }).and(Versionado);
```

**Reversibilidad.** Alta.
**Resuelto por defecto:** grupos A y B, Brasil y ventana de helada.
**Requiere cliente:** en qué departamentos compra, para elegir qué calendario se muestra por defecto. Es la misma pregunta que DEC-08.

---

## DEC-11 (P-12). Roles, alta de usuarios e inicio de sesión

**Decisión propuesta.**
- Inicio de sesión **solo con Cloudflare Access** (plan Free, «50 users», `09` sección 2.1 [L]), con política de lista de correos y código de un solo uso por correo. No hay contraseñas propias (se retira RNF-01 «hash con sal», `09` sección 5).
- **Autorización en la app** (ADR-002 A): tabla `usuarios` (email → rol, activo). Quien pasa Access pero no está en la tabla ve «pendiente de alta» y **no recibe ningún dato** (denegado por defecto).
- **Arranque**: variable de entorno `BOOTSTRAP_ADMIN_EMAILS` (uno o dos correos), leída solo si la tabla no tiene ningún Administrador. Se recomiendan **2 Administradores** para cumplir la invariante «al menos uno activo» sin bloqueo.
- **Alta**: el Administrador crea el usuario en la app (correo y rol) **y** lo añade a la política de Access. Son dos pasos documentados en una lista de verificación de la pantalla de usuarios. La app avisa si un usuario de la tabla nunca ha iniciado sesión.
- Roles: solo `ADMIN` y `USUARIO` (`01` RF-09). Se agrega `USUARIO` con la marca `cargaPrecioDiario` para designar quién ingresa el dato FNC (DEC-06) sin darle acceso a costos.

**Descartadas.** Roles desde grupos de Access (ADR-002 B: acopla dominio e infraestructura). Usuarios y contraseñas propios (más superficie de ataque y fuera del plan).

**Configuración.** `acceso.bootstrapAdmins` (env), `acceso.minAdminsActivos = 1`, `acceso.recomendadoAdmins = 2`; `Usuario = z.object({ email: z.string().email(), rol: z.enum(["ADMIN","USUARIO"]), activo: z.boolean(), cargaPrecioDiario: z.boolean().default(false) })`.

**Reversibilidad.** Alta.
**Resuelto por defecto:** todo.
**Requiere cliente:** la lista de correos con su rol y quién carga el precio diario.

---

## DEC-12 a DEC-18. Otras decisiones pendientes encontradas en 01–09

| ID | Pendiente (origen) | Decisión propuesta | Config | Requiere cliente |
|---|---|---|---|---|
| DEC-12 | TRM oficial del tablero (`07` c: FNC 3.497 frente a datos.gov.co 3.498,46) | datos.gov.co / Superfinanciera es la oficial. Se une por rango de vigencia (`vigenciadesde ≤ d ≤ vigenciahasta`) | `mercado.trmOficial = "datos_gov_32sa-8pi3"` | No |
| DEC-13 | Mes del contrato C y regla de cambio (RF-01) | Se muestra el «cierre del contrato C publicado por la FNC», sin elegir mes. La regla de cambio de mes queda fuera del MVP porque no hay fuente por vencimiento | `mercado.kcEtiqueta` | No |
| DEC-14 | Días para «desactualizado» (RF-01, RF-07 N configurable) | FNC y KC: desactualizado si no hay dato del último día hábil a las 18:00 (hora Bogotá). TRM: si no hay vigencia que cubra hoy. Competencia: 7 días. Noticias: no vencen | `frescura.{fnc,kc,trm}`, `frescura.competenciaDias = 7` | No |
| DEC-15 | Días hábiles y festivos (RF-01) | Fines de semana y festivos muestran el último dato hábil con su fecha. Los festivos colombianos son una tabla editable cargada cada año | `calendario.festivos[]` | No |
| DEC-16 | Escala de taza (RF-08, `06` sección 4) | Atributo opcional `puntaje` 0–100 por **operación**, no por tipo; sin efecto en el PMP del MVP | `catalogo.especial.puntajeOpcional = true` | Si vende especiales con prima por puntaje, se necesita una variante de fórmula nueva |
| DEC-17 | Alcance del Usuario sobre operaciones (RF-04, `02` d) | Ve todas, edita y anula solo las propias (DEC-07) | `operaciones.usuarioEditaSoloPropias` | No |
| DEC-18 | Asistente IA (`09` fase 9, ADR-005) | Desactivado en el MVP (`ia.habilitada = false`) hasta comprobar el costo cero. Nunca recibe costos en sesión de Usuario | `ia.habilitada` | No |

---

## Tabla resumen

| ID | Tema | Estado | Qué falta del cliente (no bloquea construir) |
|---|---|---|---|
| DEC-01 | Horizonte, backtest, «sin señal» | Resuelto por defecto | Costo de financiación y almacenamiento |
| DEC-02 | Plantillas y fórmulas de contrato | Resuelto por defecto | Un contrato real para validar |
| DEC-03 | Unidad, FR base, pasilla, catálogo | Resuelto por defecto | Confirmar unidad de pago y precio propio de pasilla |
| DEC-04 | Base del % y costos | Resuelto, con dos valores pendientes | **% comisión y % margen mínimo** (sin ellos no se publica la banda) |
| DEC-05 | Banda y semáforo del Usuario | Resuelto por defecto | Validar que `S` = 50.000 es útil |
| DEC-06 | Datos FNC y KC sin costo | Resuelto por defecto | **Enviar el correo a la FNC**, designar quién carga y revisión jurídica |
| DEC-07 | Plantilla Excel | Resuelto por defecto | — |
| DEC-08 | Competidores | Resuelto por defecto (lista genérica) | **Regiones de compra y competidores directos** |
| DEC-09 | Noticias | Resuelto por defecto | Solo si quiere activar Google News |
| DEC-10 | Calendarios de cosecha | Resuelto por defecto | Regiones de compra (misma pregunta que DEC-08) |
| DEC-11 | Roles y alta | Resuelto por defecto | **Lista de correos y roles** |
| DEC-12–18 | TRM, KC, frescura, festivos, taza, alcance, IA | Resueltos por defecto | Solo DEC-16 si vende especiales con prima |

Conteo: **18 decisiones resueltas por defecto**. Ninguna bloquea el desarrollo. Tienen insumos que **solo el cliente** puede dar: DEC-04 (comisión y margen), DEC-06 (envío del correo y quién carga el dato), DEC-08/DEC-10 (regiones y competidores), DEC-11 (usuarios) y DEC-02 (contrato real para validar). DEC-01, DEC-03, DEC-05, DEC-09 y DEC-16 tienen confirmaciones opcionales.

## Supuestos de mayor riesgo

1. **La FNC no autoriza o no responde** (DEC-06). Sin histórico autorizado no hay backtest y las alertas quedan en «sin señal» de forma indefinida. Además, el ingreso manual sigue en zona gris frente a sus términos. Es el riesgo que más afecta al valor del MVP.
2. **Los valores Fairtrade de agosto de 2023 se usan como costos** (DEC-04). Si el Administrador no los reemplaza, el PMP puede estar desviado en decenas de miles de COP por carga, y la banda del Usuario hereda ese error. Mitigación: marca «A VALIDAR» visible hasta que se editen.
3. **Fuga de margen por diferencia** (DEC-05). La banda revela «costos + margen» con un error de ±S en contratos nacionales. Si el cliente considera eso inaceptable, hay que subir `S` o quitar la banda en contratos nacionales.
4. **Umbrales del backtest fijados por el analista** (DEC-01: 24 eventos, 15 puntos de calibración). Son razonables pero no tienen fuente. Si son laxos, se publican señales sin respaldo; si son estrictos, nunca hay señal.
5. **Calendarios de cosecha de una nota de prensa de 2021** (DEC-10), con meses inferidos de semestres. Afectan el sombreado y, si se usan como variable, las señales.
6. **FR base 94** (DEC-03). Hay fuentes contradictorias sobre su historia (88, 92,8, 94). Un error en la vigencia altera la reconstrucción histórica del PMP y de las conversiones.
7. **Ingreso manual diario** (DEC-06). Depende de una persona: los días faltantes o los errores de digitación degradan el histórico. Mitigación: aviso por variación mayor a 5 %, marca de desactualizado y auditoría.

---

## Actualización 2026-12-01 (sincronizada con `inteligencia_mercado_cafe.html`)

- **DEC-06 (captura de la FNC).** El cliente tiene la autorización de la FNC. La captura ya no depende del ajuste `market.sources` ni de una autorización escrita registrada en la aplicación: la decide únicamente la variable de entorno del servidor `FEATURE_FNC_PDF`. Apagada, no sale ninguna petición.
- **Qué se captura.** El PDF diario `precio_cafe.pdf` (enlace leído de la página de estadísticas, porque su carpeta es el mes de subida): precio interno FR 94, cierre del contrato C y pasilla. El lector se verificó contra la hoja real del 2026-12-01.
- **Historial.** El libro `Precios-area-y-produccion-de-cafe-*.xlsx` de la misma página trae la hoja «1. Precio Interno Diario» con 8.731 días desde 2003-01-02. Se carga una vez al mes con `source = fnc_history`; un día que ya tiene valor no se toca.
- **Competencia.** La misma hoja trae «Precios de referencia en FR 94 para entrega en Almacafé» con 16 sucursales (precio por carga, kilo y arroba). Se guardan como el competidor «Almacafé / FNC por ciudad» de cada empresa, un precio por ciudad y día, con origen AUTO y confianza «publicado». No hay histórico: se acumula desde el día en que se enciende la captura. Un precio distinto el mismo día agrega una corrección (la tabla es solo de inserción).
- **Sigue manual.** El formulario diario (corrección), el histórico diario del contrato C (no hay fuente) y los precios de las demás compradoras (sin fuente pública).
- **Usuario principal.** Quien compra y vende café (comercializador); primera pantalla: «¿cuánto le pago hoy?».
- **Producto.** La aplicación es multiempresa y trae un asistente en un panel lateral (esto reemplaza lo dicho en 12 sobre una sola empresa y sin asistente).
