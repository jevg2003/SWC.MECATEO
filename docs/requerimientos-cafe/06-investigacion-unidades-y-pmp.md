# 06. Investigación: unidades de pago, factor de rendimiento, costos, diferenciales y PMP

Fecha de consulta de todas las fuentes: **2026-11-30**. Solo lectura del repo; no se modificó código.
Convención: **[V]** = leído en el documento original. **[R]** = visto solo en resumen de buscador o de la herramienta de lectura (no verificado en el original). **[D]** = derivado por aritmética a partir de datos [V]; no es dato oficial. **A VALIDAR** = sin fuente suficiente.
Contexto del repo: `01-requerimientos-reescritos.md` (RF-05, RF-08, P-04 a P-06) y `04-investigacion-tecnicas.md`.

---

## 1. Unidad y base de pago al productor; cómo se publica el precio interno

Fuente principal [V]: PDF diario de la FNC, hoja del 30-nov-2026: <https://federaciondecafeteros.org/app/uploads/2026/03/precio_cafe.pdf> (descargado y leído con pdftotext; las cifras de abajo salen de ahí).

- La FNC "ofrece a todos los cafeteros la garantía de compra, mediante la publicación de un precio base de mercado que se calcula de acuerdo con la cotización de cierre en la Bolsa de Nueva York del día, la tasa de cambio del día y el diferencial o prima de referencia para el café colombiano". Las bonificaciones de programas de cafés especiales se **adicionan** al precio interno de referencia (sin montos en la hoja).
- Unidad publicada: **COP por carga de 125 kg de pergamino seco, base factor de rendimiento (FR) 94**. Ese día: 2.130.000 COP/carga; contrato C: 268,20 USc/lb; pasilla contenida: 12.000 COP/kg.
- La hoja de Almacafé publica el mismo precio en carga, kilo y arroba por sucursal. Aritmética [D] comprobada en las 16 filas: **kilo = carga / 125**; **arroba = carga / 10** (arroba de 12,5 kg de pergamino). Ejemplo Armenia: 2.130.500 / 17.044 / 213.050.
- El precio varía por punto de entrega: Almacafé de 2.128.375 (Cúcuta) a 2.132.125 (Santa Marta) [V]. La página de la FNC (<https://federaciondecafeteros.org/public/>) dice que "este precio varía según distancia del punto de compra" y que las cooperativas cubren con cargo a ese precio los costos del servicio de acopio [R, resumen de la herramienta].
- **No hay fórmula explícita publicada.** Solo se publican los insumos (KC, TRM, diferencial); la prima de referencia y la prima por ubicación no aparecen como cifra en la hoja. Perfect Daily Grind (2021) cita a la FNC en el mismo sentido: <https://perfectdailygrind.com/es/2021/11/10/como-se-calcula-el-precio-minimo-para-el-cafe-en-paises-productores/> [R].
- Descuentos por taza en recibo Almacafé (COP por carga) [V]: Tipo I (químico, fenol, "stinker", moho) 88.000 en cualquier frecuencia; Tipo II (fermento, vinagre) 20.000 de 1/8 a 4/8 y 60.000 de 5/8 a 8/8; Tipo III (reposo) 20.000.

Implicación: la unidad natural de pago es **COP/carga de 125 kg de pergamino seco a un FR dado**; el kilo y la arroba son divisiones fijas.

## 2. Factor de rendimiento (FR)

**Definición** [V]. FR = kg de pergamino seco necesarios para obtener un saco de 70 kg de excelso (trillado). Cenicafé, método CERPER-2 (Avance Técnico 295; PDF leído localmente): "la masa de café pergamino seco que se requiere para obtener 70 kg de café trillado excelso". Menor FR = mejor calidad: <https://publicaciones.cenicafe.org/index.php/avances_tecnicos/article/download/295/356/332>.

**Cómo se mide.** Ese documento describe el método de una central de beneficio, no el de compra en punto. [V]: se analiza una muestra; se separan granos sanos, brocados y defectuosos; las masas se llevan a humedad de referencia con `m2 = m1 · (1−H1)/(1−H2)` con H2 = 0,11 (base húmeda; rango de trabajo 10 % a 12 %). La ecuación del FR lleva 70 en el numerador y 0,8 en el denominador (merma de 20 % en trilla) [V]; el PDF extraído deja ilegible qué masas entran, por lo que **no transcribo la ecuación completa (No verificado)**. El método de compra en Almacafé o cooperativa (tamaño de muestra, equipo) **no pude verificarlo**. Cenicafé menciona merma de 17 % a 20 % según variedad, humedad e impurezas [R]: <https://biblioteca.cenicafe.org/bitstream/10778/4346/1/cenbook-0026_30.pdf>.

**Valor base.** Es un parámetro con vigencia, no una constante:
- Hoja 30-nov-2026: base 94 [V].
- Vanguardia (21-mar-2024) [R]: la base subió de 88 a 94 desde el 1-abr-2024, con pasilla 6,14 kg y merma 19 %: <https://www.vanguardia.com/economia/nacional/precio-del-cafe-en-colombia-federacion-nacional-de-cafeteros-alza-el-factor-de-rendimiento-que-cambiara-GM8824109>. Agronegocios habla de un ajuste **a** 88, sin fecha verificada y en dirección opuesta [R]: <https://www.agronegocios.co/agricultura/consejos-del-profesor-yarumo-ajuste-al-factor-de-rendimiento-base-del-precio-de-publicacion-3656303>. Cenicafé AT-295 [V, nota al pie]: "hasta principio de 2016 la base estaba en 92,8 y posteriormente se cambió a 94. A partir de 2018 regresó a 92,8". Las fuentes se contradicen: **el catálogo debe guardar el FR base con fecha de vigencia y fuente.**

**Rangos publicados.** La FNC publica la tabla FR 88 a 100 (abajo) [V]. Un estudio de Cenicafé de 2025 sobre clasificación de cosecha reporta FR promedios por tratamiento de unos 88 a 112 [V, Tabla 2; <https://publicaciones.cenicafe.org/index.php/cenicafe/article/download/4980/5284/4000>].

**Tabla FNC 30-nov-2026, por carga de 125 kg** [V] (fragmento; completa en el PDF):

| FR | kg excelso | kg pasilla | Valor excelso | Valor pasilla | Total |
|---|---|---|---|---|---|
| 88 | 99,43 | 2,13 | 2.170.565 | 25.560 | 2.196.125 |
| 94 | 93,09 | 8,16 | 2.032.080 | 97.920 | 2.130.000 |
| 100 | 87,50 | 12,81 | 1.910.155 | 153.720 | 2.063.875 |

Reglas comprobadas aritméticamente [D] sobre las 13 filas:
- `kg_excelso = 125 × 70 / FR = 8750 / FR` (FR 88 da 99,43; FR 100 da 87,50).
- `Valor pasilla = kg_pasilla × 12.000` (exacto).
- `Valor excelso ≈ kg_excelso × 21.830 COP/kg` (diferencias de unos 30 COP/carga por redondeo).
- `Total = Valor excelso + Valor pasilla` (todas las filas).
- `kg_pasilla` **no tiene fórmula cerrada**: es dato de tabla (2,13 a 12,81).
- Merma implícita `125 − kg_excelso − kg_pasilla` [D]: 23,75 kg (19,0 %) en FR 94, pero 23,44 kg en FR 88 y 24,69 kg en FR 100. No es constante.
- La hoja dice "pasilla de 6,14 kg" para FR 94 y la tabla trae 8,16 kg. Se concilia [D]: 6,14 kg es por saco (94 kg de pergamino); 6,14 × 125/94 = 8,165 kg por carga.
- El precio **no** es proporcional al FR. La relación `Pcps = FRo/fr × Po` de Cenicafé AT-295 (ec. 5) daría para FR 88 unos 2,275 M por carga, frente a 2,196 M de la FNC. La FNC paga excelso y pasilla por separado, así que hay que modelar la tabla de la FNC y no esa proporción.

**Conversiones** (FR y TRM como parámetros):
- pergamino a excelso (kg): `kg_exc = kg_perg × 70 / FR`.
- El excelso es el verde exportable; la pasilla se valora aparte. Normas de excelso (malla 14/64 con tolerancia de 5 % entre 14/64 y 12/64; humedad máx. 12,5 %; hasta 24 defectos por 500 g, Resolución 2 de 2016 del Comité Nacional): solo en resúmenes [R], <https://incp.org.co/publicaciones/infoincp-publicaciones/impuestos/regimen-aduanero/2016/05/modificaciones-a-las-normas-del-cafe-para-incentivar-mas-su-exportacion/>. El texto oficial no se leyó: **No verificado.**
- kg a lb: 1 kg = 2,20462 lb (conversión física, la usa el doc 01).
- USc/lb a COP/kg de excelso: `(USc/lb)/100 × 2,20462 × TRM`. Con TRM 3.497: **77,0956 COP/kg por cada USc/lb** [D]. La TRM 3.497 la mostraba la página de la FNC ese día, no el PDF [R].
- Saco de 70 kg de excelso: base FNC [V]. Sacos de 60 kg del mercado internacional: **No verificado** en esta ronda.

## 3. Cómo calculan el precio de compra las comercializadoras

**Publicado**
1. **FNC (referencia de mercado)**: precio por carga FR 94 + tabla por FR + descuentos por taza + prima por ubicación (publicada con el precio mínimo, según PDG [R]). Los costos de acopio de la cooperativa salen **del mismo precio** ("las cooperativas de caficultores cubrirán sus costos relacionados con el servicio de acopio") [V].
2. **Fairtrade, guía Colombia v1 (24-mar-2025)** [V]: <https://www.fairtrade.net/content/dam/fairtrade/fairtrade-international/standards/small-scale-producer/coffee/Coffee%20Guidance%20Colombia%20FOB-Price-Deduction_SP.pdf>. Es lo más cercano a un desglose público FOB a productor. Exige en el contrato: humedad, rendimiento real (pergamino a oro y a oro exportable), lugar de entrega y servicios. Valores promedio de referencia en **USc/lb, tasa de agosto de 2023**; los valores mayores requieren prueba documental:

| Rubro | USc/lb |
|---|---|
| Transporte a planta (bodega OPP a planta) | 2 |
| Trillado | 3,15 |
| Marcación full / sencilla | 0,3 / 0,002 |
| Sacos tipo 7 / tipo 10 / Grainpro-Ecotact | 1,75 / 3 / 2,5 |
| Muestreo, análisis y envío de muestras | 2 |
| Transporte a puerto | 3 |
| Logística de exportación | 1,6 |
| Gastos financieros (bancarios, 4xmil, intereses) | 2,5 |
| Fondo cafetero (contribución) | 6 |
| Gastos y margen exportador | 5,3 |

   Muestra que los costos se pactan como **valores fijos en USc/lb** y que el margen del exportador es un rubro negociado.
3. **Contribución cafetera**: 6 USc por libra de café verde exportado [R]: <https://www.semana.com/economia/macroeconomia/articulo/cafeteros-pasan-la-pagina-de-tension-con-petro-y-preparan-inversiones-millonarias/202600/>. Coincide con el "Fondo cafetero = 6" de Fairtrade [V]. Recae en la exportación, no en la compra al productor [R, parcial]. Una fuente (Forbes) y los informes de la FNC discrepan sobre el aporte al FEPCafé (0,5 vs 5 USc/lb): no usar sin confirmar.
4. **Retención en la fuente** [R]: Boletín Cafetero 21 de la FNC (jun-2026): 0,5 % para pergamino o cereza, solo si la compra supera 160 UVT (UVT 2026 = 52.374; unos 8,38 M COP): <https://federaciondecafeteros.org/wp-content/uploads/2026/06/Boletin-Cafetero-21.pdf>. Un decreto de 2025 (572) estuvo suspendido y el boletín dice que se revocó la suspensión el 3-jun-2026. **No verificado en el original; confirmar con contador.**
5. **Cenicafé CERPER-2** [V]: ejemplo de pago en una central: precio del pergamino con bonificación o castigo por FR, valor de la pasilla, y un **descuento por costo de operación de la Central en $/kg de pergamino**. El costo es un valor fijo por kg.

**No encontrado (No verificado)**: políticas de compra de cooperativas de Huila, Nariño o Cauca (solo vi que Coocentral compra y entrega a la FNC [R]); fórmulas internas de exportadoras privadas; fletes y comisiones locales vigentes; descuentos publicados por humedad o impurezas en compra (en CERPER-2 la humedad solo corrige masa). La guía Fairtrade es la única tabla pública de costos.

## 4. Diferenciales y primas

- **Contrato C (ICE)** [V]: 37.500 lb; cotización en centavos con dos decimales; variación mínima 0,05 c/lb = 18,75 USD por contrato; entrega física. Colombia, Costa Rica y Kenya con "1000 point premium"; México, Honduras, Perú, etc. a la par. La página no define "point"; con la convención habitual (1 punto = 0,01 c/lb) serían 10 c/lb, pero **eso no está en la página: A VALIDAR**. Fuente: <https://www.ice.com/products/15/Coffee-C-Futures/specifications>. ICE dejó de listar vencimientos posteriores a marzo de 2028 y hay un contrato "Metric" nuevo [R]; el modelo no debe fijar el símbolo del contrato.
- **Diferencial de Colombia (prima FNC)** [R]: informe mensual FNC de feb-2026: 26,3 USc/lb (fuente Volcafé, índice 6-2). Bloomberg Línea: de 15 a 62 USc/lb entre enero y junio de 2026 y entre 51 y 96 en la primera semana de julio: <https://www.bloomberglinea.com/latinoamerica/colombia/prima-por-calidad-blinda-al-cafe-colombiano-del-desplome-de-precios-pero-vienen-nuevos-desafios/>. Es volátil: **dato de entrada diario o por contrato, nunca constante**. Refleja calidad y disponibilidad.
- **FOT vs FOB** [R, Daily Coffee News 2020, <https://dailycoffeenews.com/2020/05/20/more-into-coffee-than-international-shipping-heres-a-guide-to-fob-for-you>]: FOB cubre hasta cargar en el barco; FOT, solo hasta el camión rumbo al puerto (el comprador paga el resto). El precio al productor sería 70 % a 80 % del FOB en Latinoamérica [R, PDG 2020]. No encontré un diferencial FOT oficial.
- **Colombian Milds** [R]: grupo del ICO; un informe ICO cita el diferencial Milds vs naturales brasileños en 9,54 USc/lb (fecha no verificada). No confundirlo con el diferencial pactado en un contrato.
- **Cafés especiales / SCA**: 80 puntos como umbral de especialidad en el formulario 2004; la SCA adoptó en nov-2024 el Coffee Value Assessment, que reemplaza esa escala y no tiene puntaje total [R]: <https://royalcoffee.com/scoring-specialty-coffee-what-do-the-numbers-mean/>. **No encontré** tabla pública de sobreprecio por puntaje en Colombia; la FNC solo menciona "bonificaciones" sin montos [V]. Cada contrato de especial trae su diferencial: A VALIDAR por contrato.
- Unidad: el doc 01 supone USc/lb. PDG (2021) dice "400 puntos = 40 centavos", que contradice la convención de puntos [R]. Registrar la unidad por contrato.

## 5. Ejemplo numérico de PMP (solo datos citados; lo demás, símbolos)

Entradas del 30-nov-2026: B = 268,20 USc/lb [V]; TRM = 3.497 [R]; FR = 94 [V]; pasilla 12.000 COP/kg [V]; tabla FR 94: 93,09 kg de excelso y 8,16 kg de pasilla por carga [V].

**Paso 1. Valor de venta por kg de excelso** (contrato internacional): `PV_exc = (B + D)/100 × 2,20462 × TRM = (268,20 + D) × 77,0956`
= **20.677,0 + 77,0956 × D** COP/kg de excelso.
D (diferencial del contrato) queda como símbolo hasta que se pacte. Las cifras de la prima FNC (26,3 en feb-2026; 15 a 96 en 2026) son la prima de referencia del café colombiano, no el D de un contrato.

**Paso 2. Excelso por carga**: 125 × 70 / 94 = 93,0851 kg (la tabla FNC da 93,09).
Ingreso por excelso = 93,0851 × (20.677,0 + 77,0956 × D) = **1.924.723 + 7.176,4 × D** COP/carga.

**Paso 3. Pasilla**: 8,16 × 12.000 = **97.920** COP/carga a precio FNC. El valor real de reventa de la empresa es **A VALIDAR**.

**Paso 4. Costos.** Referencia Fairtrade (tasa agosto 2023, no vigente): transporte a planta 2 + trillado 3,15 + saco tipo 7 1,75 + muestreo 2 + transporte a puerto 3 + logística 1,6 + financieros 2,5 + fondo cafetero 6 + gastos y margen exportador 5,3 = **27,3 USc/lb**. Se usan solo como ilustración; los rubros y valores del cliente reemplazan estos: **A VALIDAR**.
27,3 × 77,0956 = 2.104,7 COP/kg de excelso; × 93,0851 = **195.917 COP/carga**.

**Paso 5. PMP por carga**, con margen mínimo M (símbolo; **A VALIDAR** si es fijo o porcentaje y sobre qué base):

`PMP_carga = (1.924.723 + 7.176,4 × D) + 97.920 − 195.917 − M = 1.826.726 + 7.176,4 × D − M`

`PMP_kg_perg = PMP_carga / 125 = 14.613,8 + 57,41 × D − M/125`

Lectura: a FR 94 y TRM 3.497, cada USc/lb de diferencial suma **57,4 COP por kg de pergamino** (7.176 por carga).

Contraste con la FNC [D]: 2.130.000 / 125 = 17.040 COP/kg. El valor de excelso de la FNC (≈21.830 COP/kg) equivale a 283,2 USc/lb a TRM 3.497, unos **15 USc/lb por encima de KC**, ya netos de lo que la FNC descuente por costos y contribución. No se puede reconciliar con su prima porque la prima no se publica: no verificado.

Venta nacional: `PV = precio FNC del día ± ajuste`. Para el FR del lote se usa la tabla FNC (sección 2), no la proporción lineal.

## 6. Propuesta de modelo de datos (variantes cerradas)

Principio: **todo parámetro que cambia (FR base, TRM, bolsa, diferencial, tablas) es dato con vigencia y fuente**; la fórmula es una **variante de un enum cerrado**, no texto libre (RNF-08 y RNF-13 del doc 01).

```text
unidad
  codigo            kg | lb | carga_125 | arroba_12_5 | saco_70_exc | saco_60 (A VALIDAR)
  kg_por_unidad     decimal > 0          -- carga=125, arroba=12.5, saco_70=70, lb=1/2.20462
  base_producto     pergamino | excelso | ninguna

producto_cafe       (por empresa)
  id, nombre, tipo: pergamino_seco | excelso | especial | pasilla
  unidad_base       -> unidad.codigo
  puntaje_taza      decimal 0..100 NULL   -- solo 'especial'
  escala_taza       texto NULL            -- A VALIDAR (SCA reemplazó el puntaje en 2024)
  activo

parametro_rendimiento     -- historial inmutable (la base cambió: 92,8 / 94 / 88 según fuente)
  id, fr_base, vigente_desde, vigente_hasta NULL, fuente, fecha_consulta

tabla_rendimiento         -- una fila por FR entero (88..100), vigente_desde de la hoja FNC
  fr, kg_excelso_por_carga, kg_pasilla_por_carga, precio_pasilla_kg, vigente_desde, fuente
  -- control: kg_excelso_por_carga debe coincidir con 8750/FR
  -- kg_pasilla es dato de tabla (sin fórmula)

conversion                -- variantes cerradas
  id, de_producto, a_producto, tipo, params (validado por tipo), vigente_desde
  tipo:
    MASA_FIJA             a = x * k                         (carga->kg, arroba->kg, kg->lb)
    PERG_A_EXCELSO_FR     kg_exc = kg_perg * 70 / FR        params: fr_fuente = LOTE | BASE
    PERG_A_PASILLA_TABLA  kg_pas = lookup(tabla_rendimiento, FR)   (sin interpolar)
    USC_LB_A_COP_KG       cop_kg = usc_lb / 100 * 2.20462 * TRM

precio_insumo             -- series con unidad, fecha y fuente (RF-01)
  codigo: KC_FRONT | TRM | FNC_CARGA_FR94 | PRIMA_REF_FNC
  fecha, valor, unidad, fuente, desactualizado

contrato
  id, tipo_venta: INTERNACIONAL | NACIONAL
  formula_venta -> enum abajo
  diferencial: valor, unidad (USC_LB), referencia: FOT | FOB
  fr_fuente, vigencia

formula_venta             -- enum cerrado
  INTL_BOLSA_MAS_DIF      PV_usc_lb = KC + D ; luego USC_LB_A_COP_KG
  NAC_FNC_DIA             PV = precio_FNC_carga(FR_base) + ajuste ; ajuste: FIJO_COP_CARGA | PCT
  NAC_FNC_TABLA_FR        PV = total de tabla_FNC para el FR del lote

costo_margen              -- una fila por rubro, con orden de aplicación
  contrato_id, rubro: TRANSPORTE | TRILLA | COMISION | FLETE | FINANCIERO | CONTRIBUCION | OTRO
  modo FIJO:        valor, moneda (COP | USD), unidad_base (KG_PERG | CARGA | KG_EXC | USC_LB_EXC)
  modo PORCENTAJE:  valor_pct, base: PV | PV_MENOS_COSTOS_FIJOS | COSTO_TOTAL | PRECIO_COMPRA
  es_margen_minimo

pmp_resultado             -- RNF-08: guarda entradas y versiones
  contrato_id, fecha, kc, trm, diferencial, fr, version_formula, version_tabla,
  pv, costos_total, margen, pmp_carga, pmp_kg_perg, viable
```

**Orden de cálculo fijo** (todo en COP por carga a un FR dado; luego se presenta en COP/kg y COP/carga):
1. `PV` según `formula_venta`, por `kg_excelso(FR)`.
2. `ingreso_pasilla` (variante: PRECIO_FNC | PRECIO_PROPIO | CERO).
3. Costos FIJOS, convertidos con `conversion`.
4. Costos PORCENTAJE según su `base` (siempre explícita).
5. Margen. Sobre PV: `PMP = PV + ingreso_pasilla − C_total − m × PV`. Sobre PRECIO_COMPRA (circular, se despeja): `PMP = (PV + ingreso_pasilla − C_total) / (1 + m)`.
6. PMP negativo se muestra "no viable" (regla ya definida en el doc 01).

## Resumen de lo no verificado

- Fórmula oficial del precio interno de la FNC y valor numérico de su prima por ubicación: no publicados.
- Método exacto de muestra de la FNC o Almacafé para medir el FR en compra; ecuación completa de Cenicafé (PDF no legible).
- Políticas de compra de cooperativas de Huila, Nariño y Cauca; fletes y comisiones locales vigentes; descuentos por humedad en compra.
- Retención en la fuente (0,5 %, 160 UVT), norma de calidad del excelso, contribución cafetera y TRM 3.497: vistos en resúmenes, no en el texto original.
- Qué es un "point" en la página de ICE y cuánto vale el premio de Colombia en c/lb; el diferencial del contrato real del cliente.
- Tabla de bonos por puntaje de taza y la escala que usará el cliente.
- Los costos Fairtrade son referencia de agosto de 2023, no vigentes.
