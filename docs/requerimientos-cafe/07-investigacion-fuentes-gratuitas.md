# Investigación de fuentes gratuitas para el MVP de costo cero

Fecha de consulta de TODO lo citado: **2026-11-30**. Alcance: solo lectura; ningún código del repo se modificó. Restricción dura (P-08): sin gasto, sin licencia de ICE.

Convenciones: **[P]** probado en esta sesión con una petición real (curl/descarga); **[L]** leído en la página citada; **[NV]** no verificado. Las citas entre comillas son textuales de la página indicada. Esto no es asesoría legal: todo "uso comercial" debe revisarlo el cliente o un abogado.

Contexto: el cliente es una comercializadora. Un tablero interno con acceso restringido sigue siendo "uso comercial" para la mayoría de los términos de abajo.

---

## Resumen de hallazgos clave

1. **TRM**: cubierta, histórico desde 1991, licencia abierta. Sin riesgo relevante.
2. **Precio interno FNC**: existe un **XLSX oficial con serie diaria del 2003-01-02 al 2026-11-29** [P] y un PDF diario [P]. Pero los términos de la FNC prohíben robots y uso comercial sin autorización escrita [L]. Técnicamente fácil, contractualmente gris: pedir permiso escrito.
3. **Contrato C (ICE)**: **no hay una fuente gratuita, diaria y con licencia limpia para uso comercial**. La más usable técnicamente es Yahoo Finance (no oficial, sus términos lo prohíben). Las alternativas legales (FRED/IMF/Banco Mundial) son **mensuales con ~2 meses de retraso**. Stooq quedó bloqueado por un desafío JavaScript [P].
4. **Salida de costo cero para el contrato C**: el PDF diario y la página de la FNC publican el **cierre del contrato C** del día (268,20 USc/lb el 2026-11-30) [P][L]. Acumulado a diario, forma un histórico propio desde el día 1 (sin histórico previo).
5. **Competencia**: no encontré cooperativa alguna con precio en formato estructurado y accesible (sección d). Lo realista es ingreso manual.
6. **Noticias**: Google News RSS funciona [P] pero su texto dice "personal, non-commercial use". GDELT permite uso comercial con cita, con límite de 1 petición cada 5 s [P]. Los RSS directos de medios funcionan [P].
7. **Clima**: IDEAM en datos.gov.co (CC BY-SA 4.0, al día) [P]; NOAA ONI [P]; Open-Meteo gratis solo para uso no comercial [L].

---

## (a) Precio interno de la Federación Nacional de Cafeteros

### a.1 PDF diario "precio_cafe"
- URL [P]: `https://federaciondecafeteros.org/wp-content/uploads/2026/03/precio_cafe.pdf` (la variante `/app/uploads/...` responde 301 hacia esta). `Last-Modified: Mon, 30 Nov 2026 19:40:21 GMT`, `application/pdf`, 88 641 bytes, 2 páginas.
- Contenido leído el 2026-11-30 [P]: "Noviembre 30 / 2026"; "Cierre contrato C Nueva York 268.20 USCent/Lb"; "PRECIO INTERNO DE REFERENCIA 2,130,000 COP" por carga de 125 kg de pergamino seco FR 94; tabla por factor de rendimiento 88 a 95 (FR 94: 2 130 000; FR 88: 2 196 125); pasilla 12 000 COP/kg; tabla por ciudad de Almacafé; tabla de descuentos por defectos de taza.
- Frecuencia: diaria (el archivo se sobrescribe). Histórico: ninguno. **Riesgo: la ruta cambia** (la carpeta `2026/03` es del mes de carga; la búsqueda mostró también `2026/04/precio_cafe-1.pdf`). El adaptador debe tolerar 404 y redescubrir el enlace desde `https://federaciondecafeteros.org/wp/estadisticas-cafeteras/` o `/public/`.
- Inconsistencia interna [L]: la nota dice "pasilla de 6.14Kg y merma del 19.00%" y la fila FR 94 de la tabla dice 8,16 kg de pasilla. Parsear la tabla, no la nota.
- La FNC describe su fórmula: "cotización de cierre en la Bolsa de Nueva York del día, la tasa de cambio del día y el diferencial o prima de referencia". El valor de la prima no se publica.

### a.2 Excel histórico oficial "Precios, área y producción de café"
- Enlace hallado en `https://federaciondecafeteros.org/wp/estadisticas-cafeteras/` [L]: `https://federaciondecafeteros.org/wp-content/uploads/2026/09/Precios-area-y-produccion-de-cafe-Noviembre-2026-1.xlsx` [P: HTTP 200, 465 606 bytes].
- Contenido [P]: hoja "1. Precio Interno Diario" con 8 731 filas del **2003-01-02 (277 000 COP) al 2026-11-29 (2 175 000 COP)**; columnas Fecha, Precio Interno ($/125 kg), Precio Almendra Sana, Incentivo a la Calidad. Definición del archivo: "Precio interno base de compra del FoNC por carga de 125 Kg. de café pergamino seco." Fuente declarada: "Grabación de Precios - Almacafé". Otras hojas: precio interno mensual, ex-dock mensual y anual, producción mensual de café, valor de la cosecha.
- Frecuencia: el contenido llega hasta el día anterior; el nombre y la carpeta cambian cada mes ("Noviembre-2026" en carpeta `2026/09`). **Riesgo**: hay que descubrir el enlace desde la página de estadísticas. La hoja "Indice" dice "Fecha de elaboración: Julio 2022" (texto obsoleto).
- Los fines de semana se rellenan: 27, 28 y 29 de noviembre repiten 2 175 000 [P]. El valor del 30-nov (2 130 000, PDF) aún no está en el XLSX.

### a.3 Términos y condiciones de la FNC
- URL [L]: `https://federaciondecafeteros.org/terminos-y-condiciones-de-uso-contenido-web/`
- Citas: "el contenido de la página institucional FNC es sólo para uso personal y no para fines comerciales."; "El usuario no está autorizado para copiar, modificar, reproducir, publicar, distribuir"; "No está autorizado para usar robots, spiders, o cualquier otra clase de software o dispositivo automático"; "sin previa autorización otorgada, por escrito, por el Proveedor". No exigen citar la fuente de forma explícita; sí invocan derechos de autor.
- **Evaluación**: descargar con un robot **contradice la letra de los términos** (automático y no comercial). Mitigación de costo cero: **pedir autorización escrita** a la FNC (Dirección de Investigaciones Económicas) para consumir el PDF y el XLSX en uso interno. Mientras tanto, plan B limpio: **ingreso manual diario** de un valor desde la página pública.
- Ley 1581 de 2012: **no aplica** (el dato no es personal). El riesgo es contractual y de derechos de autor.

### a.4 Otras alternativas
- Informes mensuales de la FNC (PDF `Informe-mensual-*.pdf`) con el promedio mensual [L, vía búsqueda]; el XLSX ya trae el promedio mensual (hoja 2) [P].
- Dataset en datos.gov.co del precio interno: **no encontré** [NV: solo búsqueda web, no consulté el catálogo por API con ese término].

---

## (b) Contrato C de ICE (Nueva York): alternativas sin licencia de pago

| Fuente | Dato | Frecuencia / retraso | Histórico | Límites | Licencia / términos | Uso automatizado y comercial | Riesgo |
|---|---|---|---|---|---|---|---|
| **FNC PDF/página** (`.../precio_cafe.pdf`, `/public/`) | Cierre KC del día (268,20 el 2026-11-30) [P] | Diario, publicado en la tarde [P] | Solo el día; se acumula | Ninguno técnico | Ver a.3 | **No** sin permiso escrito | URL cambiante; legal |
| **Yahoo Finance** `https://query1.finance.yahoo.com/v8/finance/chart/KC=F?period1=...&interval=1d` | OHLC del continuo KC=F, USX [P] | Diario; la barra del día en curso es **intradía**, no cierre (267,80 contra 268,20 de la FNC) [P] | Diario desde **2000-01-03**, 6 842 barras hasta 2026-11-27 [P] | No documentados; API **no oficial**, sin clave, puede romperse o bloquear | [L] `https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html`: "access or collect data ... using any automated means" ... "without our express, prior permission"; "you may not access or reuse the Services, or any portion thereof, for any commercial purpose." | **No permitido** | Alto. Solo para backfill puntual de investigación interna, con riesgo declarado |
| **Stooq** `https://stooq.com/q/d/l/?s=kc.f&i=d` | CSV de KC | n/a | n/a | **Bloqueado**: responde HTML "This site requires JavaScript to verify your browser" con prueba de trabajo SHA-256 en vez del CSV [P] | [NV] | No viable sin navegador | Alto |
| **FRED** `https://fred.stlouisfed.org/graph/fredgraph.csv?id=PCOFFOTMUSDM` | "Global price of Coffee, Other Mild Arabica" (origen IMF), USc/lb [P] | **Mensual**; último dato **2026-09-01** al 2026-11-30 (~2 meses de retraso) [P] | Desde 1992-01 [P] | `fredgraph.csv` sin clave dio 200 [P]; la API oficial exige clave; Fed "may impose or adjust the limit" [L] | Etiqueta "copyrighted: citation required" [P]. [L] `https://fred.stlouisfed.org/docs/api/terms_of_use.html`: series de terceros, "must contact the data owner to obtain permission" antes de usos que no sean personales; aviso obligatorio "This product uses the FRED® API but is not endorsed or certified by the Federal Reserve Bank of St. Louis." | Series del IMF: pedir permiso; cita obligatoria | Medio. Solo ancla mensual |
| **Banco Mundial Pink Sheet** `https://thedocs.worldbank.org/en/doc/74e8be41ceb20fa0da750cda2f6b9e4e-0050012026/related/CMO-Historical-Data-Monthly.xlsx` | "Coffee, Arabica" y "Coffee, Robusta" ($/kg) [P] | Mensual; "Updated on November 03, 2026", último 2026M10 [P]; próxima actualización 2 dic [L] | Desde 1960 [P] | Archivo estático; la ruta incluye un hash | [L] `https://www.worldbank.org/en/about/legal/terms-of-use-for-datasets`: "provided for informational and non-commercial purposes only, unless otherwise stated"; "you may not make any derivative work or commercial use, including without limitation reselling them". La página del Pink Sheet enlaza una sección "cc-by" sin decir la licencia: **contradicción no resuelta** [NV] | Tratar como **no comercial** hasta confirmar | Medio. No sirve para el diario |
| **Alpha Vantage** `https://www.alphavantage.co/query?function=COFFEE&interval=monthly&apikey=...` | "Global Price of Coffee", cents per pound [P con clave `demo`] | **Mensual** (mismo origen IMF; último 2026-09-01) [P] | [NV] | Gratis: "25 API requests per day" [L, `https://www.alphavantage.co/support/`] | [NV] sobre uso comercial gratis | No verificado | Medio; redundante con FRED |
| **TradingEconomics** | Futuro de café | n/d | n/d | [NV] | La URL de términos que probé dio 404; **no leídos** [NV] | No verificado | Alto; no usar |
| **Investing.com** | Histórico "US Coffee C" | n/d | n/d | n/d | [NV] no leídos | No verificado | Alto |
| **Nasdaq Data Link** | Series CHRIS/ICE KC | n/d | n/d | n/d | [NV]: la búsqueda no confirmó un dataset gratuito vigente de KC | No verificado | n/d |
| **Barchart** `.../historical-download` | Descarga diaria | n/d | n/d | "free trial" [L, resumen de buscador] | [NV] | No sostenible gratis | n/d |
| **ICO indicator prices** `https://ico.org/resources/historical-data-on-the-global-coffee-trade/` | Compuesto y por grupo | Diario / mensual | Sí | [L] **de pago**: "Monthly averages ... £250", "Daily averages ... £100/year"; estudiantes pueden pedir datos gratis | "provided the International Coffee Organization is clearly acknowledged as the source of data" | No gratis | Descartada por la restricción de costo |
| **FNC XLSX** hoja "3. Precio Ex_Dock Mensual" | Precio externo del café colombiano (ex-dock), USc/lb. **No es el contrato C** | Mensual; último 2026-10 = 358,14 [P] | 1 372 filas [P] | n/a | Ver a.3 | Ver a.3 | Variable distinta; sirve de contraste |

### CFTC Commitments of Traders (posicionamiento en el contrato C; no es precio)
- Archivo legado semanal [P]: `https://www.cftc.gov/dea/newcot/deafut.txt` (200; fila "COFFEE C - ICE FUTURES U.S." con fecha 2026-11-17).
- API Socrata [P]: `https://publicreporting.cftc.gov/resource/6dca-aqww.json?$where=market_and_exchange_names like '%COFFEE C%'&$order=report_date_as_yyyy_mm_dd DESC`; **1 941 registros desde 1986-01-15**.
- Semanal; el último dato el 2026-11-30 era del 2026-11-17 (13 días de rezago en esa consulta) [P]. Licencia: **[NV]**, no leí aviso.

### Veredicto de (b)
- **No existe una opción gratuita, diaria y con licencia comercial clara para el contrato C.** Todo camino "gratis" cae en una de tres: mensual con retraso (FRED/IMF/Banco Mundial), viola términos (Yahoo, Investing, TradingEconomics) o está bloqueado (Stooq).
- Mejor opción de costo cero y menor riesgo: **tomar el cierre del contrato C que publica la propia FNC** (a.1) y guardarlo cada día. Cubre el "actual" y construye histórico hacia adelante.
- Para backtest hacia atrás el histórico diario del contrato C **sigue sin fuente legal gratuita**: solo mensual, o Yahoo para investigación interna con el riesgo declarado.
- Idea no probada [NV]: proxy diario a partir de precio interno FNC (2003 a hoy) y TRM; la prima de referencia no se publica, así que sería aproximado.

---

## (c) TRM: confirmación técnica

- Dataset Socrata `32sa-8pi3`, "Tasa de Cambio Representativa del Mercado- TRM"; atribución "Superintendencia Financiera de Colombia - SUPERFINANCIERA"; `licenseId: CC_40_BY_SA`; `provenance: official` [P].
- Endpoint real [P]: `https://www.datos.gov.co/resource/32sa-8pi3.json?$limit=3&$order=vigenciadesde DESC`
- Campos [P]: `valor`, `unidad` ("COP"), `vigenciadesde`, `vigenciahasta`.
- Histórico [P]: `$select=min(vigenciadesde),max(vigenciadesde),count(*)` devolvió **mín 1991-12-02, máx 2026-11-28, 8 395 filas**.
- Frecuencia: **un valor por periodo de vigencia, no por día calendario**. Fines de semana y festivos quedan dentro de un solo valor: `2026-11-28 → 2026-11-30: 3498,46` (sábado a lunes), `2026-11-26 → 2026-11-27: 3630,89`, `2026-11-25 → 2026-11-25: 3592,03` [P]. Unir por rango (`vigenciadesde <= d <= vigenciahasta`), no por igualdad de fecha.
- La fila del lunes 2026-11-30 ya estaba publicada ese mismo día [P]. La página de la FNC muestra "Tasa de cambio 3.497" [L] frente a 3 498,46 de datos.gov.co: diferencia de fuente o redondeo; decidir cuál es la oficial del tablero.
- Límites de Socrata sin token: [NV: cifra no verificada]; con una consulta diaria no es problema.
- Licencia: CC BY-SA 4.0, permite uso comercial con atribución y compartir igual para derivados. Ley 1581: no aplica.
- Respaldo: Banco de la República, `https://banrep.gov.co/es/como-consultar-datos-historicos-tasa-representativa-mercado-trm-nuevo-portal-estadisticas` (citado en `04`, no re-probado).

---

## (d) Precios de competencia (cooperativas y comercializadoras)

Resultado honesto: **no hallé una sola cooperativa que publique su precio de compra en formato estructurado y descargable**.

| Fuente | URL | Qué publica | Formato | Verificado |
|---|---|---|---|---|
| Precio base FNC por ciudad (Almacafé) | dentro del PDF (a.1) | Carga, kilo y arroba por 16 ciudades (el 2026-11-30: Armenia 2 130 500; Santa Marta 2 132 125) [L] | PDF | Sí |
| Cooperativa de Caficultores de los Andes (`cooperandes.com` redirige a `delosandescooperativa.com`) | `https://delosandescooperativa.com/caficultor#precios-del-dia` | Sección "Precios del día" con "Estándares de café" y "Historial de evolución"; precios "sujetos a cambios" [L] | HTML dinámico (Astro + JS). **No logré extraer ningún valor ni un endpoint**; su `robots.txt` dice `Disallow: /api/` [P] | La sección existe; **cifras no verificadas** |
| Cooperativa de Caficultores del Huila (Cadefihuila) | `https://cadefihuila.co` | Sin precio diario visible en la portada; "Punto De Comercialización" en `/PuntosComerzializacion`; términos en `/Politicas#terminos` [L] | Sitio Angular (JS) | No verificado |
| Almacafé | `https://www.almacafe.com.co` | No publica precio propio; "PRECIO DEL CAFÉ" enlaza al PDF de la FNC (`.../app/uploads/2019/10/precio_cafe.pdf`) [L] | PDF de la FNC | Sí |
| Cooperativas de Cauca, Nariño y otras de Antioquia; Expocafé | `https://www.expocafe.com.co` **no respondió** [P: código 000]; no hallé sitios oficiales con precios | n/d | n/d | **No verificado** |
| Boletín "Mercado de Café" semanal de la FNC | enlazado en `/wp/estadisticas-cafeteras/` [L] | Informe semanal | PDF | No lo abrí |

Evaluación de scraping:
- Los términos de la FNC (a.3) prohíben robots. Para Los Andes no encontré términos de uso, solo política de datos y cookies [L]; su `robots.txt` permite `/` y prohíbe `/api/` y `/admin/` [P].
- Páginas renderizadas por JS exigen navegador sin cabeza y se rompen con cada rediseño. Con menos de 10 usuarios y "competidores sin dato" (P-10), **no vale el costo**.
- Ley 1581: un precio de compra no es dato personal; solo aplicaría si se capturan nombres de personas.
- **Recomendación**: formulario de ingreso manual (fecha, competidor, precio, unidad, factor, fuente, quién lo reportó) con marca "desactualizado".

---

## (e) Noticias (español e inglés)

| Fuente | URL (probada) | Formato | Límites | Términos | Uso automatizado/comercial | Riesgo |
|---|---|---|---|---|---|---|
| **Google News RSS** | `https://news.google.com/rss/search?q=caf%C3%A9+precio+Colombia&hl=es-419&gl=CO&ceid=CO:es-419` [P: 200, XML] | RSS 2.0 | Sin límite documentado [NV] | `<copyright>` del propio feed [P]: "made available solely for the purpose of rendering Google News results within a personal feed reader for personal, non-commercial use. Any other use of the feed is expressly prohibited." | **Prohibido en la letra** fuera de uso personal | Medio-alto. Es el pipeline que el repo ya usa: documentar la tensión |
| **GDELT DOC 2.0** | `https://api.gdeltproject.org/api/v2/doc/doc?query=coffee colombia&mode=artlist&maxrecords=3&format=json` [P: 429, "Please limit requests to one every 5 seconds"] | JSON/CSV/RSS (artlist) | **1 petición cada 5 s** [P]; ventana móvil de 3 meses, histórico desde 2017; 65 idiomas traducidos [L, `https://blog.gdeltproject.org/gdelt-doc-2-0-api-debuts/`] | [L] `https://www.gdeltproject.org/about.html`: "available for unlimited and unrestricted use ... for any academic, commercial, or governmental use of any kind without fee."; exige "a citation to the GDELT Project and a link to this website" | **Sí**, con cita | Bajo (legal). Técnico: ruido y cuota |
| **NewsAPI (plan gratis)** | `https://newsapi.org/pricing` [L] | JSON | "100 requests per day"; "Articles have a 24 hour delay"; búsqueda hasta un mes atrás | "development and testing in a development environment only"; no sirve para staging ni producción | **No** | Descartada |
| **Agronegocios** | `https://www.agronegocios.co/rss` [P: 200, 21 ítems, el más reciente 2026-11-30 19:26 GMT, 3 menciones de café] | RSS | n/d | [NV] | [NV] | Medio |
| **Portafolio** | `https://www.portafolio.co/rss/economia.xml` [P: 200, 11 ítems, 0 menciones de café ese día] | RSS | n/d | [NV] | [NV] | Medio |
| **El Tiempo** | `https://www.eltiempo.com/rss/economia.xml` [P: 200, 11 ítems, 0 menciones] | RSS | n/d | [NV] | [NV] | Medio |
| **Valora Analitik** | `https://www.valoraanalitik.com/feed/` [P: 200, 50 ítems, 0 menciones] | RSS | n/d | [NV] | [NV] | Medio |
| **La República** | `https://www.larepublica.co/rss/economia.xml` [P: **404**] | n/d | n/d | n/d | n/d | Feed no hallado |
| **Daily Coffee News** | `https://dailycoffeenews.com/feed/` [P: 200, 10 ítems, 215 menciones] | RSS (inglés) | n/d | [NV] | [NV] | Medio |
| **Perfect Daily Grind** | `https://perfectdailygrind.com/feed/` [P: 200, 10 ítems, 924 menciones] | RSS (inglés) | n/d | [NV] | [NV] | Medio |
| **Reuters** | `https://feeds.reuters.com/reuters/businessNews` [P: sin respuesta] | n/d | n/d | n/d | n/d | Descartado |

Los RSS de medios traen solo los últimos 10 a 50 ítems: para acumular hay que consultar a diario. Evaluación de scraping: leer el RSS que el medio expone es el uso esperado; guardar y mostrar **titular, enlace y fecha** con atribución es lo prudente; copiar el texto completo puede infringir derechos de autor. Ley 1581: no extraer ni perfilar datos personales de personas mencionadas.

---

## (f) Estacionalidad y cosechas

### Colombia
- **Calendario de floración y cosecha de Cenicafé**: `https://publicaciones.cenicafe.org/index.php/calendario` [P: 200]. El número vigente es el de **2027, publicado el 2026-10-27**; PDF en `/index.php/calendario/issue/view/2475/556` y archivo de números previos [L]. Es PDF/flipbook para el registro en finca, no una API. Sin licencia visible; solo "Términos y condiciones de uso" y política de datos [L].
- Marco de Cenicafé (extracto de búsqueda; **documento no leído completo**): "período de floración de mayo a octubre (cosecha de primer semestre) y noviembre a abril (cosecha de segundo semestre)"; la cosecha llega unas 32 semanas después de la floración; cinco patrones regionales. Detalle por departamento en la Tabla 1 de `https://biblioteca.cenicafe.org/bitstream/10778/326/1/avt0411.pdf` [NV: no la abrí].
- Producción mensual en sacos de 60 kg: pestaña 8 del XLSX de la FNC (a.2) [P que existe; no extraje valores]. Permite **derivar** la estacionalidad con datos propios, sin depender de un calendario agronómico.
- Mitaca y cosecha principal por departamento: **no verificado**; usar la producción mensual como proxy.

### Brasil
- **Conab**: `https://www.gov.br/conab/pt-br/atuacao/informacoes-agropecuarias/safras/safra-de-cafe` [P: 200]. Boletines PDF 2026 del 1.er, 2.º y 3.er levantamiento (febrero, mayo, septiembre) [L, búsqueda], p. ej. `.../3o-levantamento-de-cafe-safra-2026/boletim-de-safras-cafe-set_26.pdf`. La prensa cita 67,6 millones de sacos para 2026 [L, resultado de buscador; no abrí el boletín]. Serie histórica descargable y licencia: **[NV]**.
- **CEPEA/ESALQ indicador arábica**: `https://www.cepea.org.br/br/indicador/cafe.aspx` [P: **403 Forbidden**, página anti-bot]. Descarga automatizada **no viable**; licencia no hallada [NV]. Descartar para el MVP.
- Ventanas brasileñas (cosecha y riesgo de helada): sin fuente verificada en esta sesión; dejar **A VALIDAR**.

---

## (g) Clima

| Fuente | URL (probada) | Formato | Frecuencia / histórico | Límites | Licencia/términos | Uso comercial | Riesgo |
|---|---|---|---|---|---|---|---|
| **IDEAM en datos.gov.co** | Temperatura `https://www.datos.gov.co/resource/sbwg-7ju4.json` [P]; precipitación `https://www.datos.gov.co/resource/s54a-sgyg.json` [P: último registro `fechaobservacion` 2026-11-29T23:59, estación "ESCUELA LA UNION", mm] | JSON Socrata | Por estación y sensor; temperatura desde **2001-01-01** hasta **2026-11-29** [P] | Socrata por IP [NV: cifra] | **CC BY-SA 4.0**, atribución a IDEAM [P: `licenseId`] | **Sí**, con atribución y compartir igual | Bajo. Hay datasets duplicados (`ksew-j3zj`, `m84s-22dd`, `uwim-sqxg`); elegir estaciones cafeteras |
| **NOAA ONI (El Niño/La Niña)** | `https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt` [P: 200, desde 1950; última fila ASO 2026 = 2,46] | Texto | Mensual (trimestres móviles) | Ninguno técnico | **[NV]** (no leí aviso) | [NV] | Bajo |
| **Open-Meteo** | `https://api.open-meteo.com/v1/forecast?latitude=2.9&longitude=-75.3&daily=precipitation_sum&forecast_days=2` [P: 200]; `https://archive-api.open-meteo.com/v1/archive?...` [P: 200]; una petición posterior dio `{"error":true,"reason":"The service is overloaded"}` [P] | JSON | Pronóstico e histórico (2020-01-01 probado) | [L] "Less than 10'000 API calls per day, 5'000 per hour and 600 per minute" | [L] `https://open-meteo.com/en/terms`: "You may only use the free API services for non-commercial purposes."; datos "CC-BY 4.0"; uso comercial exige suscripción | **No** en el plan gratuito | Medio. Técnicamente la mejor, **legalmente no para una comercializadora** |
| **NASA POWER** | `https://power.larc.nasa.gov/api/temporal/daily/point?parameters=PRECTOTCORR&community=AG&longitude=-75.5&latitude=5.07&start=20261120&end=20261128&format=JSON` [P: 200] | JSON | Diario; **rezago ~3 días** (27 y 28 de nov = `-999.0`) [P] | Solo se menciona el código 429 [L] | **[NV]**: la página no declara licencia ni uso comercial | [NV] | Medio; tratar `-999` como sin dato |
| **IDEAM pronósticos y alertas** `http://www.pronosticosyalertas.gov.co` | [P: sin respuesta] | n/d | n/d | n/d | n/d | n/d | Fuera de alcance |

Ley 1581: no aplica (variables físicas).

---

## Tabla de decisión (MVP de costo cero)

| Dato | Fuente recomendada MVP | Cómo | Plan B | Pendiente / riesgo principal |
|---|---|---|---|---|
| **Precio interno FNC (actual)** | PDF diario `.../precio_cafe.pdf` (a.1) | Descarga diaria y parseo de la tabla (FR 94 por defecto) | Ingreso manual diario de un valor | Términos FNC prohíben robots y uso comercial: **pedir permiso escrito**; la URL puede cambiar |
| **Precio interno FNC (histórico)** | XLSX oficial, hoja "1. Precio Interno Diario", 2003-01-02 a 2026-11-29 (a.2) | Carga única y refresco mensual | Informes mensuales PDF | Mismo permiso; URL mensual; fines de semana rellenados |
| **Contrato C (actual)** | **Cierre KC que publica la FNC** en el mismo PDF (a.1) | Misma descarga; guardar fecha y valor | Ingreso manual desde la página de la FNC | Cierre contra intradía (268,20 contra 267,80 de Yahoo) |
| **Contrato C (histórico diario)** | **Sin fuente gratuita con licencia limpia.** Acumular desde el día 1 el cierre de la FNC | Persistir cada día | Yahoo `KC=F` (2000 a hoy) **solo** para backfill interno de investigación; mensual de FRED/Pink Sheet como ancla | Backtest de largo plazo limitado; decisión del cliente sobre Yahoo |
| **Contrato C (mensual de contexto)** | FRED `PCOFFOTMUSDM` | CSV mensual | Pink Sheet "Coffee, Arabica"; Alpha Vantage `COFFEE` (25 peticiones/día) | Rezago ~2 meses; cita obligatoria; Pink Sheet con términos no comerciales |
| **TRM** | datos.gov.co `32sa-8pi3` (c) | SoQL por rango de vigencia | Banco de la República | Atribución a la Superfinanciera (CC BY-SA) |
| **Competencia** | **Ingreso manual** (formulario) + precio FNC por ciudad (Almacafé) | Plantilla con fuente y fecha | Los Andes "Precios del día" si se confirma la extracción | Ninguna cooperativa con dato estructurado verificado |
| **Noticias** | **GDELT DOC 2.0** (comercial con cita) + RSS de Agronegocios, Daily Coffee News y Perfect Daily Grind | ≥5 s entre peticiones; titular y enlace | Google News RSS (el repo ya lo usa) | Google News limita a uso personal no comercial; GDELT con ruido |
| **Posicionamiento de fondos (opcional)** | CFTC COT, API `6dca-aqww` | Semanal | `deafut.txt` | Licencia no leída; rezago de días |
| **Estacionalidad Colombia** | Producción mensual del XLSX FNC + calendario Cenicafé (PDF, carga manual) | Derivar patrón con datos propios | Tabla fija A VALIDAR | Calendario por departamento no verificado |
| **Estacionalidad Brasil** | Boletines Conab (PDF) | Lectura manual 4 veces al año | Tabla fija A VALIDAR | CEPEA bloquea (403); serie histórica de Conab sin verificar |
| **Clima** | IDEAM vía datos.gov.co (CC BY-SA) + NOAA ONI | SoQL por estación cafetera | NASA POWER (rezago, licencia NV) | Open-Meteo gratis **no** permite uso comercial |

## No verificado (consolidado)

- Términos de Stooq, Investing.com, TradingEconomics, Alpha Vantage (uso comercial), Barchart, Nasdaq Data Link (si hay KC gratis), NOAA ONI, NASA POWER y CFTC COT (licencias), y de los RSS de medios.
- Licencia y descarga de CEPEA (403) y serie histórica xlsx de Conab.
- Si el Pink Sheet es CC BY o solo no comercial: las páginas leídas se contradicen.
- Valor de la prima de referencia de la FNC; estabilidad de la URL del PDF (`/2026/03/`) y del XLSX (nombre mensual); hora exacta de publicación.
- Precios de cooperativas (Huila, Cauca, Nariño, Antioquia, Expocafé): ninguno extraído; `expocafe.com.co` no respondió.
- Cuotas de Socrata sin token; calendario de cosecha por departamento; cobertura de estaciones IDEAM en zonas cafeteras.
- Relación entre precio interno, TRM y KC para un proxy diario (no probada).
- Nada de esto es asesoría legal; los riesgos contractuales (FNC, Yahoo, Google News, Open-Meteo, Banco Mundial) los decide el cliente.
