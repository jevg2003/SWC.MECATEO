# Dominio y arquitectura: inteligencia de mercado para una comercializadora de café

Estado: **propuesta para discusión** (nada de esto está decidido). Fecha: 2026-11-30.
Base: requerimiento textual del cliente (puntos 1 a 10) y lectura del repo actual (Next.js 16, TypeScript, `src/core` puro y probado por `src/core/architecture.test.ts`, `src/infrastructure/sources/*`, estado del usuario en el navegador con Zustand, autenticación por Cloudflare Access).

Convenciones:

- **[V]** verificado en esta sesión, con fuente citada al final de (e).
- **[NV]** no verificado: conocimiento general o supuesto que el cliente o una prueba técnica deben confirmar.
- **[Pregunta]** decisión que le corresponde al cliente.

---

## 0. Punto de partida: qué se reutiliza del repo

| Pieza actual | Uso en el dominio cafetero |
|---|---|
| `src/core` sin dependencias de React/Next (regla en `architecture.test.ts`) | Se mantiene: todo el modelo de abajo vive en `src/core`. |
| `SourceAdapter<Q, T>` + `Provenance` (`src/core/ports/source-adapter.ts`, `src/core/domain/provenance.ts`) | Patrón de capa anticorrupción para cada fuente externa. `SourceId` crece con `fnc`, `ice-c`, `cftc`, etc. |
| Adaptador TRM vía datos.gov.co (`src/infrastructure/sources/datos-gov-co`) | Se reutiliza para la TRM. |
| `Signal` / `Alert` con `evidence[]` (`src/core/domain/signal.ts`, `alert.ts`) | La forma "señal con evidencia" ya existe; la alerta cafetera agrega probabilidad, horizonte y referencia a backtest. |
| `source-health.ts` | Base del tablero de salud de las fuentes de mercado. |
| Adaptadores RSS / Google News | Base para las noticias de café. |
| **Estado en el navegador, sin base de datos** (`docs/deploy.md`) | **No sirve** para el nuevo requerimiento: costos, márgenes, roles y compras/ventas exigen persistencia y autorización en el servidor (ADR-001 y ADR-002). |

Conflicto de lenguaje: en el repo actual `contract.ts` significa *contrato público SECOP*. En café, "contrato" significa dos cosas distintas (ver glosario). Se recomienda retirar el término viejo al migrar, no reutilizarlo.

---

## (a) Lenguaje ubicuo: glosario del dominio cafetero

### Producto y unidades

| Término | Definición en este sistema | Nombre en código (propuesto) |
|---|---|---|
| **Café pergamino seco (CPS)** | Grano con cascarilla (pergamino), secado. Es lo que la comercializadora le compra al productor. | `TipoDeCafe` código `pergamino_seco` |
| **Carga** | Unidad de compra al productor: 125 kg de pergamino seco. La FNC publica su precio interno por carga. [V] | `Unidad.carga` |
| **Café excelso / verde** | Grano trillado, listo para exportar. | `excelso` |
| **Saco** | Unidad de exportación: 70 kg de excelso. [NV] | `Unidad.saco70` |
| **Libra (lb)** | Unidad del contrato C (centavos de dólar por libra). 1 kg = 2,20462 lb. | `Unidad.libra` |
| **Factor de rendimiento** | Kilos de pergamino seco necesarios para obtener 70 kg de excelso. La referencia FNC es **factor 94**. [V] A mayor factor, peor rendimiento y menor precio. | `FactorDeRendimiento` (VO) |
| **Pasilla** | Granos defectuosos separados en la trilla; tienen precio propio (COP/kg). [V: el PDF FNC publica su precio] | subproducto `pasilla` |
| **Merma** | Pérdida de peso de pergamino a excelso; el PDF FNC publica un porcentaje. [V] | parte del `FactorDeConversion` |
| **Puntaje de taza** | Calificación sensorial (escala SCA 0–100) de un café especial. [NV: escala exacta que use el cliente] | `PuntajeDeTaza` |
| **Café especial** | Tipo cuyo precio depende del puntaje de taza o de un programa (orgánico, origen…). | `TipoDeCafe` con `requierePuntaje = true` |
| **Trilla** | Proceso (y costo) de convertir pergamino en excelso. | `ConceptoDeCosto.trilla` |

### Mercado

| Término | Definición | Código |
|---|---|---|
| **Precio interno de referencia (FNC)** | Precio de compra por carga de CPS que publica a diario la Federación Nacional de Cafeteros. Es referencia, no precio obligatorio. [V] | `IndicadorDeMercado.precioInternoFnc` |
| **Contrato C (bolsa de Nueva York)** | Futuro de café arábica de ICE Futures U.S., en centavos de USD por libra. [V] Meses de vencimiento mar/may/jul/sep/dic. [NV] | `IndicadorDeMercado.contratoC` + `MesDeContrato` |
| **Diferencial (prima)** | Lo que se suma (o resta) al contrato C para fijar el precio de un café físico. La FNC publica un diferencial de referencia [V]; en una venta es el **diferencial pactado**. | `Diferencial` (VO, USc/lb) |
| **TRM** | Tasa Representativa del Mercado: pesos por dólar, calculada y certificada por la Superintendencia Financiera. [V] | `IndicadorDeMercado.trm` |
| **Cotización** | Valor de un indicador para una fecha, con su fuente. | `Cotizacion` |
| **Fecha valor / fecha de publicación** | Fecha a la que corresponde el dato vs. fecha en que estuvo disponible. Clave para que el backtesting no use datos del futuro. | `fechaValor`, `publicadoEn` |

### Calendario

| Término | Definición | Código |
|---|---|---|
| **Cosecha principal (Colombia)** | Periodo de mayor recolección. [NV: varía por región; aprox. oct–dic en buena parte del país] | `Temporada` |
| **Mitaca** | Cosecha secundaria colombiana. [NV: aprox. abr–jun, según región] | `Temporada` |
| **Cosecha de Brasil** | Recolección en Brasil, que mueve el contrato C. [NV: aprox. may–sep] | `Temporada` |
| **Calendario de cosechas** | Temporadas configurables por empresa para sombrear gráficas y como variable de señales. | `CalendarioDeCosechas` |

### Negocio de la comercializadora

| Término | Definición | Código |
|---|---|---|
| **Compra** | Adquisición de café a un productor: tipo, cantidad, unidad, precio pagado, fecha. | `Compra` |
| **Venta** | Entrega de café a un comprador bajo un contrato de venta. | `Venta` |
| **Contrato de venta** | Acuerdo con un comprador que define **cómo se calcula el precio de venta**: internacional (contrato C + diferencial pactado) o nacional (atado al precio FNC del día). **No confundir con "contrato C".** | `ContratoDeVenta` |
| **Fórmula de precio** | Regla de un contrato de venta para obtener el precio de venta desde el mercado. | `FormulaDePrecio` |
| **Fijación** | Momento en que se fija el precio de un contrato contra el mercado. [NV: confirmar si el cliente vende "a fijar"] | `Fijacion` |
| **Costos** | Transporte, trilla, comisiones y otros conceptos que se restan del precio de venta. | `EstructuraDeCostos` |
| **Margen mínimo** | Utilidad mínima que la empresa exige por unidad. | `MargenMinimo` |
| **Precio máximo pagable** | Precio de venta − costos − margen mínimo, en la unidad de compra. | `PrecioMaximoPagable` |
| **Señal / alerta guardar-vender** | Recomendación probabilística con evidencia; nunca una certeza. | `Alerta` |
| **Backtest** | Evaluación de una regla de señal contra datos históricos tal como se conocían en cada fecha. | `CorridaDeBacktest` |
| **Precio de competidor** | Precio de compra publicado por una cooperativa u otra comercializadora, con fuente y fecha. | `PrecioDeCompetidor` |

---

## (b) Bounded contexts y mapa de contexto

### Subdominios

| Subdominio | Tipo | Por qué |
|---|---|---|
| **Precio máximo pagable** | **Core** | Decisión diaria que da dinero: cuánto pagar sin perder margen. |
| **Señales y backtesting** | **Core** | Diferenciador: recomendaciones con probabilidad calibrada y verificable. |
| Datos de mercado | Supporting | Necesario; es ingesta y series de tiempo. |
| Catálogo de café | Supporting | Configuración con reglas de conversión. |
| Operaciones (compras, ventas, contratos) | Supporting | Registro e importación; reglas simples. |
| Noticias y contexto | Supporting | Ya existe base en el repo. |
| Competencia | Supporting | Datos parciales y frágiles. |
| Identidad y acceso | Generic | Cloudflare Access + roles; no se construye auth propio. |

### Contexts

1. **Mercado**: cotizaciones (FNC, contrato C, TRM, diferencial de referencia), series históricas, calendario de cosechas. Dueño de `fechaValor` / `publicadoEn`.
2. **Noticias**: noticias de café clasificadas (clima, cosechas, exportaciones), ubicadas por fecha de publicación.
3. **Catálogo**: tipos de café por empresa, unidades y factores de conversión.
4. **Operaciones**: compras, ventas, contratos de venta, importación desde Excel.
5. **Precios** (core): estructura de costos, margen mínimo, cálculo del precio máximo pagable.
6. **Señales** (core): reglas de señal, alertas, corridas de backtest.
7. **Competencia**: precios de compra de terceros, con cobertura parcial.
8. **Acceso**: usuarios, rol (Administrador / Usuario), empresa.

Son **módulos dentro del mismo monolito Next.js** (`src/core/<contexto>/`), no servicios separados.

### Mapa de contexto

```mermaid
flowchart LR
  FNC[(FNC: PDF diario / informes)] -->|ACL| Mercado
  ICE[(ICE o proveedor: contrato C)] -->|ACL| Mercado
  TRM[(TRM: datos.gov.co)] -->|ACL| Mercado
  RSS[(Noticias RSS)] -->|ACL| Noticias
  COOP[(Cooperativas / terceros)] -->|ACL| Competencia
  XLS[(Excel del cliente)] -->|ACL importador| Operaciones

  Catalogo -->|OHS: conversiones| Operaciones
  Catalogo -->|OHS: conversiones| Precios
  Mercado -->|OHS: cotizaciones point-in-time| Precios
  Mercado -->|OHS| Senales
  Noticias -->|evidencia de contexto| Senales
  Operaciones -->|contrato de venta| Precios
  Operaciones -->|inventario| Senales
  Precios -->|precio máximo por fecha| Senales
  Acceso -.->|Conformist: Actor con rol| Precios
  Acceso -.-> Operaciones
  Acceso -.-> Senales
```

| Relación | Patrón | Nota |
|---|---|---|
| Fuentes externas → Mercado / Noticias / Competencia | **Anti-Corruption Layer** | Cada fuente es un `SourceAdapter` que traduce a `Cotizacion` / `Noticia` / `PrecioDeCompetidor` con `Provenance`. Ningún formato externo entra al core. |
| Excel → Operaciones | **ACL (importador)** | Mapeo de columnas, validación fila a fila, reporte de errores antes de confirmar. |
| Mercado → Precios, Señales | **Open Host Service** | API interna: "valor de X para la fecha D, tal como se conocía en la fecha P". |
| Catálogo → Operaciones, Precios | **OHS + lenguaje publicado** | `convertir(cantidad, aUnidad)`. Nadie más hace conversiones. |
| Operaciones → Precios | **Customer/Supplier** | Precios consume el contrato de venta; Operaciones no conoce costos. |
| Acceso → todos | **Conformist** | Se acepta la identidad de Cloudflare Access; el rol vive en la app. |

---

## (c) Agregados, entidades, value objects y eventos

Reglas generales: agregados pequeños, referencia entre agregados por ID, dinero nunca en `number` binario, fechas de negocio en zona `America/Bogota`.

### Value objects transversales

| VO | Atributos | Invariantes |
|---|---|---|
| `Dinero` | `monto` (decimal exacto: entero en unidad mínima o librería decimal), `moneda` (`COP`, `USD`, `USc`) | No se suman monedas distintas; conversión solo con una `Trm` explícita. |
| `Cantidad` | `valor` decimal, `unidad`, `tipoDeCafeId` | `valor >= 0`; sin tipo de café no se convierte entre pergamino y excelso. |
| `PrecioUnitario` | `Dinero` por `UnidadId` | Ej.: COP/carga, USc/lb. |
| `Trm` | `valor` COP/USD, `fechaValor` | `> 0`. |
| `Diferencial` | `Dinero` en USc/lb, puede ser negativo | — |
| `FactorDeRendimiento` | número (ej. 94) | `> 70` (no se obtiene más excelso que pergamino). |
| `Probabilidad` | `0..1` | Siempre acompañada de horizonte y definición. |
| `Periodo` | `desde`, `hasta` | `desde <= hasta`. |
| `Provenance` (existente) | fuente, URL, `fetchedAt`, licencia, atribución | Obligatorio en todo dato externo. |

### Contexto Catálogo

**Agregado `CatalogoDeCafe`** (raíz; uno por empresa)

- Entidad `TipoDeCafe`: `id`, `nombre`, `unidadBase`, `requierePuntaje`, `activo`.
- VO `FactorDeConversion`: `de`, `a`, `factor` decimal, ámbito (un tipo, o entre tipos: pergamino → excelso usa el `FactorDeRendimiento`).
- VO `RangoDePuntaje` para especiales (ej. 84–86 puntos → prima). [NV: confirmar si la prima por puntaje entra al precio de venta]
- Invariantes: códigos únicos; todo tipo tiene conversión a su unidad base; se rechazan ciclos inconsistentes (A→B→A ≠ 1); un tipo con compras no se borra, se desactiva.
- Comportamiento: `convertir(cantidad, aUnidad)`, `agregarTipo`, `definirFactor`, `desactivarTipo`.
- Eventos: `TipoDeCafeCreado`, `FactorDeConversionCambiado`, `TipoDeCafeDesactivado`.

Ejemplo de conversión para validar con el cliente (carga de 125 kg y factor 94 [V]; lo demás es aritmética):

```
kg de excelso por carga   = 125 × 70 / factorDeRendimiento          → factor 94 ≈ 93,09 kg
precio excelso COP/kg     = (C + diferencial) [USc/lb] / 100 × 2,20462 × TRM
precio equivalente/carga  = precio excelso COP/kg × kg de excelso por carga  (± pasilla, merma)
```

La fórmula oficial de la FNC tiene más términos (pasilla, merma, ajustes). El sistema **no** replica el precio FNC: lo toma publicado. La conversión solo expresa el precio de venta en la unidad de compra.

### Contexto Mercado

**Agregado `SerieDeIndicador`** (un root por indicador: `precioInternoFnc`, `contratoC:<mes>`, `trm`, `diferencialReferenciaFnc`)

- VO `Cotizacion`: `fechaValor`, `valor`, `publicadoEn`, `provenance`, `version`.
- Invariantes: una cotización vigente por `fechaValor`; una corrección crea versión nueva y conserva la anterior (bitemporal), nunca sobrescribe.
- Comportamiento: `registrar(cotizacion)`, `valorConocidoEn(fechaValor, fechaConsulta)` (point-in-time).
- Eventos: `CotizacionRegistrada`, `CotizacionCorregida`, `FuenteSinDatos`.

**Agregado `CalendarioDeCosechas`** (por empresa): `Temporada { nombre, origen: CO | BR, mesInicio, mesFin, regiones? }`. Evento `CalendarioActualizado`.

### Contexto Noticias

**Agregado `Noticia`**: `id`, `titular`, `url`, `fuente`, `publicadaEn`, `temas` (clima, cosecha, exportaciones, política, otro), `origenes` (CO, BR, VN…), `provenance`. Invariante: sin `publicadaEn` confiable no se ubica en la gráfica (se lista aparte). Evento `NoticiaIncorporada`.

Regla: la gráfica ubica la noticia por **fecha de publicación**, no por la fecha del hecho que describe; así la noticia aparece donde el mercado pudo reaccionar a ella.

### Contexto Operaciones

**Agregado `ContratoDeVenta`**

- `id`, `comprador`, `tipoDeCafeId`, `cantidadPactada`, `vigencia`, `estado` (`borrador | vigente | cumplido | anulado`), `formula`, `version`.
- VO `FormulaDePrecio`, unión cerrada (ADR-003):
  - `Internacional { mesContratoC, diferencialPactado, trm: 'del dia' | { fijada } }`
  - `Nacional { base: precio interno FNC del día, ajuste: porcentaje | COP por carga }`
  - `Fija { precio }` [Pregunta: el cliente no la pidió; útil si hay ventas a precio cerrado]
- Comportamiento: `precioDeVenta(mercadoEn(fecha))` puro y determinista, con traza de cada término.
- Invariantes: la fórmula de un contrato vigente no se edita en sitio; se versiona y las ventas previas conservan la versión usada.
- Eventos: `ContratoDeVentaCreado`, `FormulaDeContratoCambiada`, `ContratoCumplido`.

**Agregado `Compra`**: `id`, `fecha`, `proveedor?`, `tipoDeCafeId`, `cantidad`, `precioPagado`, `puntajeDeTaza?`, `registradaPor`, `origen` (manual | lote de importación). Invariantes: tipo activo, unidad convertible, puntaje obligatorio si el tipo lo exige. Evento `CompraRegistrada`.

**Agregado `Venta`**: `id`, `contratoId`, `fecha`, `cantidad`, `precioAplicado` (calculado con la versión vigente de la fórmula y guardado con su traza), `registradaPor`. Invariante: no supera el saldo del contrato. Eventos `VentaRegistrada` y, si agota el saldo, `ContratoCumplido`.

**Agregado `LoteDeImportacion`**: archivo, mapeo de columnas, filas válidas y erróneas, estado (`cargado → validado → confirmado | descartado`). Invariantes: nada se registra antes de `confirmar()`; confirmar es idempotente. Eventos `ImportacionValidada`, `ImportacionConfirmada` (emite `CompraRegistrada` / `VentaRegistrada` por fila).

### Contexto Precios (core)

**Agregado `PoliticaDePrecios`** (una por empresa, versionada; solo Administrador)

- `EstructuraDeCostos`: `CostoUnitario { concepto: transporte | trilla | comision | otro(nombre), monto: PrecioUnitario | porcentaje, aplicaA?: tipo de café o contrato }`.
- `MargenMinimo`: `PrecioUnitario` o porcentaje.
- Invariantes: costos y margen `>= 0`; toda unidad convertible a la unidad de compra vía Catálogo; cada cambio crea versión con `vigenteDesde` para reproducir cálculos pasados.
- Evento: `PoliticaDePreciosActualizada`.

**Servicio de dominio `CalculadoraDePrecioMaximo`** (puro; combina tres agregados, por eso no es un agregado):

```
precioMaximoPagable(contrato, politica, mercadoEn(fecha), catalogo, unidadDeCompra)
  = convertir(precioDeVenta(contrato, mercado), unidadDeCompra)
    − Σ costos convertidos a unidadDeCompra
    − margenMinimo
→ ResultadoPrecioMaximo { valor, unidad, fecha, desglose[], cotizacionesUsadas[], versionPolitica, versionFormula }
```

- Invariante: si el resultado es ≤ 0 se informa "no rentable", nunca un precio negativo pagable.
- El `desglose[]` es el dato sensible: existe en el servidor y se proyecta por rol (ver (d)).
- Evento: `PrecioMaximoCalculado` (instantánea diaria por contrato vigente; alimenta el historial y las señales).

### Contexto Señales (core)

**Agregado `ReglaDeSenal`** (versionada): `id`, `version`, `descripcion` legible, `parametros`, `horizonteDias`, `variables` (precio FNC, contrato C, TRM, temporada, inventario, noticias etiquetadas, posiciones CFTC), `estado` (`borrador | validada | activa | retirada`).

- Invariante: **solo una regla con un backtest aprobado pasa a `activa`** (requisito 6).
- Eventos: `ReglaDeSenalActivada`, `ReglaDeSenalRetirada`.

**Agregado `CorridaDeBacktest`**: `id`, `regla@version`, `periodo`, `horizonteDias`, `metodologia` (walk-forward), `metricas`, `estado` (`ejecutando | completa | fallida`), `aprobadaPor?`.

- VO `MetricasDeBacktest`: número de señales, tasa de acierto, **Brier score**, tabla de calibración (probabilidad predicha por tramo vs. frecuencia observada), resultado económico frente a una línea base ("vender siempre de inmediato"), peor racha.
- Invariantes: solo lee `valorConocidoEn(fecha, fecha)` (sin datos del futuro); el periodo de evaluación no se solapa con el de ajuste de parámetros.
- Eventos: `BacktestCompletado`, `BacktestAprobado`.

**Agregado `Alerta`** (lo que ve el tablero)

- `id`, `fecha`, `recomendacion: guardar | vender`, `tipoDeCafeId`, `probabilidad`, `horizonteDias`, `definicion` (qué significa exactamente la probabilidad; ej.: "probabilidad de que el precio interno FNC dentro de 15 días supere el de hoy en más que el costo de guardar"), `evidencia[]`, `regla@version`, `backtestId`, `desempenoHistorico`, `estado` (`nueva | vista | descartada | vencida`), `venceEn`.
- VO `Evidencia`: `{ tipo: cotizacion | estacionalidad | noticia | inventario | posicionesCftc, descripcion, valor?, fecha, ref, provenance }`.
- VO `DesempenoHistorico`: resumen del backtest que se muestra junto a la alerta ("entre 2019 y 2025, las señales de 60–70 % acertaron el 64 % de las veces").
- Invariantes: no hay alerta sin evidencia ni sin backtest aprobado; vence a los `horizonteDias`; al vencer se registra el resultado real para seguir la calibración en vivo.
- Eventos: `AlertaEmitida`, `AlertaVista`, `AlertaVencida` (con `resultadoObservado`).

### Contexto Competencia

**Agregado `PrecioDeCompetidor`**: `competidor`, `tipoDeCafeId` (o `sin mapear`), `precio`, `fechaValor`, `provenance`, `confianza` (oficial | publicado | reportado manualmente). Invariante: sin fuente y fecha no se guarda. Evento `PrecioDeCompetidorRegistrado`. La comparación siempre muestra la cobertura ("3 de 8 competidores con dato esta semana").

### Contexto Acceso

**Agregado `Usuario`**: `id`, `email` (de Cloudflare Access), `empresaId`, `rol`, `activo`. Invariante: al menos un Administrador activo por empresa. Eventos `UsuarioInvitado`, `RolCambiado`, `UsuarioDesactivado`.

### Flujo de eventos

```
CotizacionRegistrada ──► recalcular PrecioMaximoCalculado (contratos vigentes)
                     └─► evaluar reglas activas ──► AlertaEmitida
NoticiaIncorporada ────► evidencia disponible para la próxima evaluación
PoliticaDePreciosActualizada / FormulaDeContratoCambiada ──► recalcular precio máximo del día
AlertaVencida ─────────► actualizar la calibración en vivo de la regla
```

Para el tamaño de este sistema, los eventos se despachan **en proceso** (tras guardar, en la misma petición o en el job programado). No hace falta un broker.

---

## (d) Modelo de permisos por rol

### Matriz

| Recurso / acción | Administrador | Usuario |
|---|---|---|
| Tablero, gráficas, cotizaciones, noticias, estacionalidad | Ver | Ver |
| Alertas (recomendación, probabilidad, evidencia de mercado, desempeño histórico) | Ver | Ver |
| Evidencia de alerta que incluya costos o margen | Ver | **No** |
| Registrar compras y ventas, importar Excel | Sí | Sí |
| Editar o anular compras/ventas de otros | Sí | [Pregunta] (propuesta: solo las propias) |
| Catálogo de café | Editar | Ver (para registrar) |
| Contratos de venta: crear, editar fórmula | Sí | **No** (propuesta) |
| Costos, margen mínimo, política de precios | Ver y editar | **Nunca** |
| Precio máximo pagable (valor final) | Ver | [Pregunta] (ver punto 5 abajo) |
| Desglose del precio máximo | Ver | **Nunca** |
| Reglas de señal y backtests | Ver, ejecutar, aprobar | Ver resumen de desempeño |
| Usuarios y roles | Gestionar | No |
| Competencia | Ver | Ver |

### Datos que nunca deben llegar al navegador de un Usuario

Ni en HTML, ni en JSON de API, ni en props de Server Components, ni en el estado de Zustand, ni en el contexto del asistente de IA:

1. `EstructuraDeCostos` (conceptos y valores) y `MargenMinimo`.
2. `desglose[]` de `ResultadoPrecioMaximo` y cualquier valor intermedio que permita despejarlo.
3. Versiones e historial de `PoliticaDePrecios`.
4. Evidencia de alertas de tipo costo o margen.
5. [Pregunta] Fórmula y diferencial pactado de los contratos de venta: si el Usuario ve el precio máximo **y** el precio de venta, deduce costos + margen sumados. Hay que decidir qué combinación es aceptable. Ojo: si el Usuario registra ventas, ya conoce el precio de venta de esas ventas.
6. El prompt de sistema y las herramientas del asistente de IA (`src/infrastructure/ai/page-context.ts`, `tools.ts`) no deben recibir datos de Administrador en una sesión de Usuario.

### Cómo se garantiza (detalle en ADR-002)

- La autorización se aplica **en el servidor, en cada caso de uso**, no ocultando componentes.
- Cada caso de uso recibe `Actor { usuarioId, empresaId, rol }`, resuelto del JWT de Cloudflare Access más la tabla de usuarios.
- Proyecciones por rol: `PrecioMaximoVistaUsuario { valor, unidad, fecha }` vs. `PrecioMaximoVistaAdmin { …, desglose }`. Un test de contrato serializa cada respuesta de Usuario y falla si aparece un campo de la lista anterior.
- Toda consulta filtra por `empresaId`, aunque hoy haya una sola empresa (el requisito 8 dice "configurable por empresa").
- Auditoría de cambios en costos, márgenes, fórmulas y roles.

---

## (e) Fuentes de datos externas candidatas

| Dato | Fuente candidata | Qué se verificó | Riesgo de disponibilidad | Riesgo de licencia | Recomendación |
|---|---|---|---|---|---|
| **Precio interno FNC** | PDF diario `federaciondecafeteros.org/app/uploads/<año>/<mes>/precio_cafe.pdf` | [V] Trae precio interno de referencia por carga de 125 kg CPS (factor 94), cierre del contrato C (USc/lb), TRM usada, diferencial/prima, pasilla, merma, precios Almacafé y descuentos por defectos. La copia consultada tenía fecha 27-nov-2026 bajo una ruta de marzo: **la URL se sobrescribe y no conserva histórico**. Otra URL similar de abril respondió 404. | **Alta**: PDF, URL cambiante, sin API. Si no se guarda a diario, el dato se pierde. | [V] El PDF no trae licencia ni términos. [NV] Términos del sitio. | Captura diaria con almacén propio (ADR-004); parser tolerante con alerta "fuente sin datos". Consultar a la FNC si el uso comercial requiere permiso. |
| Histórico FNC | Informes mensuales PDF de la FNC; SICA | [V] existen informes mensuales PDF con precio interno y contrato C. [NV] no se encontró descarga Excel oficial de la serie diaria; SICA no verificado. | Media | [NV] | Carga inicial: pedir la serie al cliente o a la FNC; PDFs mensuales como respaldo. |
| **Contrato C** | ICE Futures U.S. vía ICE Data o proveedor licenciado | [V] ICE es el mercado del Coffee C. [V] Mostrar precios ICE con demora en entornos públicos requiere aprobación de ICE Data; "demorado" significa ≥ 10 min. [V] Un resumen de tarifas de 2020 menciona ~USD 3.000 por exhibición pública; no es específico de café ni actual. | Baja si se paga | **Alta**: dato de bolsa licenciado. Los portales financieros gratuitos suelen prohibir el scraping. | ADR candidato de licencia (abajo). Opciones: proveedor licenciado; reusar el cierre del contrato C que publica el PDF FNC (gratis, 1 dato/día; [NV] si la FNC permite el reuso); carga manual diaria. Como la app es privada, consultar tarifa de uso interno. |
| Posiciones de especuladores (opcional para señales) | CFTC Commitments of Traders, Coffee C (ICE Futures U.S.) | [V] semanal, público, con histórico desde 1986. No trae precios. | Baja | Baja (gobierno de EE. UU.) [NV] | Variable gratuita para señales. |
| **TRM** | datos.gov.co, dataset `32sa-8pi3` (Socrata); Superfinanciera; respaldo Banrep | [V] el dataset existe y la TRM la certifica la Superfinanciera. El repo ya tiene adaptador. | Baja | Baja (datos abiertos) [NV: licencia exacta] | Reutilizar el adaptador existente. |
| **Noticias** | RSS de medios (La República, Portafolio, El Colombiano, Valora Analitik), Google News RSS (ya en el repo), noticias FNC | [V] esos medios cubren regularmente el precio del café. [NV] disponibilidad de RSS por sección. | Media | Media: guardar titular, enlace y fecha; no copiar el cuerpo. | Reutilizar adaptadores RSS; clasificar por tema con reglas o IA, con revisión. |
| Producción y exportaciones | Informes FNC; USDA FAS "Coffee: World Markets and Trade"; Conab (Brasil); OIC/ICO | [NV] no verificados en esta sesión. | Media | USDA, Conab: públicos [NV]; OIC: parte de pago [NV] | Fase 2, como evidencia de oferta y estacionalidad. |
| Clima | IDEAM, INMET (Brasil), NOAA (ENSO) | [NV] | Media | Baja [NV] | Fase 2; al inicio, solo noticias de clima. |
| **Competencia** | Sitios de comités departamentales de la FNC (precio del día), sitios y redes de cooperativas y comercializadoras | [V] los comités departamentales publican el precio del día. [NV] que las cooperativas publiquen precios con regularidad y en formato legible por máquina. | **Alta**: formatos dispares, cambios sin aviso, muchas solo en redes. | Media/alta: términos de uso; el scraping de redes suele estar prohibido. | Empezar con **registro manual con fuente** (URL o foto) y 1–2 fuentes automatizables; mostrar siempre la cobertura. |
| Compras y ventas | Excel del cliente | — | — | Datos propios | Importador con plantilla y validación (`LoteDeImportacion`). |

Fuentes consultadas:

- [PDF diario de precios FNC (URL consultada, fecha interna 27-nov-2026)](https://federaciondecafeteros.org/app/uploads/2026/03/precio_cafe.pdf)
- [Reporte mensual FEPCafé (FNC)](https://federaciondecafeteros.org/app/uploads/2025/02/Reporte-Mensual_Enero_FEPCafé-1.pdf)
- [Informe mensual FNC, octubre 2025](https://federaciondecafeteros.org/app/uploads/2025/11/10.-Informe-mensual-Octubre-2025-p-1.pdf)
- [Comité de Cafeteros de Caldas](https://caldas.federaciondecafeteros.org/?p=1)
- [ICE Coffee Brochure](https://www.ice.com/publicdocs/ICE_Coffee_Brochure.pdf)
- [ICE: distribución de datos de cotización (archivo)](https://webarchive.library.unt.edu/web/20170118191642/https://www.theice.com/market-data/quote-data-distribution)
- [ICE Public Display Agreement](https://www.ice.com/publicdocs/Public_Display_Agreement_1701.pdf)
- [ICE Fee Overview 2020](https://Www.theice.com/publicdocs/Fee_Overview_2020.pdf)
- [CFTC: histórico de interés abierto, café](https://www.cftc.gov/sites/default/files/OCE/WEB/Report%20Data/futures_Coffee.html)
- [Socrata: dataset TRM 32sa-8pi3](https://dev.socrata.com/foundry/www.datos.gov.co/32sa-8pi3)
- [Superfinanciera: TRM](https://www.superfinanciera.gov.co/publicaciones/60819/trm/)
- [Banrep: glosario TRM](https://www.banrep.gov.co/es/glosario/tasa-cambio-trm)
- [La República: precio del café en diciembre](https://www.larepublica.co/economia/como-se-ha-comportado-el-precio-del-cafe-en-diciembre-4297418)

---

## (f) ADRs propuestos

Todos en estado **Proposed**. Decisores: dueño del producto (cliente) y líder técnico. Fecha: 2026-11-30.

### ADR-001: Persistencia en servidor para los datos de negocio

**Contexto.** Hoy la app no tiene base de datos: todo vive en el navegador (`docs/deploy.md`). Compras, ventas, costos, márgenes, usuarios y el histórico FNC (que se sobrescribe a diario) necesitan persistir, compartirse entre usuarios y protegerse por rol.

**Decisión propuesta.** PostgreSQL gestionado con migraciones versionadas, accedido solo desde el servidor detrás de puertos (`Repositorio` en `src/core`, implementación en `src/infrastructure`). El navegador guarda solo preferencias de vista.

| Opción | Complejidad | Costo | Pros | Contras |
|---|---|---|---|---|
| A. PostgreSQL gestionado (Neon, Supabase, RDS) | Media | Bajo–medio | Transacciones, `numeric` exacto, consultas de series suficientes, estándar, sirve en Vercel y en contenedor | Un servicio más que operar y respaldar |
| B. SQLite / libSQL (Turso) | Baja | Bajo | Simple y barato | Menos herramientas para concurrencia y reportes |
| C. Seguir en el navegador y exportar | Muy baja | Nulo | Sin infraestructura | **Incumple** 4, 5 y 9: no hay datos compartidos ni secretos por rol |

**Trade-off.** A añade operación, pero es la única que cumple roles y datos compartidos sin rodeos; B es viable si el volumen es pequeño y se prioriza costo.
**Consecuencias.** Aparece riesgo de datos irreversibles (migraciones) y hay que definir respaldos. La cadena de conexión es un secreto de servidor en ambos despliegues.

### ADR-002: Autorización por rol en los casos de uso, con proyecciones por rol

**Contexto.** El requisito 9 exige que el Usuario no vea costos ni márgenes. Ocultar en la UI no basta: Next.js serializa props de Server Components y respuestas de API al navegador.

**Decisión propuesta.** Autenticación con Cloudflare Access (ya existe, valida el JWT con `jose`); rol y empresa en una tabla `usuarios` de la app. Cada caso de uso recibe un `Actor` y devuelve un tipo de vista por rol. Tests de contrato que fallan si una respuesta de Usuario contiene campos prohibidos.

| Opción | Pros | Contras |
|---|---|---|
| A. Rol en la app + proyecciones por caso de uso | Control fino, comprobable con tests, independiente del proveedor de identidad | Mantener la tabla de usuarios |
| B. Rol desde grupos de Cloudflare Access (claim del JWT) | Sin tabla de roles | Cambiar un rol exige tocar Cloudflare; acopla dominio a infraestructura |
| C. Ocultar en la UI | Barato | **Inseguro**: los datos llegan al navegador |
| D. Row-Level Security en Postgres | Defensa en profundidad | No oculta columnas ni desgloses; más complejo |

**Trade-off.** A es más código, pero la fuga de margen a compradores de campo es el riesgo principal del producto. D puede sumarse después como segunda capa.
**Consecuencias.** Los endpoints existentes y el asistente de IA deben recibir el `Actor`. Las pantallas de Administrador necesitan rutas o vistas propias.

### ADR-003: Fórmula de precio como unión tipada parametrizada, no como lenguaje de expresiones

**Contexto.** El requisito 5 pide fórmula configurable por contrato: internacional (bolsa + diferencial) y nacional (atada al precio FNC del día).

**Decisión propuesta.** `FormulaDePrecio` como unión cerrada de variantes con parámetros (`Internacional`, `Nacional`, opcional `Fija`), evaluada por código puro en `src/core` con traza de cada término. Una variante nueva es un cambio de código revisado.

| Opción | Flexibilidad | Riesgo | Pros | Contras |
|---|---|---|---|---|
| A. Unión tipada parametrizada | Media | Bajo | Validación total, testeable, desglose claro, el Administrador llena un formulario | Una fórmula rara requiere desarrollo |
| B. Expresiones libres (`(C + dif) * 2.20462 * TRM - …`) | Alta | Alto | El Administrador inventa fórmulas | Errores silenciosos, unidades mezcladas, riesgo de inyección si se evalúa mal, difícil de explicar |
| C. Hoja de cálculo vinculada | Alta | Medio | Familiar | Fuera del sistema, sin versión ni auditoría |

**Trade-off.** Se cambia flexibilidad por corrección: con dinero, un error silencioso cuesta más que esperar una variante nueva.
**Consecuencias.** Hay que levantar con el cliente todas las formas de contrato que usa (¿a fijar?, ¿TRM fijada?, ¿primas por puntaje?). Las fórmulas se versionan y cada venta guarda la versión usada.

### ADR-004: Ingesta programada con almacén propio point-in-time

**Contexto.** El PDF diario de la FNC se sobrescribe en la misma URL [V], así que el histórico solo existe si lo guardamos. El backtesting exige saber qué se conocía en cada fecha.

**Decisión propuesta.** Un job programado (cron de Vercel o del contenedor) ejecuta cada `SourceAdapter` y guarda la cotización con `fechaValor`, `publicadoEn`, `fetchedAt` y el archivo crudo (PDF/JSON) para poder volver a parsear. Las correcciones crean versión. La app lee solo del almacén propio, nunca de la fuente en vivo.

| Opción | Pros | Contras |
|---|---|---|
| A. Job + almacén bitemporal + archivo crudo | Histórico propio, backtesting honesto, la app sigue en pie si la fuente cae | Más almacenamiento y un job que vigilar |
| B. Consultar la fuente en cada visita (como hoy con noticias) | Simple | Pierde el histórico FNC, depende de terceros, sin point-in-time |
| C. Carga manual diaria | Sin scraping | Error humano, días faltantes |

**Trade-off.** A cuesta operación, pero es la base de los requisitos 2 y 6. C queda como respaldo cuando una fuente falla (el Administrador carga el dato del día con su fuente).
**Consecuencias.** El tablero de salud de fuentes (`source-health.ts`) pasa a vigilar el job. El histórico anterior al arranque se carga una vez (Excel del cliente o informes FNC).

### ADR-005: Señales con modelo estadístico explicable validado por backtesting walk-forward; IA generativa solo para redactar

**Contexto.** El requisito 6 pide alertas guardar/vender con probabilidad, datos de respaldo y validación con backtesting. Un LLM no produce probabilidades calibradas ni reproducibles.

**Decisión propuesta.** Reglas o modelos deterministas y explicables (por ejemplo regresión logística o umbrales sobre estacionalidad, tendencia del contrato C, TRM, brecha entre precio FNC y paridad de exportación, posiciones CFTC), entrenados y evaluados con walk-forward sobre datos point-in-time. Métricas obligatorias: Brier score, calibración por tramos y resultado económico frente a una línea base simple. Una regla solo se activa con backtest aprobado por un Administrador. La IA generativa ya integrada puede redactar la explicación a partir de la evidencia, sin cambiar números.

| Opción | Calibración | Explicabilidad | Costo |
|---|---|---|---|
| A. Estadístico explicable + walk-forward | Medible | Alta | Medio |
| B. ML complejo (gradient boosting, redes) | Medible | Baja | Alto; sobreajuste con pocos años de datos |
| C. LLM que opina con noticias | No medible | Aparente | Bajo de arrancar; no cumple "validadas con backtesting" |
| D. Solo indicadores, sin probabilidad | — | Alta | Bajo; no cumple "con la probabilidad" |

**Trade-off.** A parece menos sofisticada, pero cada número se puede defender ante el cliente. B se puede evaluar después con el mismo arnés de backtesting.
**Consecuencias.** El histórico disponible limita la confianza: con pocos años y pocas cosechas los intervalos serán anchos, y así debe mostrarse. Antes de construir hay que definir con el cliente el **horizonte** (¿7, 15, 30 días?) y el **costo de guardar** (almacenamiento, financiación); sin ellos "guardar" no tiene definición medible.

### ADR candidato (no desarrollado): licencia del contrato C

Elegir entre proveedor licenciado, reuso del cierre publicado por la FNC o carga manual. Requiere cotización de ICE Data o de un proveedor y consulta a la FNC; es una decisión comercial más que técnica.

---

## Preguntas abiertas para el cliente

1. ¿El Usuario puede ver el **precio máximo pagable** (valor final)? ¿Y el precio de venta de los contratos? Juntos revelan costos + margen.
2. ¿Qué formas de contrato de venta existen hoy (a fijar, TRM fijada, primas por puntaje, precio cerrado)?
3. ¿Qué horizonte y qué costo de guardar definen "guardar" frente a "vender"?
4. ¿Cuántos años de histórico propio (compras, ventas, precios) tiene la empresa y en qué formato?
5. ¿En qué regiones compran (para el calendario de cosechas y la mitaca)?
6. ¿Hay presupuesto para datos licenciados del contrato C?
7. ¿Qué competidores importan y dónde publican sus precios?
