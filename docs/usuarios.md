# Usuarios y roles

La identidad la da Cloudflare Access (código de un solo uso por correo). La autorización la da la tabla `app_user` de la aplicación (DEC-11, DEC-29). Quien pasa Access pero no está en la tabla, o está inactivo, recibe 403 «Pendiente de alta» y ningún dato.

| Rol | Puede |
|---|---|
| `ADMIN` | Todo, incluido cargar el precio diario FNC. |
| `USER` | Ver el tablero. Con `loads_daily_price = true` también carga el precio diario FNC (formulario de `/mercado`). |

Regla: siempre debe quedar al menos un `ADMIN` activo. Se recomiendan dos.

## Primer arranque

Ponga uno o dos correos en `BOOTSTRAP_ADMIN_EMAILS` (separados por coma). En la primera petición, la aplicación los crea como `ADMIN` **solo si la tabla no tiene ningún `ADMIN`**, activo o inactivo. Si ya existe uno, la variable no hace nada y se puede quitar.

## Dar de alta un usuario

Son dos pasos y los dos hacen falta:

1. Agregar el correo a la política de la aplicación en Cloudflare Access (Zero Trust > Access > Applications > la app > Policies).
2. Crear el usuario en la base de datos (conexión a Postgres de Dokploy o local, `psql "$DATABASE_URL"`):

```sql
-- Usuario que solo consulta
INSERT INTO app_user (email, role) VALUES ('persona@empresa.co', 'USER');

-- Usuario que además carga el precio diario FNC
INSERT INTO app_user (email, role, loads_daily_price) VALUES ('carga@empresa.co', 'USER', true);

-- Administrador
INSERT INTO app_user (email, role) VALUES ('admin@empresa.co', 'ADMIN');
```

El correo no distingue mayúsculas (índice único sobre `lower(email)`): un segundo `INSERT` del mismo correo falla.

## Cambiar la marca de carga del precio diario

```sql
UPDATE app_user SET loads_daily_price = true WHERE lower(email) = lower('persona@empresa.co');
```

## Desactivar un usuario

No borre filas: desactívelas. Esta sentencia no desactiva al último `ADMIN` activo (la misma regla que aplica la función `setAppUserActive`, que responde `LAST_ADMIN`):

```sql
UPDATE app_user u SET active = false
WHERE lower(u.email) = lower('persona@empresa.co')
  AND (u.role <> 'ADMIN' OR EXISTS (
    SELECT 1 FROM app_user o
    WHERE o.role = 'ADMIN' AND o.active AND lower(o.email) <> lower(u.email)
  ));
-- "UPDATE 0" con un ADMIN significa que era el último activo: primero active o cree otro ADMIN.
```

Quite también el correo de la política de Access.

## Consultar quién está registrado

```sql
SELECT email, role, active, loads_daily_price, last_seen_at FROM app_user ORDER BY role, email;
```
