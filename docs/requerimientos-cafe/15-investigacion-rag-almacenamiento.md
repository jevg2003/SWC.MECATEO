# Asistente de IA con RAG y almacenamiento S3: investigación y recomendación

Fecha: 2026-11-30. **Todas las URL se consultaron el 2026-11-30.** Estrellas, fechas y licencias de GitHub salen de `gh api repos/<repo>`. Lo no confirmado está en la sección 6.

## 0. Resumen

1. **No montar almacenamiento S3 para el RAG.** A esta escala los archivos y los fragmentos caben en el Postgres actual.
2. **Vectores: pgvector en el mismo Postgres 17**, búsqueda exacta, sin índice HNSW.
3. **Reusar el asistente de `main`** (Vercel AI SDK, OpenAI con respaldo OpenRouter). Sin LlamaIndex ni LangChain.
4. **Embeddings locales** con transformers.js y `multilingual-e5-small`, sin servicio nuevo.
5. **El LLM de chat sigue siendo de pago** (o de un cupo gratuito). Lo gratis aquí es el almacenamiento, los vectores y los embeddings.

Dos decisiones previas que este pedido reabre y conviene confirmar:

- `11` DEC-18 dejó el asistente desactivado hasta comprobar el costo cero, y `12` DEC-28 decidió borrarlo del código (se recupera de git).
- El pedido habla de **varias empresas**; `09` fija **una sola** (P-03) y no se encontró tabla de empresa en `src/server/*/schema.ts`.

## 1. Almacenamiento compatible con S3

| Opción | Licencia | Estado | Imagen Docker | Plantilla Dokploy | Veredicto |
|---|---|---|---|---|---|
| MinIO (`minio/minio`) | AGPL-3.0 | **Archivado**, «no longer maintained»; último release `RELEASE.2025-10-15` | La API de Docker Hub responde 404 para `minio/minio` | `minio` usa el fork `pgsty/minio` | Descartado |
| Fork `pgsty/silo` | AGPL-3.0 | 4.872 estrellas; release 2026-11-12 | Fork de PGSTY | La de `minio` (`pgsty/minio:RELEASE.2026-06-18`) | Solo si se exige compatibilidad MinIO |
| Garage | AGPL-3.0 | 4.955 estrellas (espejo en GitHub); push 2026-11-30 | `dxflrs/garage:v2.6.0` | `garage`, `garage-with-ui` (fijan `v2.0.0`) | **Elegido si algún día hace falta** |
| SeaweedFS | Apache-2.0 | 36.333 estrellas; release 4.56 (2026-11-30) | `chrislusf/seaweedfs` | `seaweedfs` (`4.02`, 4 contenedores) | Más amplio de lo necesario; `weed mini` es para un nodo |
| RustFS | Apache-2.0 | 36.702 estrellas; release 1.0.7 (2026-11-26) | `rustfs/rustfs:1.0.7` (139 MB comprimida) | `rustfs` (usa `latest`) | Activo, pero 1.x reciente (juicio propio) |
| Versity Gateway | Apache-2.0 | 3.182 estrellas; push 2026-12-01 | `versity/versitygw` | `versitygw` (`v1.8.0`) | S3 sobre una carpeta; alternativa mínima |

Fuentes:

- MinIO: https://github.com/minio/minio (README). El README dice que la edición comunitaria se distribuye solo como código y ofrece «AIStor Free». Cronología (blog del autor del fork): consola de administración retirada en 2025-05, binarios e imágenes en 2025-10, modo mantenimiento en 2025-12, archivo en 2026: https://blog.vonng.com/en/db/minio-resurrect/ . Comprobación de imagen: https://hub.docker.com/v2/repositories/minio/minio
- https://github.com/pgsty/silo · https://github.com/deuxfleurs-org/garage · https://github.com/seaweedfs/seaweedfs · https://github.com/rustfs/rustfs · https://github.com/versity/versitygw
- Garage en un nodo (`--single-node`, `replication_factor = 1`, volúmenes propios): https://garagehq.deuxfleurs.fr/documentation/quick-start/ . La página advierte que sin redundancia no se debe usar en producción.
- Plantillas: https://github.com/Dokploy/templates/tree/canary/blueprints

**RAM:** no se obtuvo ninguna cifra oficial (sección 6).

**Cliente Node:** `@aws-sdk/client-s3` 3.1181.0, Apache-2.0 (https://www.npmjs.com/package/@aws-sdk/client-s3), con `endpoint` apuntando al servidor y `forcePathStyle: true`.

### ¿Hace falta almacenamiento de objetos?

No. Solo guardaría los **archivos originales** que se suban (PDF, XLSX, CSV de contratos, informes o importaciones). Ni los fragmentos, ni los vectores, ni las conversaciones van ahí. Con menos de 10 usuarios, una columna `bytea` con límite de tamaño cumple, entra en el mismo backup y usa los mismos permisos. Garage en el mismo VPS tampoco es una copia de seguridad: si cae el disco, cae todo.

Cuándo cambiar (supuesto, no medido): los originales superan unos pocos GB y los backups de Postgres se vuelven lentos. Los backups de Dokploy necesitan un destino S3 (https://docs.dokploy.com/docs/core/databases); ese destino debe estar **fuera** del VPS (`12` ya prevé Cloudflare R2).

## 2. Base de vectores

**pgvector** (licencia tipo PostgreSQL, 23.882 estrellas, push 2026-11-30): https://github.com/pgvector/pgvector

- «By default, pgvector performs exact nearest neighbor search» (recall perfecto).
- Con índices aproximados, «filtering is applied after the index is scanned»: un filtro por empresa o rol puede devolver menos filas. Desde 0.8.0 existen los *iterative index scans*. **Sin índice, ese problema no existe.**

**Qdrant** (Apache-2.0, 35.806 estrellas, https://github.com/qdrant/qdrant): otro servicio, otro backup y permisos duplicados. No se justifica con miles de fragmentos.

### Cambiar el Postgres de Dokploy sin romperlo

Dokploy permite «Custom Docker Image» en la pestaña Advanced de la base (https://docs.dokploy.com/docs/core/databases).

**Riesgo real:** `postgres:17` hoy es **trixie** (https://github.com/docker-library/official-images/blob/master/library/postgres), pero `pgvector/pgvector:pg17` apunta a **bookworm** (mismo digest que `pg17-bookworm`; https://hub.docker.com/r/pgvector/pgvector/tags). Cambiar de Debian puede cambiar las reglas de ordenamiento y dañar índices de texto (https://www.postgresql.org/docs/17/sql-altercollation.html).

Por eso se usa una etiqueta fija y con la **misma versión de Debian**, por ejemplo `pgvector/pgvector:0.8.7-pg17-trixie`.

Pasos:

1. Dentro del contenedor actual: `cat /etc/os-release`, y `SHOW server_version;`. Elegir `-trixie` o `-bookworm` según salga; la versión menor nueva no debe ser anterior a la actual.
2. `pg_dump -Fc` y **restaurar en un contenedor de prueba** con la imagen nueva.
3. Cambiar la imagen en Dokploy y redesplegar (hay un corte breve). Mismo volumen, mismo Postgres 17.
4. `CREATE EXTENSION IF NOT EXISTS vector;` en una migración (comprobar que el rol de la app tenga permiso).
5. Si aparece *collation version mismatch*: `REINDEX DATABASE` y después `ALTER DATABASE ... REFRESH COLLATION VERSION`.

El VPS es **compartido**: confirmar que la instancia de Postgres es solo de esta app antes de tocar la imagen. El `docker-compose.yml` local (y CI, si levanta Postgres) pasa a la misma etiqueta. El volumen local creado con `postgres:17` exige el mismo cuidado.

## 3. Framework y embeddings en TypeScript

| Pieza | Estado | Decisión |
|---|---|---|
| Vercel AI SDK (`ai`) | Apache-2.0, 7.0.186 en npm; `embed`, `embedMany`, `tool` | **Usar** |
| LlamaIndex.TS | MIT, **archivado** (último push 2026-03-11) | Descartado |
| LangChain.js | MIT, 18.379 estrellas, activo | Innecesario para este alcance |

Fuentes: https://ai-sdk.dev/docs/ai-sdk-core/embeddings · https://github.com/vercel/ai · https://github.com/run-llama/LlamaIndexTS · https://github.com/langchain-ai/langchainjs

Lo que ya existe en `main` y se recupera: `src/infrastructure/ai/model.ts` (OpenAI `gpt-4.1-mini`, respaldo OpenRouter), `handle-chat.ts` (límites de cuerpo, mensajes y pasos), `system-prompt.ts` (`wrapUntrusted`), `tools.ts`, `src/features/asistente/`, `src/app/api/chat/route.ts`. No se recupera tal cual: `handle-chat.ts` toma el perfil de empresa **del navegador** y no tiene roles. La búsqueda web debe revisarse porque la consulta sale a un tercero.

### Embeddings

| Opción | Costo | RAM | Observaciones |
|---|---|---|---|
| **transformers.js + `multilingual-e5-small` int8** | 0 | archivo de 118 MB; unos 300–600 MB en proceso (**estimación**) | 384 dimensiones, 512 tokens, MIT; exige prefijos `query:` y `passage:` |
| Ollama + `bge-m3` | 0 | descarga de 1,2 GB; unos 1,5–2 GB cargado (**estimación**) | 1024 dimensiones; otro servicio; imagen de unos 3,4 GB |
| OpenAI `text-embedding-3-small` | USD 0,02 por millón de tokens | 0 local | 1536 dimensiones; el texto sale a un tercero |
| OpenRouter, modelos `:free` (`nvidia/nemotron-3-embed-1b:free`) | 0 | 0 local | Límites y uso de datos sin verificar |

Fuentes: https://github.com/huggingface/transformers.js · https://huggingface.co/intfloat/multilingual-e5-small · https://huggingface.co/Xenova/multilingual-e5-small/tree/main/onnx · https://ollama.com/library/bge-m3 · https://huggingface.co/BAAI/bge-m3 · https://hub.docker.com/r/ollama/ollama/tags · https://docs.ollama.com/faq · https://developers.openai.com/api/docs/models/text-embedding-3-small · https://developers.openai.com/api/docs/guides/embeddings · https://openrouter.ai/api/v1/embeddings/models

Referencia con OpenAI (cálculo, volumen supuesto): 2.000 fragmentos de 500 tokens son 1 millón de tokens, es decir USD 0,02 una vez. Es barato, pero no es gratis y saca los documentos del servidor.

**Atención al Dockerfile:** la app usa `node:24-alpine` (`Dockerfile:5,21`) y transformers.js depende de `onnxruntime-node` 1.30.0. Se **cree** que sus binarios requieren glibc (no verificado); probar primero y, si falla, pasar a `node:24-slim`.

Si más adelante se quiere un servidor compatible con OpenAI, el AI SDK lo admite con `createOpenAICompatible(...).embeddingModel(id)`: https://ai-sdk.dev/providers/openai-compatible-providers

## 4. Proyectos de referencia

| Proyecto | Licencia | Estrellas | Último push | Para qué sirve |
|---|---|---|---|---|
| https://github.com/vercel/ai-sdk-rag-starter | sin licencia detectada | 280 | 2025-07-16 | Patrón de AI SDK para RAG. Leer, no copiar |
| https://github.com/supabase-community/chatgpt-your-files | sin licencia detectada | 518 | 2026-05-12 | RAG sobre pgvector con permisos por fila |
| https://github.com/Mintplex-Labs/anything-llm | MIT | 68.798 | 2026-11-24 | App completa aparte |
| https://github.com/infiniflow/ragflow | Apache-2.0 | 94.962 | 2026-11-30 | Motor RAG documental |
| https://github.com/onyx-dot-app/onyx | mixta (carpetas `ee` con licencia comercial) | 33.606 | 2026-12-01 | Plataforma completa |
| https://github.com/langgenius/dify | Apache modificada (restringe multiinquilino) | 162.177 | 2026-11-30 | Plataforma completa |
| https://github.com/open-webui/open-webui | licencia propia | 159.908 | 2026-12-01 | Interfaz de chat |
| https://github.com/timescale/pgai | PostgreSQL | 5.791 | 2026-05-27, **archivado** | No usar |

No conviene una plataforma completa (juicio propio, no se probaron): duplicaría login, empresas y roles, y la regla «USER nunca ve costos» quedaría fuera de la app.

## 5. Recomendación

### Arquitectura mínima

```
Usuario -> /api/chat (rol y empresa tomados del servidor)
            |-- herramientas SQL: precios, TRM, operaciones (salida por rol)
            |-- herramienta buscar_documentos -> pgvector en el mismo Postgres
            `-- LLM: OpenAI / OpenRouter (AI SDK)
Subida de documento (ADMIN) -> tabla document -> job pg-boss "rag.ingest"
```

Los **números** (precios, costos, márgenes) se consultan con herramientas tipadas, **no** con RAG. El RAG es solo para texto: documentos y noticias. Si no hay documentos que consultar, bastan las herramientas.

### Servicios nuevos en docker compose

Ninguno. Solo cambia la imagen de la base:

```yaml
services:
  db:
    image: pgvector/pgvector:0.8.7-pg17-trixie
```

Opcional, solo si se aprueba guardar objetos (esbozo no probado; requiere `garage.toml` con las rutas de los volúmenes):

```yaml
  storage:
    image: dxflrs/garage:v2.6.0
    command: /garage server --single-node --default-bucket
    environment:
      GARAGE_DEFAULT_ACCESS_KEY: ${S3_ACCESS_KEY_ID}
      GARAGE_DEFAULT_SECRET_KEY: ${S3_SECRET_ACCESS_KEY}
      GARAGE_DEFAULT_BUCKET: ${S3_BUCKET}
    ports: ["127.0.0.1:3900:3900"]
    volumes:
      - ./garage.toml:/etc/garage.toml:ro
      - garage-meta:/var/lib/garage/meta
      - garage-data:/var/lib/garage/data
volumes:
  garage-meta:
  garage-data:
```

### Variables de entorno

```
AI_PROVIDER=openai
AI_MODEL=
OPENAI_API_KEY=
AI_FALLBACK_PROVIDER=openrouter
AI_FALLBACK_MODEL=
OPENROUTER_API_KEY=
RAG_EMBEDDING_MODEL=Xenova/multilingual-e5-small
```

Los nombres de IA siguen `src/infrastructure/ai/model.ts` de `main`. La caché del modelo debe ir en un volumen persistente o dentro de la imagen. Solo si hay S3: `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`.

### Datos e ingesta

- `document(id, company_id, audience, title, mime, sha256, content bytea, status, created_by, created_at)`.
- `document_chunk(id, document_id ON DELETE CASCADE, company_id, audience, ordinal, text, embedding vector(384), model)`.
- `audience`: `ALL` o `ADMIN`. Por defecto **`ADMIN`**; publicar para todos es un acto explícito. Cambiarlo actualiza también los fragmentos en la misma transacción.
- Cola `rag.ingest` en `src/server/jobs/queues.ts`, con `retryLimit`, `retryBackoff`, su cola `.dead` y `singletonKey` por documento. Pasos: extraer texto (`unpdf` previsto en `12`; `read-excel-file` y `papaparse` ya instalados), trocear, `embedMany` o transformers.js por lotes pequeños, reemplazar los fragmentos en una transacción.
- El job comparte la CPU con la web: concurrencia 1.

### Filtrado por empresa y rol

```sql
SELECT id, text FROM document_chunk
WHERE company_id = $1
  AND ($2 = 'ADMIN' OR audience = 'ALL')
ORDER BY embedding <=> $3
LIMIT 6;
```

- `$1` y `$2` salen de la sesión (`app_user`), **nunca** del cuerpo de la petición ni de argumentos que escriba el modelo.
- Para USER, las herramientas de costos y márgenes **no se registran**; no basta con pedirlo en el prompt. La salida usa la misma lista blanca por rol de `defineEndpoint`.
- El historial que envía el navegador no es confiable: no debe poder inyectar resultados de herramientas.
- Prueba obligatoria: con dos empresas y un documento `ADMIN`, un USER nunca recibe ese texto ni datos de la otra empresa.
- Multiempresa exige antes `company_id` y pertenencia usuario–empresa en el esquema.

### Riesgos

1. Un documento con costos marcado como `ALL` se filtra a USER. El filtro no lee el contenido.
2. Todo lo recuperado se envía al proveedor del LLM. Hace falta aprobación y revisar su política de datos.
3. Inyección de instrucciones desde documentos: tratarlos como no confiables (`wrapUntrusted`) y usar herramientas solo de lectura.
4. Costo del chat: límite de gasto en el proveedor y de peticiones en la app.
5. Cambio de imagen de Postgres (sección 2) y RAM compartida del VPS (6,7 GB libres): fijar límite de memoria al contenedor.
6. Los PDF escaneados no tienen texto: sin OCR no se indexan.
7. Cambiar de modelo de embeddings obliga a reindexar todo.

## 6. Sin verificar

- RAM en reposo y bajo carga de Garage, SeaweedFS, RustFS, MinIO y Qdrant.
- Las cifras de RAM de transformers.js y Ollama son estimaciones, no mediciones en el VPS.
- Que `onnxruntime-node` falle en Alpine.
- Calidad de `e5-small` con documentos de café en español: probar con 20–30 preguntas reales.
- Estado de las imágenes de MinIO en Quay (la consulta anónima respondió 401).
- Hasta cuándo se publicarán imágenes bajo `pgsty/minio` (el repositorio ahora es `pgsty/silo`).
- Límites, precio del modelo de chat y política de datos de OpenAI y OpenRouter; si existe una clave vigente.
- Imagen, versión de Debian y distribución real del Postgres del VPS (no se consultó el servidor).
- Volumen y tipo de documentos a indexar: no están definidos.
