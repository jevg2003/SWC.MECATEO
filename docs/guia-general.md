# Guía general de Smart Work Core

Para las personas que usan la herramienta en una comercializadora o cooperativa de café. La parte de instalación está en la [documentación técnica](./documentacion-tecnica.md).

Smart Work Core es una herramienta independiente: no tiene relación con las entidades que publican los datos.

## 1. Para qué sirve

Ayuda a responder cada día **cuánto se le puede pagar al caficultor**. Reúne el precio interno de la FNC, el contrato C de Nueva York, la TRM y las noticias del sector, y con los contratos, costos y márgenes de la empresa calcula un precio máximo pagable.

## 2. Ingreso y roles

El ingreso se hace con un código de un solo uso enviado al correo (Cloudflare Access). Además, un administrador debe dar de alta a la persona; si no, verá «Pendiente de alta».

| Rol | Qué ve |
|---|---|
| Administrador | Todo lo de su empresa, incluidos cálculo, contratos, costos y Configuración |
| Usuario | La banda de precio, el mercado, operaciones, competencia y avisos; no ve costos, márgenes ni Configuración |

El rol es por empresa. Se recomienda tener al menos dos administradores.

## 3. Primeros pasos del administrador

1. Crear o seleccionar la empresa. Solo el operador de la plataforma puede crear empresas.
2. En **Configuración > Usuarios**, invitar a las personas y asignar su rol. Su correo también debe estar autorizado en Cloudflare Access.
3. En **Precio máximo > Costos**, cargar la estructura de costos y el margen mínimo.
4. En **Precio máximo > Contratos**, registrar los contratos de venta.
5. En **Configuración > Reglas y preferencias**, revisar los parámetros.
6. En **Configuración > Fuentes**, comprobar que los datos estén al día.

## 4. Pantallas

### Precio máximo
Es la página de entrada. La persona puede escribir el precio que piensa pagar (pesos por carga de 125 kg) y compararlo con la banda:

- **Verde:** su precio está por debajo de la banda.
- **Amarillo:** su precio está en el límite.
- **Rojo:** su precio supera la referencia.

La banda del día se publica los días hábiles después de las 5:00 p. m. (hora de Bogotá). El administrador ve además las pestañas **Cálculo**, **Contratos** y **Costos**.

### Mercado
Muestra los tres precios del negocio y las alertas (pestaña **Gráfico**), su **Histórico** y la **Estacionalidad**. Cada dato indica fecha y fuente. Si aparece «Desactualizado», confirme el valor antes de usarlo.

### Operaciones
Registro de compras y ventas. Permite:

- Registrar una operación o anularla indicando el motivo.
- Importar un archivo `.xlsx` o `.csv` (máximo 5.000 filas y 5 MB): descargar la plantilla, pedir la vista previa, revisar los errores e importar las filas válidas.
- Comparar los precios propios con la FNC y la competencia por período y tipo de café (sin ajuste por factor de rendimiento).

### Competencia
Precios a los que compran otros compradores de la zona, con fecha y fuente. El administrador agrega los competidores.

### Avisos y noticias
Cambios del entorno del café que pueden afectar los precios, con la regla que activó cada aviso y su evidencia, y titulares de medios.

### Asistente
Panel lateral para preguntar sobre la información de la aplicación. Puede proponer registros, que solo se guardan si una persona los aplica. Necesita una clave de IA configurada.

### Configuración (solo administrador)
Reglas y preferencias, usuarios, documentos que consulta el asistente, fuentes de datos e información del sistema.

## 5. Rutina diaria sugerida

1. Revisar en **Mercado** que los datos sean del día.
2. Cargar los precios que no hayan llegado solos (lo hace el operador de la plataforma).
3. Consultar **Precio máximo** antes de negociar.
4. Registrar las compras y ventas.
5. Revisar los avisos nuevos.

## 6. Precauciones

- El precio calculado apoya la decisión; no la reemplaza. Verifique los datos antes de comprar.
- Las respuestas del asistente deben revisarse. Sus preguntas y los datos que consulta (precios, operaciones y, si es administrador, costos) se envían al proveedor de IA configurado.
- No comparta códigos de acceso ni claves.

## 7. Problemas frecuentes

| Mensaje o situación | Qué hacer |
|---|---|
| «Pendiente de alta» | Pedir al administrador que registre y active su correo en la empresa |
| «Sin precio de referencia hoy» | Si ya pasaron las 5:00 p. m. de un día hábil, avisar al administrador |
| «No hay precio viable» | Con los precios de hoy, comprar ese café no es viable |
| «Pendiente de configuración» | El administrador debe completar contratos, costos o margen |
| El asistente responde que no está configurado | Falta la clave del proveedor de IA |
