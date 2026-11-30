# Requerimientos reescritos: plataforma de inteligencia para una comercializadora de café

Estado: BORRADOR para validación con el cliente. Versión 0.1.
Método: elicitación estructurada (ambigüedades, MoSCoW, criterios verificables) y esquema PRD (alcance, no-objetivos, riesgos).

## 0. Convenciones

- "Debe" = obligatorio según el requerimiento original del cliente.
- **SUPUESTO** = interpretación del analista, no confirmada por el cliente.
- **A VALIDAR** = dato o factor del sector citado de memoria o práctica general. No es fuente oficial verificada para este documento. No debe codificarse sin confirmación.
- **PROPUESTO** = sugerencia del analista, no pedida por el cliente.
- No se inventan cifras de mercado. Las fórmulas usan símbolos.
- Actores: **Administrador** (ADM), **Usuario** (USR) y **Sistema** (SIS). Los dos roles vienen del requerimiento 9.

### 0.1 Glosario mínimo

| Término | Definición usada aquí |
|---|---|
| Precio interno (Federación) | Precio de compra de referencia que publica la Federación Nacional de Cafeteros, en COP por carga de 125 kg de café pergamino seco con un factor de rendimiento de referencia (A VALIDAR: la referencia habitual es factor 94). |
| Bolsa NY / contrato C | Contrato de futuros "C" del café arábica en ICE Futures US, cotizado en centavos de dólar por libra (USc/lb). |
| TRM | Tasa Representativa del Mercado COP/USD, certificada por la Superintendencia Financiera de Colombia. |
| Diferencial | Prima o descuento pactado sobre la bolsa, en USc/lb (A VALIDAR la unidad en los contratos del cliente). |
| Factor de rendimiento (`f`) | kg de pergamino seco necesarios para obtener 70 kg de excelso (A VALIDAR la definición exacta con el cliente). |
| Mitaca | Cosecha secundaria colombiana. |

---

## RF-01. Monitoreo de mercado

**Requerimiento reescrito.** El sistema debe mostrar en el tablero, con fecha y hora de la última actualización, tres indicadores: (a) precio interno de la Federación, (b) precio de bolsa de Nueva York (contrato C) y (c) TRM.

**Actor.** USR y ADM consultan. SIS actualiza.

**Reglas de negocio.**
- Cada indicador muestra su valor, unidad, fecha del dato y fuente.
- Si un dato no se pudo actualizar, el sistema debe mostrar el último valor conocido con una marca visible de "desactualizado" y su fecha. No debe mostrarlo como si fuera actual.
- El contrato C tiene varios meses de entrega. **SUPUESTO:** se muestra el primer mes de entrega activo (front month) y el ADM puede elegir otro. La regla de cambio de mes (roll) debe ser explícita.
- Unidades y moneda fijas y visibles: COP por carga de 125 kg pergamino (Federación, A VALIDAR), USc/lb (bolsa), COP/USD (TRM).

**Criterios de aceptación.**
- Dado que existen datos del día para los tres indicadores, cuando un usuario abre el tablero, entonces ve los tres valores con unidad, fecha y fuente.
- Dado que la fuente de un indicador falló en la última actualización, cuando el usuario abre el tablero, entonces ve el último valor, su fecha real y la marca "desactualizado", y los demás indicadores se muestran con normalidad.
- Dado que un indicador no tiene ningún dato, cuando se abre el tablero, entonces muestra "sin dato" y no un cero.
- Dado que el día es no hábil (festivo o fin de semana), cuando se abre el tablero, entonces se muestra el último dato hábil con su fecha.

**Datos y fuentes necesarios.** Federación Nacional de Cafeteros (precio interno diario). Cotización del contrato C (ICE Futures US o un proveedor de datos). TRM (Superfinanciera / datos.gov.co).

**Ambigüedades y supuestos.**
- Los datos de ICE son de uso licenciado. El tiempo real y el diferido tienen costo y condiciones. **SUPUESTO:** basta un dato diferido o de cierre diario. A VALIDAR.
- Confirmar que la Federación permite el uso automatizado de su precio (términos de uso, página pública o servicio).
- **SUPUESTO:** frecuencia de actualización diaria. Confirmar si necesitan intradía para la bolsa.

---

## RF-02. Historial de precios, gráficas y estacionalidad

**Requerimiento reescrito.** El sistema debe almacenar el historial de los tres indicadores y mostrarlo en gráficas con rango de fechas seleccionable. Debe mostrar la estacionalidad marcando en la línea de tiempo los periodos de la cosecha colombiana, la mitaca y la cosecha de Brasil.

**Actor.** USR y ADM consultan. ADM configura los calendarios de cosecha.

**Reglas de negocio.**
- Los periodos de cosecha deben ser datos configurables, no valores fijos en el código. Colombia tiene calendarios distintos por región cafetera.
- La estacionalidad debe poder verse de dos formas: periodos sombreados sobre la serie, y comparación del mismo periodo entre años.
- **PROPUESTO:** vista de promedio por mes o semana del año, para ver el patrón estacional.
- Calendarios de partida, todos A VALIDAR: cosecha principal colombiana en el último trimestre del año en buena parte del país, mitaca en el primer semestre, cosecha de Brasil desde aproximadamente mediados de año.

**Criterios de aceptación.**
- Dado que hay historial de un indicador, cuando el usuario elige un rango de fechas, entonces la gráfica muestra solo ese rango, con la unidad en el eje.
- Dado que el ADM definió los periodos de cosecha, cuando el usuario ve la gráfica, entonces los periodos aparecen sombreados y etiquetados por nombre, y cambian si el ADM los edita.
- Dado un indicador sin datos en un tramo, cuando se grafica, entonces el tramo aparece como hueco y no como una línea interpolada sin aviso.
- Dado que hay varios años de datos, cuando el usuario activa la comparación por año, entonces ve el mismo periodo calendario de cada año en la misma gráfica.

**Datos y fuentes necesarios.** Series históricas diarias de los tres indicadores. Calendarios de cosecha por país y región.

**Ambigüedades y supuestos.**
- Profundidad histórica no definida. **SUPUESTO:** el mayor tramo disponible, con un mínimo para el backtesting (RF-06).
- No está claro si el historial se carga una vez o se obtiene de una fuente continua. Cambia el costo.
- Cómo se corrige un dato histórico equivocado de la fuente.

---

## RF-03. Noticias de café en la línea de tiempo

**Requerimiento reescrito.** El sistema debe mostrar noticias de café (clima, cosechas, exportaciones) ubicadas en su fecha de publicación, como marcadores sobre la gráfica de precios, de modo que se vean junto al movimiento del precio.

**Actor.** USR y ADM consultan. SIS recolecta y clasifica.

**Reglas de negocio.**
- Cada noticia guarda título, fuente, enlace original, fecha de publicación y categoría (clima, cosechas, exportaciones, otra).
- El sistema debe enlazar a la fuente original y no reproducir el artículo completo.
- Si la noticia se clasifica con IA, la clasificación debe poder corregirse y marcarse como automática.
- Los marcadores deben poder filtrarse por categoría.
- La fecha usada es la de publicación, no la del hecho. Debe mostrarse así.

**Criterios de aceptación.**
- Dado que existe una noticia publicada en una fecha dentro del rango visible, cuando el usuario ve la gráfica, entonces aparece un marcador en esa fecha.
- Dado que el usuario selecciona un marcador, cuando se abre, entonces ve título, fuente, fecha y un enlace a la fuente original.
- Dado que el usuario filtra por "clima", cuando se aplica, entonces solo se ven los marcadores de esa categoría.
- Dado que varias noticias caen en el mismo día, cuando se ven en la gráfica, entonces se agrupan en un marcador que las lista todas.

**Datos y fuentes necesarios.** Fuentes de noticias: medios, boletines de gremios, entidades oficiales. La lista debe definirse.

**Ambigüedades y supuestos.**
- Qué fuentes, en qué idioma (español, inglés o ambos) y quién las edita. **SUPUESTO:** el ADM administra la lista de fuentes.
- Derechos de uso: mostrar título y enlace es la opción más segura. A VALIDAR con asesoría jurídica.
- Quién cura el ruido: relevancia y duplicados.

---

## RF-04. Registro e importación de compras y ventas propias

**Requerimiento reescrito.** El sistema debe permitir registrar manualmente las compras y ventas de la empresa y debe permitir importarlas desde un archivo Excel. Cada operación debe quedar guardada con sus datos y asociada a un tipo de café.

**Actor.** USR y ADM registran e importan.

**Reglas de negocio.**
- Campos mínimos (**SUPUESTO**): fecha, tipo (compra o venta), tipo de café (del catálogo, RF-08), cantidad con su unidad, precio con su unidad y moneda, contraparte y estado.
- Para ventas, además: tipo de venta (internacional o nacional) y, en internacionales, la bolsa y el diferencial pactados y la TRM aplicada.
- La importación debe validar cada fila y reportar los errores con número de fila y motivo. **SUPUESTO:** se importan las filas válidas y se informa de las demás. A VALIDAR si el cliente prefiere rechazar el archivo completo.
- La importación debe evitar duplicados. Criterio de duplicado A VALIDAR.
- Toda cantidad se guarda en su unidad original y también normalizada con el factor del catálogo.
- **PROPUESTO:** registro de quién creó o modificó cada operación y cuándo (auditoría).

**Criterios de aceptación.**
- Dado un formulario con todos los campos obligatorios, cuando el usuario guarda, entonces la operación aparece en el listado con sus datos.
- Dado un Excel con N filas válidas, cuando se importa, entonces se crean N operaciones y se informa el total.
- Dado un Excel con filas inválidas, cuando se importa, entonces el sistema informa fila y motivo de cada error y no guarda datos corruptos.
- Dado un Excel con una fila que ya existe, cuando se importa, entonces la fila no se duplica y se informa.
- Dado un tipo de café que no existe en el catálogo, cuando se importa, entonces la fila se marca como error.

**Datos y fuentes necesarios.** Plantilla de Excel (la entrega el cliente o se propone). Catálogo de tipos de café.

**Ambigüedades y supuestos.**
- Formato real de los Excel actuales del cliente. Es la mayor incógnita de esta funcionalidad.
- Si se pueden editar o anular operaciones ya registradas, y quién puede.
- Si se registra bodega o lote.
- Si se debe conciliar con otro sistema (ERP, contabilidad). **SUPUESTO:** no, queda fuera.
- Si USR ve las operaciones de otros usuarios o solo las propias.

---

## RF-05. Precio máximo pagable al productor

**Requerimiento reescrito.** El sistema debe calcular el precio máximo que la empresa puede pagar al productor:

`PMP = Precio de venta − Costos − Margen mínimo`

El precio de venta debe calcularse según el tipo de contrato mediante una fórmula configurable por el ADM. Los costos incluyen transporte, trilla y comisiones. En venta internacional el precio de venta es la bolsa más el diferencial pactado. En venta nacional está atado al precio de la Federación del día.

**Actor.** ADM configura fórmulas, costos y márgenes. USR consulta el resultado (RF-09: no ve costos ni márgenes). SIS calcula.

**Reglas de negocio.**
- Todos los términos deben expresarse en una misma base antes de restar. **SUPUESTO:** base de cálculo COP por kg de pergamino seco, presentada también en COP por carga de 125 kg (A VALIDAR cuál usa el cliente para pagar al productor).
- **Venta internacional (fórmula de referencia, con símbolos):**
  `PV_excelso [COP/kg] = (B + D) [USc/lb] / 100 × 2,20462 [lb/kg] × TRM [COP/USD]`
  donde B = bolsa y D = diferencial. Verificación dimensional: USc/lb ÷ 100 = USD/lb; × lb/kg = USD/kg; × COP/USD = COP/kg. Consistente. (1 kg = 2,20462 lb es conversión física, no del sector.)
- **Paso de excelso a pergamino:** con factor de rendimiento `f` (kg de pergamino por 70 kg de excelso, A VALIDAR), cada kg de pergamino rinde `70/f` kg de excelso. Por tanto:
  `PV_pergamino [COP/kg perg.] = PV_excelso × 70 / f`
  Falta confirmar el tratamiento de la pasilla y otros subproductos (¿se valoran y a qué precio?). **No debe asumirse** que se desprecian.
- **Venta nacional:** `PV = Precio_Federación_del_día (+/− ajuste pactado)`. El ajuste y su unidad son A VALIDAR. Si se vende en pergamino o en excelso cambia la conversión.
- **Costos:** transporte, trilla y comisiones. Deben admitir valor fijo por kg, valor por saco o porcentaje. Debe fijarse la base del porcentaje (precio de venta, precio de compra u otra). A VALIDAR.
- **Margen mínimo:** valor por kg o porcentaje. Debe fijarse su base. A VALIDAR.
- **Fórmula configurable por contrato:** el ADM debe poder crear, editar y versionar fórmulas y asignarlas a un contrato o tipo de contrato. Cada cálculo debe guardar la versión de la fórmula y las entradas usadas, para poder reproducirlo.
- **PROPUESTO:** el editor de fórmulas se limita a variables y operadores permitidos (no código libre), valida unidades y muestra un ejemplo de cálculo antes de guardar.
- Si falta una entrada (bolsa, TRM, diferencial), no se debe calcular con un valor por defecto: el sistema debe informar qué falta.
- Un PMP negativo debe mostrarse como tal e indicar "no hay precio viable", no como cero.
- **Otros posibles términos** (impuestos, retenciones, contribución cafetera en exportación, cobertura cambiaria, merma de trilla, financiación): A VALIDAR si el cliente los trata como costos. Si los considera, deben poder configurarse como costos.

**Criterios de aceptación.**
- Dado un contrato internacional con B, D, TRM, f, costos y margen definidos, cuando se calcula, entonces PMP = PV_pergamino − costos − margen, y el resultado coincide con un cálculo manual independiente con la misma fórmula.
- Dado un contrato nacional, cuando cambia el precio de la Federación del día, entonces el PMP se recalcula con el nuevo precio.
- Dado que el ADM cambia una fórmula, cuando guarda, entonces los cálculos anteriores conservan la versión previa y los nuevos usan la nueva.
- Dado que falta la TRM o la bolsa, cuando se intenta calcular un contrato internacional, entonces el sistema no devuelve un número y avisa qué entrada falta.
- Dado un cálculo con resultado negativo, cuando se muestra, entonces se indica que no hay precio viable.
- Dado un USR, cuando consulta el PMP, entonces ve el resultado pero no los costos ni el margen que lo componen (ver RF-09 y A-04).

**Datos y fuentes necesarios.** Entradas de RF-01. Diferencial y fórmula por contrato. Costos y margen (los define el ADM). Factor de rendimiento. Catálogo (RF-08).

**Ambigüedades y supuestos.**
- "Fórmula configurable por contrato" no define qué variables y operadores se necesitan. Hacen falta ejemplos reales de 2 o 3 contratos.
- Unidad de referencia del pago al productor y si el factor varía por lote (A VALIDAR).
- Bases de los costos porcentuales y del margen (reglas arriba).

---

## RF-06. Alertas de "guardar" o "vender" con probabilidad y backtesting

**Requerimiento reescrito.** El sistema debe generar alertas de "guardar" o "vender" el café, indicando para cada una la probabilidad estimada y los datos en que se basa. La alerta no debe presentarse como certeza. El método debe validarse mediante backtesting contra datos históricos, y los resultados del backtesting deben ser consultables.

**Actor.** SIS genera. USR y ADM consultan. ADM configura parámetros.

**Reglas de negocio.**
- **SUPUESTO:** "guardar" significa esperar para vender más adelante porque se espera un mejor precio. "Vender" significa vender ahora. Debe fijarse el horizonte (¿cuántos días o semanas?). A VALIDAR.
- Cada alerta debe incluir: recomendación, probabilidad, horizonte, fecha de generación, lista de variables que la sustentan con sus valores y una advertencia ("estimación, no certeza").
- **PROPUESTO:** la probabilidad debe estar calibrada: de las alertas con probabilidad cercana a X %, aproximadamente X % deben cumplirse en el histórico.
- **Backtesting (PROPUESTO, para hacerlo verificable):** evaluar con datos históricos fuera de la muestra de ajuste (walk-forward, sin usar información futura). Medir como mínimo: tasa de acierto, calibración (por ejemplo puntaje de Brier o tabla de calibración) y comparación contra una referencia simple (por ejemplo "siempre vender"). El umbral de aprobación debe acordarse con el cliente antes de construir.
- Si el modelo no supera la referencia simple, el sistema debe informarlo. No debe publicar alertas con una apariencia de respaldo que no tiene.
- Si faltan datos, no se genera la alerta y se registra el motivo.
- Una alerta debe tener vigencia y archivarse al vencer, con su resultado, para medir el desempeño real.
- Si el cálculo usa el PMP o el margen de la empresa, el USR no debe poder deducir costos de la alerta (ver A-04).

**Criterios de aceptación.**
- Dado que hay datos suficientes, cuando el sistema genera una alerta, entonces muestra recomendación, probabilidad, horizonte, fecha y los datos de base.
- Dado un conjunto histórico de prueba definido, cuando se ejecuta el backtesting, entonces el sistema produce las métricas acordadas y el periodo evaluado.
- Dado que el backtesting no supera la referencia acordada, cuando se consulta una alerta, entonces el sistema muestra un aviso de baja confiabilidad.
- Dado que falta algún insumo, cuando corre el generador, entonces no emite alerta y registra el motivo.
- Dado que una alerta venció, cuando pasa su vigencia, entonces pasa al archivo con el resultado observado.

**Datos y fuentes necesarios.** Series de RF-01 y RF-02. Calendarios de cosecha. **PROPUESTO:** señales de noticias (RF-03), según se decida. Resultados históricos del cliente (RF-04), si se usan.

**Ambigüedades y supuestos.**
- **Crítica:** no se define qué decisión resuelve la alerta (vender café físico en inventario, fijar precio de una compra, cobertura). Cambia el modelo y el horizonte.
- No se define qué es una alerta "correcta" ni la calidad aceptable. Sin esto el backtesting no tiene criterio de aprobación.
- Qué precio se predice: bolsa, diferencial, TRM o precio interno.
- **SUPUESTO:** el método (estadístico, reglas o IA) se decide en diseño, con la restricción de que sea explicable.

---

## RF-07. Comparación con la competencia

**Requerimiento reescrito.** El sistema debe mostrar, de forma parcial, precios de compra de la competencia (cooperativas, otras comercializadoras) tomados de fuentes públicas, solo donde estén disponibles, indicando fuente y fecha de cada dato.

**Actor.** USR y ADM consultan. SIS recolecta o el ADM carga datos manualmente (**SUPUESTO**).

**Reglas de negocio.**
- Cada dato debe tener competidor, valor, unidad, fecha y fuente (con enlace si existe).
- Solo fuentes públicas. El sistema no debe recolectar datos que requieran credenciales ni datos privados.
- La comparación debe normalizarse a una misma unidad (ver RF-08). Si no se puede normalizar con certeza, se muestra sin comparar y con advertencia.
- Debe indicarse la cobertura: "datos disponibles para X de Y competidores".
- **PROPUESTO:** el ADM mantiene la lista de competidores y fuentes y puede cargar datos a mano.

**Criterios de aceptación.**
- Dado un competidor con dato público vigente, cuando el usuario abre la comparación, entonces ve su precio con fuente, fecha y unidad.
- Dado un competidor sin dato público, cuando se abre la comparación, entonces aparece "sin dato disponible" y no un valor estimado.
- Dado un dato en otra unidad, cuando se muestra la comparación, entonces aparece convertido y con la unidad original visible.
- Dado un dato con más de N días (N configurable), cuando se muestra, entonces se marca como desactualizado.

**Datos y fuentes necesarios.** Sitios públicos de cooperativas y comercializadoras (precio del día o boletines). La lista la define el cliente.

**Ambigüedades y supuestos.**
- Qué competidores y qué fuentes. Sin lista, el alcance no se puede estimar.
- Muchos precios públicos son de compra a productor, con tipo y unidad distintos. La comparabilidad es limitada. El cliente ya aceptó una comparación "parcial".
- Legalidad y términos de uso de la extracción automática (A VALIDAR).
- Frecuencia de actualización.

---

## RF-08. Catálogo de tipos de café configurable

**Requerimiento reescrito.** El sistema debe permitir al ADM mantener, por empresa, un catálogo de tipos de café (por ejemplo pergamino, excelso, especial con puntaje de taza). Cada tipo debe tener su unidad y su factor de conversión.

**Actor.** ADM crea, edita y desactiva. USR selecciona tipos al registrar operaciones.

**Reglas de negocio.**
- Atributos mínimos (**SUPUESTO**): nombre, unidad base, unidades de presentación con su factor de conversión y estado activo o inactivo.
- Para "especial con puntaje de taza", el tipo debe permitir un atributo de puntaje o rango. La escala y el umbral son A VALIDAR (la escala habitual del sector es de 100 puntos, a validar).
- **Conversión pergamino a excelso (verificación):** no es un factor fijo único. Depende del rendimiento (`f`). `kg_excelso = kg_pergamino × 70 / f`. La definición de `f` y el valor de referencia (94 en la referencia de la Federación) son A VALIDAR. Por eso el factor debe poder fijarse por tipo y, si se necesita, por operación o lote.
- Unidades a soportar (A VALIDAR): kg, carga de 125 kg de pergamino, saco de 70 kg de excelso (otros sacos, como el de 60 kg, existen en el mercado internacional), libra.
- Un tipo usado en operaciones no debe borrarse, solo desactivarse.
- Los cambios de factor deben conservar historial. Si los registros pasados mantienen el factor con el que se registraron o se recalculan es A VALIDAR.
- El factor debe ser un número positivo. Debe definirse cuántos decimales se aceptan.

**Criterios de aceptación.**
- Dado que el ADM crea un tipo con nombre, unidad y factor válidos, cuando guarda, entonces el tipo está disponible para registrar operaciones.
- Dado un tipo con factor inválido (cero, negativo o vacío), cuando el ADM intenta guardar, entonces el sistema lo rechaza con un mensaje claro.
- Dado un tipo con operaciones registradas, cuando el ADM intenta eliminarlo, entonces el sistema solo permite desactivarlo.
- Dado un tipo pergamino con factor `f` definido, cuando se convierten 1.000 kg a excelso, entonces el resultado es 1.000 × 70 / f.
- Dado que el ADM cambia un factor, cuando se consultan operaciones anteriores, entonces se comportan según la regla de historial acordada.

**Datos y fuentes necesarios.** Lista de tipos de café y factores del cliente. Escala de taza usada.

**Ambigüedades y supuestos.**
- "Por empresa" frente a "una comercializadora": **SUPUESTO** una sola empresa en el MVP. Si habrá varias, el diseño debe ser multiempresa (cambio mayor de alcance, ver P-03).
- Si el puntaje de taza es atributo del tipo o de cada lote.
- Los factores también aplican a sacos y cargas, no solo de pergamino a excelso.

---

## RF-09. Roles y permisos

**Requerimiento reescrito.** El sistema debe tener dos roles. El Administrador debe poder configurar costos, márgenes, fórmulas y usuarios, y ver toda la información. El Usuario debe poder ver el tablero, las alertas y las gráficas y registrar compras y ventas, pero no debe ver costos ni márgenes.

**Actor.** ADM, USR.

**Reglas de negocio.**
- La restricción debe aplicarse en el servidor y en todas las vías de datos, no solo ocultando campos en pantalla. El USR no debe obtener costos o márgenes por ninguna consulta, exportación ni mensaje de error.
- Debe haber al menos un ADM activo en todo momento.
- Autenticación individual. No se comparten cuentas.
- **PROPUESTO:** auditoría de los cambios del ADM (costos, márgenes, fórmulas, usuarios).
- Matriz de permisos:

| Funcionalidad | ADM | USR |
|---|---|---|
| Tablero, gráficas, noticias, alertas | Sí | Sí |
| Registrar y ver compras y ventas | Sí | Sí (alcance A VALIDAR, ver RF-04) |
| Ver precio máximo pagable (resultado) | Sí | **SUPUESTO:** sí, solo el resultado |
| Ver costos, márgenes, fórmulas | Sí | No |
| Configurar costos, márgenes, fórmulas | Sí | No |
| Gestionar usuarios | Sí | No |
| Catálogo de tipos de café | Sí (edita) | Solo lectura (SUPUESTO) |
| Fuentes de noticias y competencia | Sí (edita) | Solo lectura (SUPUESTO) |

**Criterios de aceptación.**
- Dado un USR autenticado, cuando intenta abrir la pantalla de costos o márgenes, entonces recibe acceso denegado.
- Dado un USR, cuando consulta directamente el servicio que devuelve costos o márgenes, entonces el servidor lo rechaza.
- Dado un USR, cuando ve el detalle de una operación o de un PMP, entonces no aparece ningún campo de costo ni de margen.
- Dado que el ADM crea un usuario con rol USR, cuando ese usuario inicia sesión, entonces solo tiene las funciones de USR.
- Dado un único ADM activo, cuando alguien intenta desactivarlo o cambiar su rol, entonces el sistema lo impide.

**Datos y fuentes necesarios.** Lista inicial de usuarios y roles.

**Ambigüedades y supuestos.**
- **Crítica:** el PMP y las alertas pueden revelar costos o margen por diferencia (precio de venta menos PMP). Hay que decidir si el USR ve el PMP (A-04).
- Método de inicio de sesión (correo y contraseña, SSO) y segundo factor. **SUPUESTO:** correo y contraseña. A VALIDAR.
- Si se requerirán más roles después.

---

## RF-10. Alertas solo en el tablero

**Requerimiento reescrito.** El sistema debe mostrar las alertas únicamente dentro del tablero web. No debe enviar alertas por WhatsApp, correo ni otro canal por ahora.

**Actor.** USR y ADM consultan. SIS publica.

**Reglas de negocio.**
- El tablero muestra las alertas vigentes de forma destacada y las vencidas en un historial.
- Cada alerta indica fecha de generación y vigencia.
- **SUPUESTO:** no hay avisos fuera de la página. El usuario ve las alertas al abrir o recargar el tablero.
- **PROPUESTO:** marcar una alerta como "vista" por usuario y mostrar cuántas son nuevas desde la última visita.
- El diseño no debe impedir añadir canales después, pero no se construye nada de eso ahora.

**Criterios de aceptación.**
- Dado que hay una alerta vigente, cuando el usuario abre el tablero, entonces la ve en la zona de alertas con su contenido (RF-06).
- Dado que no hay alertas vigentes, cuando abre el tablero, entonces ve "sin alertas vigentes".
- Dado que se genera una alerta, cuando el sistema la publica, entonces no se envía ningún correo ni mensaje externo.
- Dado que una alerta venció, cuando el usuario consulta el historial, entonces la encuentra allí.

**Datos y fuentes necesarios.** Alertas de RF-06.

**Ambigüedades y supuestos.**
- Si el tablero se actualiza solo (tiempo real) o hay que recargar. **SUPUESTO:** se actualiza al cargar y con recarga periódica. A VALIDAR.
- Cuántas alertas simultáneas se espera mostrar.

---

## 11. Requerimientos no funcionales (PROPUESTOS, no pedidos por el cliente)

Los valores numéricos son puntos de partida a acordar, no compromisos.

| ID | Categoría | Propuesta |
|---|---|---|
| RNF-01 | Seguridad | Autorización de roles en servidor. Contraseñas con almacenamiento seguro (hash con sal). Comunicación cifrada (HTTPS). |
| RNF-02 | Confidencialidad | Costos, márgenes y fórmulas son información comercial sensible. No deben aparecer en registros (logs), exportaciones ni mensajes de error para USR. |
| RNF-03 | Trazabilidad | Auditoría de cambios de costos, márgenes, fórmulas, usuarios y catálogo. |
| RNF-04 | Calidad de datos | Cada dato externo conserva fuente y fecha. Los desactualizados se marcan. |
| RNF-05 | Tolerancia a fallas de fuentes | Si una fuente externa cae, el sistema sigue funcionando con el último dato y lo indica (RF-01). |
| RNF-06 | Rendimiento | Tiempo objetivo de carga del tablero a definir con el cliente. |
| RNF-07 | Respaldo | Copias de seguridad periódicas de operaciones y configuración, con frecuencia y retención a acordar. |
| RNF-08 | Reproducibilidad | Todo cálculo de PMP y toda alerta guardan entradas y versión de fórmula o modelo. |
| RNF-09 | Explicabilidad | Las alertas muestran las variables en que se basan y una advertencia visible de incertidumbre. |
| RNF-10 | Usabilidad | Interfaz en español. Formato colombiano de números y fechas (coma decimal, COP). Escritorio y móvil: A VALIDAR. |
| RNF-11 | Privacidad | Datos personales de productores y usuarios tratados conforme a la ley colombiana de protección de datos (A VALIDAR con asesoría jurídica). |
| RNF-12 | Licencias de datos | Antes de producción, revisar los términos de uso de cada fuente (ICE, Federación, noticias, competencia). |
| RNF-13 | Mantenibilidad | Fuentes, calendarios, factores y fórmulas son configuración, no código. |
| RNF-14 | Pruebas | Pruebas automáticas de fórmulas y conversiones con casos calculados de forma independiente. |

---

## 12. Fuera de alcance (por ahora)

- Alertas por WhatsApp, correo electrónico, SMS o notificaciones push (explícito en el requerimiento 10).
- Integración con ERP, contabilidad o facturación electrónica. **SUPUESTO.**
- Ejecución de operaciones de cobertura o de compra y venta en bolsa. El sistema informa, no opera.
- Pagos a productores.
- Inventario físico, calidad de laboratorio y trazabilidad de lotes, salvo lo necesario para registrar operaciones. **SUPUESTO.**
- Más de dos roles o varias empresas. **SUPUESTO** (ver P-03).
- Aplicación móvil nativa.
- Garantía de rentabilidad de las alertas. Son estimaciones con probabilidad.
- Precios de otros mercados (Brasil, Vietnam, otros) más allá de lo necesario para el calendario de cosecha. **SUPUESTO.**
- Recolección de datos privados de la competencia.

---

## 13. Relación con el producto actual

El repositorio actual corresponde a otro dominio (inteligencia para una empresa de cartón y empaques). Este documento no analiza el código existente. Qué se reutiliza (autenticación, tablero, gráficas, noticias, preferencias) debe decidirse en una fase de diseño posterior, con el cliente ya validado.

---

## 14. Preguntas abiertas para el cliente (priorizadas, máximo 12)

Orden: de mayor a menor impacto sobre alcance, costo y riesgo.

| # | Pregunta | Por qué importa | Afecta |
|---|---|---|---|
| P-01 | ¿Qué decisión concreta debe apoyar la alerta "guardar o vender" (café físico en bodega, fijación de precio de compra, cobertura) y con qué horizonte? | Define el modelo, los datos y el backtesting. | RF-06 |
| P-02 | ¿Qué resultado del backtesting considera aceptable (por ejemplo, acierto mínimo o desempeño frente a una regla simple)? ¿Desde cuándo hay datos históricos? | Es el criterio de aprobación. Sin él la validación no es verificable. | RF-06, RF-02 |
| P-03 | ¿Es una sola empresa o debe soportar varias ("por empresa")? | Una empresa simplifica mucho. Multiempresa cambia arquitectura y permisos. | RF-08, RF-09 |
| P-04 | ¿Puede darnos 2 o 3 contratos reales (uno internacional y uno nacional) con fórmula, diferencial, costos y margen como los calculan hoy? | Permite validar el PMP con un caso real y definir las variables del editor de fórmulas. | RF-05 |
| P-05 | ¿En qué unidad y base paga al productor? ¿Qué factor de rendimiento usa y varía por lote? ¿Cómo trata la pasilla y subproductos? | Es la base de las conversiones y del PMP. | RF-05, RF-08 |
| P-06 | ¿Costos y margen son valor fijo, por saco o porcentaje? Si es porcentaje, ¿sobre qué base? ¿Qué otros conceptos entran (impuestos, contribución cafetera, cobertura cambiaria, financiación, merma)? | Cambia el resultado del PMP. | RF-05 |
| P-07 | ¿El Usuario puede ver el PMP y las alertas, sabiendo que podría deducirse el margen? Si no, ¿qué ve exactamente? | Decide si "no ver costos ni márgenes" es efectivo. | RF-09, RF-05, RF-06 |
| P-08 | ¿Qué calidad y frecuencia de dato necesita de la bolsa (cierre diario, diferido, tiempo real)? ¿Acepta el costo y licencia de un proveedor de datos? | Los datos de bolsa suelen tener licencia y costo. Define la fuente. | RF-01 |
| P-09 | ¿Tiene Excel de compras y ventas actuales como modelo? ¿Qué debe pasar con filas con errores y duplicados? | Define plantilla y reglas de importación. | RF-04 |
| P-10 | ¿Qué competidores quiere comparar y qué fuentes públicas conoce? ¿Acepta que algunos no tengan dato? | Sin lista el alcance es incierto. | RF-07 |
| P-11 | ¿Qué fuentes de noticias prefiere, en qué idioma y quién las administra? | Define recolección y curaduría. | RF-03 |
| P-12 | ¿Qué calendarios de cosecha usa (por región de Colombia y Brasil)? ¿Cuántos usuarios habrá, cuántos Administradores y cómo inician sesión? | Datos de configuración y seguridad necesarios para arrancar. | RF-02, RF-09 |

---

## 15. Ambigüedades críticas (resumen)

| ID | Ambigüedad | Requerimiento |
|---|---|---|
| A-01 | Qué decisión, horizonte y criterio de éxito tiene la alerta guardar/vender y su backtesting. | RF-06 |
| A-02 | Fórmula real del PMP: unidad base, factor de rendimiento, subproductos, bases de costos y margen. | RF-05, RF-08 |
| A-03 | "Por empresa" frente a "una comercializadora": ¿multiempresa o no? | RF-08, RF-09 |
| A-04 | El Usuario no ve costos ni márgenes, pero el PMP y las alertas podrían revelarlos. | RF-09 |
| A-05 | Licencias, costo y frecuencia de los datos de bolsa y de la Federación, y legalidad de la recolección de competencia y noticias. | RF-01, RF-03, RF-07 |

## 16. Pendientes de este documento

- Todos los valores marcados A VALIDAR (factor 94, carga de 125 kg, saco de 70 kg, calendarios de cosecha, escala de taza) deben confirmarse con el cliente o con la fuente oficial antes de usarse.
- Falta la aprobación (sign-off) del cliente, paso final del método de elicitación.
