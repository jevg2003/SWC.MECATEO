# 08. Investigación de software existente para replicar y mejorar

Fecha de consulta de todo lo citado: 2026-11-30. Metadatos de repos tomados de `gh api repos/<repo>` el 2026-11-30 (licencia SPDX, estrellas, último push). No es asesoría legal: validar licencias con abogado antes de producción.

Leyenda: ADOPTAR (usar tal cual), ADAPTAR (usar con ajustes), INSPIRARSE (copiar ideas, no código), EVITAR.

## 1. Hallazgo central

1. No existe un repo open source maduro de "comercializadora de café, precio de compra y alertas". Las búsquedas en GitHub (`coffee traceability`, `coffee cooperative management`, `coffee price`, 2026-11-30) devuelven solo proyectos de 0 a 8 estrellas (ej. https://github.com/abelixir/coffee-cooperative-management-system, 0 estrellas). El valor está en componentes genéricos maduros y en producto comercial como referencia funcional. Lo propio (fórmulas del cliente, alertas con probabilidad) se construye.
2. El único sistema open source serio de trazabilidad de café encontrado es INATrace (AgStack, MPL-2.0).
3. Referencia comercial más cercana a una comercializadora: Agiblocks (CTRM de blandos). Cropster Origin cubre lotes y calidad, más orientado a tostadores.

## 2. Tabla comparativa por capacidad

| # | Capacidad | Candidato | Licencia (verificada) | Decisión |
|---|---|---|---|---|
| 1 | Gráficas de precios | TradingView Lightweight Charts | Apache-2.0 | ADOPTAR |
| 1 | BI como código | Evidence | MIT | INSPIRARSE |
| 1 | Tableros BI | Apache Superset | Apache-2.0 | EVITAR como módulo embebido (pesado); válido como herramienta interna |
| 1 | Tableros BI | Metabase | AGPL; carpeta `enterprise/` con licencia comercial | EVITAR embebido sin licencia comercial |
| 1 | Tableros | Grafana | AGPL-3.0 | EVITAR embebido o redistribuido; uso interno ok |
| 1 | Datos de mercado | OpenBB | v4 y anteriores AGPL-3.0; docs oficiales dicen v5 Apache-2.0 (conflicto entre fuentes) | INSPIRARSE (conectores); verificar versión y licencia |
| 2 | Trazabilidad | INATrace (agstack) | MPL-2.0 | ADAPTAR o INSPIRARSE (modelo de cadena de valor y compras a productor) |
| 2 | CTRM comercial | Agiblocks (Agiboo) | Propietario, precio a cotización | INSPIRARSE (muestras, cata, contratos, mark-to-market) |
| 2 | Calidad y lotes | Cropster Origin | Propietario, sin precio público hallado | INSPIRARSE |
| 2 | ERP | ERPNext | GPL-3.0 | EVITAR como base; inspirarse |
| 2 | ERP | Odoo | NOASSERTION en API de GitHub | EVITAR sin revisar licencia |
| 2 | Registro de finca | farmOS | GPL-2.0 | INSPIRARSE; no incrustar |
| 3 | Motor de fórmulas | json-logic-engine | MIT, push 2026-11-25 | ADAPTAR |
| 3 | Motor de fórmulas | expr-eval (silentmatt) | MIT, último push 2024-08-15 | INSPIRARSE (poco mantenido) |
| 3 | Motor de fórmulas | cel-js (marcbachmann) | MIT, push 2026-11-05 | ADAPTAR si se quiere CEL tipado |
| 4 | Pronóstico | statsforecast (Nixtla) | Apache-2.0 | ADOPTAR |
| 4 | Pronóstico | darts | Apache-2.0 | ADAPTAR |
| 4 | Estacionalidad | Prophet (meta) | MIT | ADAPTAR |
| 4 | Intervalos de predicción | MAPIE | BSD-3-Clause | ADOPTAR (intervalos conformales para "probabilidad") |
| 4 | Backtesting | vectorbt | Apache-2.0 + Commons Clause | EVITAR si se vende un servicio basado en él; uso interno ok |
| 4 | Backtesting | backtrader | GPL-3.0, último push 2024-08-19 | EVITAR |
| 4 | Backtesting | QuantConnect Lean | Apache-2.0 | INSPIRARSE (motor de trading, sobredimensionado) |
| 5 | Excel | SheetJS (sheetjs/sheetjs) | Apache-2.0, repo con último push 2024-04-18 | ADAPTAR con cautela (ver No verificado) |
| 5 | Excel | exceljs | MIT, último push 2025-01-21 | ADOPTAR vigilando mantenimiento |
| 5 | CSV | PapaParse | MIT, push 2026-11-12 | ADOPTAR |
| 5 | Importador con vista previa | react-spreadsheet-import | MIT, push 2026-02-23 | INSPIRARSE o ADAPTAR |
| 6 | Permisos y campos | CASL (stalniy/casl) | MIT | ADOPTAR |
| 6 | Autorización | node-casbin | Apache-2.0 | ADAPTAR (más general que lo necesario) |
| 6 | Autorización | Cerbos | Apache-2.0 | INSPIRARSE (servicio aparte, excesivo con 2 roles) |
| 6 | Filas en BD | Postgres RLS / Supabase | Apache-2.0 (Supabase) | ADOPTAR RLS para filas; la RLS no oculta columnas, usar vistas o permisos por columna |

## 3. Notas por capacidad

1. Precios y gráficas. Lightweight Charts resuelve velas, líneas y marcadores; los marcadores sirven para noticias ancladas en fecha. El precio interno de la Federación depende de bolsa ICE contrato C, tasa de cambio y diferencial de Café de Colombia (informes FNC, https://federaciondecafeteros.org/app/uploads/2026/03/precio_cafe.pdf, consultado 2026-11-30).
2. CTRM y compras. Agiblocks documenta módulo de muestras con cata y gradación de café (https://agiboo.com/coffee-sampling-evaluation-of-coffees-flavor, consultado 2026-11-30; afirmación del vendor). Cropster Origin lista inventario verde, trazabilidad de lotes y control de calidad (https://www.cropster.com/products/origin/, consultado 2026-11-30); sin precio público. Farmforce es suscripción con base de agricultores, GPS y trazabilidad (https://agritechobservatory.review.fao.org/fr/farmforce, consultado 2026-11-30).
3. Fórmulas. Un motor sin `eval` es obligatorio; JSON Logic y CEL son sandbox por diseño. Mejora a replicar: versionar cada fórmula y guardar inputs y resultado por cálculo (auditoría).
4. Alertas con probabilidad. Statsforecast o Prophet más MAPIE da intervalos con cobertura. El backtest en producción puede hacerse con validación de ventana móvil (cross-validation de statsforecast o darts) sin vectorbt. Presentar probabilidades como estimaciones con cobertura medida.
5. Excel. Patrón: parsear en servidor, validar con esquema, devolver errores por celda, confirmar en segundo paso. react-spreadsheet-import implementa ese flujo en cliente.
6. RBAC. Ocultar campos sensibles en la capa de servicio o en la BD, nunca solo en la UI. CASL ofrece filtrado por campos permitidos (conocimiento de la API, no probado aquí).

## 4. Entidades en Colombia y LatAm (lo verificado)

| Entidad | Qué se encontró | Fuente (consultada 2026-11-30) |
|---|---|---|
| Federación Nacional de Cafeteros | Publica precio interno diario y garantía de compra; portal Sinigán sobre SAP; plataforma UMBRAL para calidad, análisis y trazabilidad | https://www.colombia.com/tecnologia/actualidad/sdi/68470/plataforma-sap-soporta-a-la-federacion-nacional-de-cafeteros ; https://www.contextoganadero.com/agricultura/nueva-plataforma-web-para-agilizar-procesos-tendran-los-cafeteros |
| Expocafé (24 cooperativas, 16 departamentos) | Compra a precio ligado a bolsa NY más prima de calidad, con trazabilidad | https://www.agronegocios.co/agricultura/asi-garantiza-el-modelo-cooperativo-colombiano-la-compra-del-cafe-durante-todo-el-ano-4267684 |
| iFinca (Antioquia) | Plataforma citada para precios y transparencia; solo vista en resultado de búsqueda | https://www.portafolio.co/economia/productores-recibirian-ganancias-de-la-app-del-cafe-532880 |
| Sucafina Farmer Connect / Cooxupé (Brasil) | Pagos y trazabilidad con blockchain (2019, estado actual desconocido) | https://sucafina.com/na/news/introducing-farmer-connect-coffee-transparency-through-blockchain-technology |

## 5. Los 10 repos más valiosos para estudiar

Datos al 2026-11-30.

1. agstack/inatrace-backend, https://github.com/agstack/inatrace-backend. MPL-2.0, 12 estrellas, push 2026-11-26. Trazabilidad con café; estudiar modelo de compras a productor. MPL-2.0 permite uso comercial; los cambios a archivos MPL deben publicarse.
2. stalniy/casl, https://github.com/stalniy/casl. MIT, 7123, push 2026-11-30.
3. tradingview/lightweight-charts, https://github.com/tradingview/lightweight-charts. Apache-2.0, 18038, push 2026-11-27.
4. json-logic/json-logic-engine, https://github.com/json-logic/json-logic-engine. MIT, 115, push 2026-11-25.
5. marcbachmann/cel-js, https://github.com/marcbachmann/cel-js. MIT, 220, push 2026-11-05.
6. Nixtla/statsforecast, https://github.com/Nixtla/statsforecast. Apache-2.0, 4993, push 2026-11-23.
7. scikit-learn-contrib/MAPIE, https://github.com/scikit-learn-contrib/MAPIE. BSD-3-Clause, 1707, push 2026-11-30.
8. meta/prophet, https://github.com/meta/prophet. MIT, 20513, push 2026-11-24.
9. UgnisSoftware/react-spreadsheet-import, https://github.com/UgnisSoftware/react-spreadsheet-import. MIT, 560, push 2026-02-23.
10. evidence-dev/evidence, https://github.com/evidence-dev/evidence. MIT, 7154, push 2026-11-29.

Menciones: mholt/PapaParse (MIT, 13607), exceljs/exceljs (MIT, 15531), unit8co/darts (Apache-2.0, 9603).

## 6. Riesgos de licencia

- AGPL: Grafana (https://github.com/grafana/grafana), Metabase fuera de `enterprise/`, OpenBB v4 y anteriores. Obliga a ofrecer el código si se ofrece como servicio con modificaciones.
- GPL: ERPNext (GPL-3.0), farmOS (GPL-2.0), backtrader (GPL-3.0).
- Commons Clause: vectorbt prohíbe vender productos cuyo valor derive sustancialmente del software (https://github.com/polakowo/vectorbt/blob/master/LICENSE.md).
- Metabase: tres vías para embeber (AGPL, licencia de embedding con logo, comercial), según https://metabase.com/license.

## 7. No verificado

- Precios de Cropster, Agiblocks, Farmforce y Metabase Cloud: no hallados públicamente.
- Cooperativa software, Coffee Management System, Agrotrace, Cherry, Siembra, Procafecol, Almacafé, Agrosavia y Cenicafé como herramientas de precios o alertas: las búsquedas no devolvieron fuentes. No se afirma que no existan.
- Una app de la Federación con alertas de precio: no confirmada. Nota de iFinca: solo snippet, sin abrir.
- Licencia exacta de Odoo y de OpenBB v5 (conflicto entre fuentes; docs oficiales indican Apache-2.0 para v5).
- Repos que no se encontraron con el nombre probado: google/cel-js, donmccurdy/expr-eval, repos de blockchain-coffee. OpenBB aparece en la API como https://github.com/openbq-org/OpenBB (posible renombre, no verificado).
- SheetJS: el repo de GitHub tiene último push 2024-04-18; no se verificó dónde se publica la versión vigente.
- No se probó código; el mantenimiento se infiere solo del último push.
