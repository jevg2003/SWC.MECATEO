# Investigación: técnicas, backtesting, open source y datos para alertas «guardar / vender» de café

Fecha de consulta de todas las fuentes: **2026-11-30**. Metodología: búsqueda web + lectura de páginas. Donde solo vi un resumen de buscador (no el documento), lo digo. Lo no comprobado está en la sección 7.

## 1. Cómo se forma el precio y qué técnicas usan instituciones (lo verificado)

**Precio interno de la Federación (FNC).** Se calcula con el cierre del contrato C de Nueva York del día, la tasa de cambio del día y un «diferencial o prima de referencia para el café colombiano»; las bonificaciones de cafés especiales se suman aparte. Fuente: [FNC, precio_cafe.pdf](https://federaciondecafeteros.org/app/uploads/2026/03/precio_cafe.pdf) (el PDF no publica el valor de la prima ni una fórmula explícita). Los informes mensuales de la FNC dicen lo mismo: contrato C, USD/COP y diferencial (UGQ) ([informe abril 2026](https://federaciondecafeteros.org/wp-content/uploads/2026/05/4.-Reporte-Mensual_Abril26_FEPCafé.pdf), visto vía resumen de buscador).
Implicación: el precio interno es casi una identidad `KC × TRM × (1 + prima) × factor de rendimiento`. **Se pronostica KC, TRM y prima por separado; el precio interno no necesita un modelo propio.** (Inferencia mía a partir de los componentes citados.)

**Literatura académica verificable sobre pronóstico de arábica:**
- Crespo Cuaresma, Hlouskova, Obersteiner (2018), *European Review of Agricultural Economics* 45(4):583-615, DOI 10.1093/erae/jby010. Usa promedio bayesiano de modelos y análisis fuera de muestra; concluye que variables macro-financieras globales mejoran las predicciones fuera de muestra. Fuente: [IDEAS/RePEc](https://ideas.repec.org/a/oup/erevae/v45y2018i4p583-615..html) y [IIASA](https://pure.iiasa.ac.at/15469). No pude leer el texto completo: horizonte y magnitud de la mejora **no verificados**. (Su trabajo posterior de 2021 en *J. Forecasting* sobre trigo, soya y maíz usa horizontes de 1 a 12 meses según [EconPapers](https://econpapers.repec.org/RePEc:wly:jforec:v:40:y:2021:i:7:p:1245-1273); es otro paper.)
- Una tesis colombiana (Universidad del Rosario) compara 9 modelos para el precio externo colombiano mensual con origen móvil, métrica OWA contra benchmark ingenuo; a h=1 empatan VAR y Naive, seguidos de ARIMA (0,956) y ETS (0,957). Fuente: [repositorio Rosario](https://repository.urosario.edu.co/bitstreams/588f16ae-e114-4a9a-b070-dbcb7430b9ae/download); **solo vi el extracto del buscador** (la descarga fue bloqueada). Si es fiel, es evidencia directa de que el ingenuo es muy difícil de batir a 1 mes.
- GARCH/EGARCH/TGARCH sobre arábica (Brasil, 2007-2017, spot y futuro) y GARCH en precios mensuales brasileños: [UNIFAL Sigmae](https://publicacoes.unifal-mg.edu.br/revistas/index.php/sigmae/article/view/2514), [CEPAL](https://repositorio.cepal.org/server/api/core/bitstreams/ca31a1a5-c246-49e4-81e0-be62a16f3c26/content). Sirven para **volatilidad** (tamaño de bandas), no para dirección. Solo vi resúmenes.
- Covolatilidad Brent-arábica con MGARCH, comparación con volatilidad realizada: [Hindawi 2020](https://www.doi.org/10.1155/2020/1424020) (solo resumen).
- Base y cobertura en Brasil: Barros & Aguiar, «Gestão do risco de preço de café arábica: uma análise por meio do comportamento da base» ([AgEcon](https://ageconsearch.umn.edu/record/156829), [FAO AGRIS](https://agris.fao.org/search/ru/records/647249c153aa8c8963052af7)). Resumen visto en buscador: más oportunidades de cobertura corta que larga; vencimientos marzo y mayo con mayor riesgo de base; coberturas cortas más rentables en el segundo semestre. Texto completo no accesible (403).
- Prima por riesgo climático en el contrato de septiembre (heladas Brasil): [farmdoc daily, dic. 2023](https://farmdocdaily.illinois.edu/2023/12/the-weather-risk-premium-in-coffee-futures-prices.html) (resumen; hubo excepciones en 2016 y 2021).

**Instituciones colombianas y latinoamericanas (qué se encontró y qué no):**
- Banco de la República: Borrador 65 (F. Hamann) modela el precio externo con un modelo no lineal vs. intervención lineal; Borrador 710 (Cano et al.) usa «ejercicios econométricos» sobre el rol de la caficultura, no pronostica precio. Fuentes: [Borrador 710](https://banrep.gov.co/es/borrador-710) y resultados de [búsqueda Banrep](https://www.banrep.gov.co/es/print/pdf/node/694). **No encontré un pronóstico operativo publicado de precio de café de Banrep.**
- Cenicafé: monitorea ~2.150 fincas para ajustar pronósticos de **producción** (12,2 M sacos para 2026 según la FNC); es pronóstico de oferta, no de precio. Fuente: [Infobae](https://www.infobae.com/colombia/2026/02/19/la-produccion-de-cafe-en-colombia-tendra-una-millonaria-caida-en-el-primer-semestre-de-2026-y-se-limitaria-la-disponibilidad/) y [El Colombiano](https://www.elcolombiano.com/negocios/produccion-cafe-colombia-agosto-2026-cenicafe-proyeccion-DF40674869).
- FNC como comercializadora: ofrece venta a futuro y «Precio Piso» (depende de contrato C, TRM, precio mínimo y plazo) vía Almacafé ([Cartilla Comercial 2025](https://federaciondecafeteros.org/app/uploads/2025/02/Cartilla-Comercial-2025V3.pdf), [ABC Futuro](https://federaciondecafeteros.org/app/uploads/2021/08/Copia-de-ABC-Futuro.pdf)). En 2025 las cooperativas acumularon deudas por contratos de futuros; la FNC lanzó un Plan de Acción Solidario el 12-feb-2025 y dijo que eso eliminó una herramienta clave de gestión de riesgo ([La República](https://www.larepublica.co/economia/fedecafe-anuncio-que-69-de-los-contratos-cafeteros-a-futuro-han-sido-saldados-4066647)). **Lección de producto: una alerta de «cubrir» sin límites de margen/liquidez puede ser dañina.**
- CEPEA/ESALQ (Brasil): indicador diario arábica tipo 6 bebida dura, calculado con datos dentro de ±2 desviaciones estándar de la media, con impuestos, serie desde 1996 (según la metodología; otro informe dice 1997). Fuente: [Metodología CEPEA](https://cepea.org.br/br/metodologia/metodologia-cafe-arabica-cepea-esalq.aspx).
- Conab: boletines de safra tres veces al año (2026: [febrero](https://www.gov.br/conab/pt-br/atuacao/informacoes-agropecuarias/safras/safra-de-cafe/1o-levantamento-de-cafe-safra-2026/boletim-de-safras-cafe-fevereiro-26.pdf), [mayo](https://www.gov.br/conab/pt-br/atuacao/informacoes-agropecuarias/safras/safra-de-cafe/2o-levantamento-de-cafe-safra-2026/boletim-de-safras-cafe-mai_26.pdf), [septiembre](https://www.gov.br/conab/pt-br/atuacao/informacoes-agropecuarias/safras/safra-de-cafe/3o-levantamento-de-cafe-safra-2026/boletim-de-safras-cafe-set_26.pdf)). Reuters reportó inconsistencias en sus cifras de oferta/demanda ([Istoé Dinheiro](https://istoedinheiro.com.br/brasil-busca-aprimorar-dados); sin fecha visible).
- ICO: indicadores compuestos y por grupo; reporte mensual gratuito, series históricas de pago o por solicitud ([ICO historical data](https://ico.org/resources/historical-data-on-the-global-coffee-trade/), [Daily prices](https://ico.org/?p=5147)).

**Qué NO encontré:** descripciones públicas de los modelos internos de exportadoras, bancos o Fedesarrollo para decidir venta/cobertura de café. Lo público es el uso de contrato C + diferencial + TRM y herramientas comerciales (futuro, precio piso). No invento lo que hacen internamente.

## 2. Backtesting sin fuga de información (fuentes verificadas)

| Práctica | Fuente |
|---|---|
| Origen móvil (rolling/expanding): cada entrenamiento usa solo datos anteriores al test; el set inicial se descarta del test | [Hyndman & Athanasopoulos, FPP3 §5.10](https://otexts.com/fpp3/tscv.html) |
| Escalar errores contra el ingenuo (MASE) y reportar *skill score* vs. ingenuo/ingenuo estacional; negativo = peor que el benchmark | misma fuente (cita a Hyndman & Koehler 2006) |
| CV en bloques como estándar para series; en sus experimentos la CV común no mostró problemas prácticos, pero propone bloques | Bergmeir & Benítez (2012), *Information Sciences* 191:192-213, DOI 10.1016/j.ins.2011.12.028 ([Monash](https://research.monash.edu/en/publications/on-the-use-of-cross-validation-for-time-series-predictor-evaluati/)) |
| Purga + embargo cuando las etiquetas se solapan en el tiempo (p. ej. «el precio sube >X% en 60 días»); corrección por sobreajuste del backtest (Deflated Sharpe) | López de Prado, *Advances in Financial ML* (2018), vía [Wikipedia: Purged CV](https://en.wikipedia.org/wiki/Purged_cross-validation) (secundaria; no leí el libro) |
| Reglas de puntuación estrictamente propias (Brier, log-loss) para probabilidades | Gneiting & Raftery (2007), *JASA* 102(477):359-378, DOI 10.1198/016214506000001437 ([Heidelberg](https://heibib.ub.uni-heidelberg.de/search/Record/1628649828)) |
| Brier/log-loss mezclan calibración, discriminación y ruido; evaluar calibración aparte (curva de fiabilidad). Isotónica sobreajusta con pocos datos (preferir sigmoide bajo ~1000 muestras); calibrar con datos retenidos | [scikit-learn, calibration](https://scikit-learn.org/stable/modules/calibration.html) |
| Diebold-Mariano para comparar pronósticos; distorsión de tamaño en muestras pequeñas (corrección HLN o fixed-smoothing); Diebold advierte contra su uso rutinario para comparar modelos | [Coroneo & Iacone, JAE](https://eprints.whiterose.ac.uk/155897/15/jae.2756.pdf), [NBER w18391](https://nber.org/papers/w18391) |

**Reglas derivadas (mi recomendación, no una cita):**
1. Congelar la información disponible *en la fecha de la alerta* (as-of): TRM y precio FNC con su hora de publicación, no valores revisados; boletines de Conab y noticias entran solo desde su fecha de publicación.
2. Etiquetar con ventana futura fija (p. ej. «¿el precio interno COP/carga a 30/60/90 días supera el de hoy más costo de almacenamiento y financiación?») y purgar/embargar el solape.
3. Benchmarks obligatorios: (a) «vender siempre hoy», (b) «mantener N días», (c) ingenuo (probabilidad = frecuencia histórica), (d) estacional. Si el modelo no mejora el Brier de (c) fuera de muestra, **no hay señal que vender**.
4. Reportar Brier, log-loss, curva de fiabilidad con intervalos y resultado económico (COP/carga incluyendo bodega, financiación y mermas); precisión estadística no equivale a dinero.
5. Con pocos episodios independientes (series muy autocorrelacionadas), reportar la incertidumbre del propio backtest.

## 3. Proyectos open source (consulta a la API de GitHub el 2026-11-30)

| Proyecto | Uso | Licencia | Último push | Notas |
|---|---|---|---|---|
| [Nixtla/statsforecast](https://github.com/Nixtla/statsforecast) | ARIMA, ETS, ingenuos, validación cruzada | Apache-2.0 | 2026-11-23 | ~5,0k estrellas, activo |
| [sktime/sktime](https://github.com/sktime/sktime) | marco de pronóstico y evaluación con ventanas móviles | BSD-3-Clause | 2026-11-30 | ~10,1k, activo |
| [unit8co/darts](https://github.com/unit8co/darts) | pronóstico, backtesting integrado | Apache-2.0 | 2026-11-24 | ~9,6k, activo |
| [bashtage/arch](https://github.com/bashtage/arch) | GARCH y volatilidad | la API devuelve NOASSERTION; **verificar LICENSE** | 2026-11-21 | ~1,7k, activo |
| [scikit-learn](https://github.com/scikit-learn/scikit-learn) | calibración, Brier, `TimeSeriesSplit` | BSD-3-Clause | 2026-11-30 | referencia estándar |
| [MAPIE](https://github.com/scikit-learn-contrib/MAPIE) | intervalos conformales | BSD-3-Clause | 2026-11-30 | activo |
| [netcal (EFS-OpenSource/calibration-framework)](https://github.com/EFS-OpenSource/calibration-framework) | calibración de probabilidades | Apache-2.0 | 2026-04-16 | ~380 estrellas, menos activo |
| [kernc/backtesting.py](https://github.com/kernc/backtesting.py) | backtest de estrategias de trading | **AGPL-3.0** | 2026-08-05 | AGPL: riesgo si se ofrece como servicio; evitar sin revisión legal |
| [MauricioRobayo/trm-api](https://github.com/MauricioRobayo/trm-api) | envoltura de la API de TRM | MIT | 2026-10-20 | ~19 estrellas, un autor; trivial de reimplementar |

No encontré un repositorio open source específico de pronóstico de precio del café colombiano. Para «guardar/vender» no hace falta un framework de trading: basta un bucle walk-forward con métricas propias; usar `statsforecast`/`sktime` solo para líneas base ARIMA/ETS.

## 4. Datos públicos y APIs

| Dato | Fuente | Acceso / condiciones verificadas |
|---|---|---|
| **TRM** | datos.gov.co, dataset `32sa-8pi3` (Socrata/SoQL), titular Superintendencia Financiera | Metadatos leídos en [datos.gov.co/api/views/32sa-8pi3](https://www.datos.gov.co/api/views/32sa-8pi3): campos `valor`, `unidad`, `vigenciadesde`, `vigenciahasta`; licencia **CC BY-SA 4.0**; atribución a Superfinanciera; actualizado ~2026-11-27. BY-SA exige atribución y compartir igual si se redistribuyen derivados del dato; consultar asesoría legal si se publica algo derivado. Historial alterno: [Banrep](https://banrep.gov.co/es/como-consultar-datos-historicos-tasa-representativa-mercado-trm-nuevo-portal-estadisticas). La TRM del día se calcula con operaciones del día anterior ([Banrep glosario](https://www.banrep.gov.co/es/glosario/tasa-cambio-trm)). |
| **Precio interno FNC** | PDF diario «precio_cafe» e informes mensuales | PDF en [federaciondecafeteros.org](https://federaciondecafeteros.org/app/uploads/2026/03/precio_cafe.pdf) (sin términos de uso en el extracto; la URL indica marzo 2026 y el contenido «Noviembre 30/2026»: revisar cómo se actualiza). **No encontré API ni descarga histórica abierta**; los informes mensuales traen tablas ([ejemplo](https://federaciondecafeteros.org/app/uploads/2026/01/12.-Informe-mensual-Diciembre-p.pdf)). Licencia/uso: **no verificado**; pedirla a la FNC. |
| **Contrato C (KC), ICE Futures US** | ICE o distribuidores | Históricos de fin de día son producto de pago; la redistribución se licencia aparte ([ICE Report Center](https://www.ice.com/marketdata/reports/277), [Fee Overview 2026](https://www.ice.com/publicdocs/Fee_Overview_2026.pdf)); las tarifas que vi eran de ICE Futures Europe, no verificadas para Coffee C. Fuentes gratuitas de terceros: **no verificadas**. Presupuestar un proveedor con licencia. |
| **ICO** | ico.org, data.ico.org | Reporte mensual gratuito; series diarias e históricas de pago (precios en £ vistos en [ICO](https://ico.org/resources/historical-data-on-the-global-coffee-trade/)); las páginas se contradicen en parte; confirmar con stats@ico.org. |
| **CEPEA/ESALQ** | cepea.org.br | Metodología pública; licencia de datos **no encontrada** (solo vi práctica de citar «Fonte: Cepea»). |
| **Conab** | gov.br/conab | Boletines públicos en PDF; serie histórica descargable y licencia: **no verificadas**. |
| **Oferta Colombia** | FNC/Cenicafé | Producción en informes FNC; mitaca/cosecha puede derivarse como calendario. Detalle regional: **no verificado**. |

## 5. Trade-offs de diseño

| Decisión | Opción A | Opción B | Recomendación |
|---|---|---|---|
| Qué predecir | Precio interno COP/carga directo | Descomponer: KC, TRM, prima | B: permite explicar «qué lo movió» |
| Tipo de señal | Pronóstico puntual | Probabilidad de evento a horizonte fijo + banda de volatilidad | B, con benchmark de frecuencia histórica |
| Modelo | ML complejo | Regla simple + logística calibrada + estacionalidad | Simple primero; todo ML debe batir al ingenuo fuera de muestra |
| Tres usos (bodega, compra al productor, cobertura) | Una sola alerta | Una probabilidad común, umbrales de costo distintos por uso | Lo segundo: bodega, margen de compra y margen de garantía difieren |
| Noticias | NLP/LLM dentro del modelo | Solo contexto/evidencia mostrada, fuera de la probabilidad en el MVP | Lo segundo: riesgo alto de fuga temporal; no encontré evidencia de mejora |

## 6. Recomendación: enfoque mínimo viable y límites

**MVP:**
1. Ingesta diaria: TRM (datos.gov.co), KC (proveedor con licencia), precio FNC (PDF/manual al inicio). Guardar con fecha de publicación (as-of).
2. Backtest walk-forward con etiqueta de horizonte fijo (30/60/90 días), purga/embargo y los cuatro benchmarks de la sección 2.
3. Modelo: logística (o árbol pequeño) con pocas variables: retornos de KC a varios plazos, TRM vs. su media móvil, mes del año (cosecha principal, mitaca, ventana Brasil), prima FNC/KC, volatilidad GARCH como contexto. Calibración sigmoide con datos retenidos.
4. Salida: «guardar / vender / sin señal», probabilidad con intervalo, 3 evidencias principales y backtest visible (Brier vs. benchmark, curva de fiabilidad, resultado en COP/carga con costos).
5. Regla de oro: si no supera al benchmark fuera de muestra, la salida por defecto es **«sin señal»**, no una probabilidad forzada.

**Qué NO se puede prometer:**
- Que el sistema «acierta» o supera al mercado: el futuro del café es un mercado líquido y, si el extracto de la tesis del Rosario es fiel, el ingenuo empata o gana a h=1.
- Probabilidades estables: se estiman con pocos episodios independientes; los intervalos serán anchos.
- Protección ante eventos de cola (heladas en Brasil, El Niño, cambios de política o del diferencial FNC; la FNC ha sido criticada y se ha pedido desligar su precio de la bolsa, según [La República](https://www.larepublica.co/economia/cafeteros-piden-desligarse-de-la-referencia-de-precios-de-la-bolsa-de-nueva-york-2833148); no verifiqué que haya ocurrido).
- Que una alerta de cobertura sea segura: no cubre riesgo de base, margen, liquidez ni contraparte (lección 2025 con futuros de cooperativas).
- Uso libre de datos de ICE/ICO/CEPEA/Conab sin revisar licencias.
- Que las noticias aporten valor predictivo (sin evidencia verificada).

## 7. No verificado

- Horizonte, magnitud y modelos exactos de Crespo Cuaresma et al. (2018): sin acceso al texto completo.
- Tesis del Rosario y estudio de Barros & Aguiar: solo extractos de buscador (descargas bloqueadas).
- Valor y fórmula exacta de la prima FNC, frecuencia oficial de publicación del precio, términos de uso de datos FNC.
- Licencia de `arch` (GitHub API: NOASSERTION; no abrí el archivo de licencia).
- Tarifas y términos de ICE Futures US para Coffee C; condiciones de CEPEA y Conab; existencia de API o serie histórica descargable de la FNC.
- Modelos internos de exportadoras, bancos y Fedesarrollo para café: sin fuentes públicas halladas.
- Estudios de noticias/NLP aplicados a café: no busqué a fondo.
- López de Prado: citado solo vía fuentes secundarias.
