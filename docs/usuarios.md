# Usuarios, empresas y roles

La identidad la da Cloudflare Access (código de un solo uso por correo). La autorización la da la aplicación (DEC-11, DEC-29): `app_user` dice quién es la persona y `company_member` a qué empresas pertenece y con qué rol. Quien pasa Access pero no está en `app_user`, está inactivo o no tiene ninguna membresía activa recibe 403 «Pendiente de alta» y ningún dato.

El rol es **por empresa**: una persona puede ser `ADMIN` en una y `USER` en otra.

| Rol | Puede |
|---|---|
| `ADMIN` | Todo lo propio de su empresa: costos, contratos, operaciones y ajustes. |
| `USER` | Ver el tablero de su empresa. |

## Operador de la plataforma

Los correos de `PLATFORM_OPERATOR_EMAILS` (si está vacía, los de `BOOTSTRAP_ADMIN_EMAILS`) son los únicos que:

- crean empresas (`/onboarding`) y traen las que quedaron en el navegador (`/empresas`); quien crea queda como `ADMIN`;
- escriben los datos compartidos: precio diario FNC y KC (formulario de `/mercado`), tipos de café, unidades, tabla de factor de rendimiento y el ajuste `market.sources` (los tres últimos además piden rol `ADMIN` en la empresa activa);
- usan las preguntas con IA del onboarding.

La columna `loads_daily_price` ya no da permiso: el precio es uno para todas las empresas. El correo de quien cargó un dato compartido solo se muestra a su propia empresa; las demás ven «Operador de la plataforma».

La empresa activa es la de la cookie `swc-company`, que fija `POST /api/companies/active` solo para una membresía propia. Una cookie de una empresa ajena responde 403. Sin cookie se usa la única membresía; con varias, la persona elige en `/empresas` o en el selector de la barra lateral.

Operaciones, importaciones, costos, contratos, cálculos, bandas, alertas y los ajustes `pricing.band`, `yield.base` y `alerts.thresholds` son de cada empresa. Son comunes a todas: precios de mercado, TRM, festivos, catálogo, tabla de rendimiento y el ajuste `market.sources`.

Regla: cada empresa conserva al menos un `ADMIN` activo. Se recomiendan dos.

## Primer arranque

La migración crea la empresa inicial (`slug` `cafe-cali`) y le pasa los usuarios y datos que ya existían. Ponga uno o dos correos en `BOOTSTRAP_ADMIN_EMAILS` (separados por coma). En la primera petición, la aplicación los hace `ADMIN` de esa empresa **solo si no tiene ningún `ADMIN`**, activo o inactivo. Si ya existe uno, la variable no hace nada y se puede quitar.

## Dar de alta un usuario

Son dos pasos y los dos hacen falta. El segundo se hace en **Configuración > Usuarios** (un `ADMIN` invita el correo con su rol a su empresa, y puede desactivarlo o activarlo; queda en `audit_log`; no se envía correo y no se puede quitar el último `ADMIN` activo):

1. Agregar el correo a la política de la aplicación en Cloudflare Access (Zero Trust > Access > Applications > la app > Policies).
2. Invitar el correo en la pantalla. Si no hay ningún `ADMIN` que pueda entrar, se hace en la base de datos (conexión a Postgres de Dokploy o local, `psql "$DATABASE_URL"`):

```sql
INSERT INTO app_user (email) VALUES ('persona@empresa.co') ON CONFLICT DO NOTHING;

-- role: 'ADMIN' o 'USER'.
INSERT INTO company_member (company_id, email, role)
SELECT c.id, u.email, 'USER'
FROM company c, app_user u
WHERE c.slug = 'cafe-cali' AND lower(u.email) = lower('persona@empresa.co');
```

El correo no distingue mayúsculas (índice único sobre `lower(email)`). `INSERT 0 0` en la segunda sentencia significa que no se encontró la empresa o el correo.

Las columnas `app_user.role` y `app_user.loads_daily_price` ya no se leen; una migración posterior las borra.

## Desactivar un usuario

No borre filas: desactívelas. Para quitarlo de una empresa (esta sentencia no desactiva al último `ADMIN` activo, la misma regla que `setMemberActive`, que responde `LAST_ADMIN`):

```sql
UPDATE company_member m SET active = false
WHERE lower(m.email) = lower('persona@empresa.co')
  AND m.company_id = (SELECT id FROM company WHERE slug = 'cafe-cali')
  AND (m.role <> 'ADMIN' OR EXISTS (
    SELECT 1 FROM company_member o JOIN app_user u ON u.email = o.email
    WHERE o.company_id = m.company_id AND o.role = 'ADMIN' AND o.active AND u.active
      AND lower(o.email) <> lower(m.email)
  ));
-- "UPDATE 0" con un ADMIN significa que era el último activo: primero active o cree otro ADMIN.
```

Para bloquearlo en todas las empresas: `UPDATE app_user SET active = false WHERE lower(email) = lower('persona@empresa.co');` (revise antes que no sea el único `ADMIN` de alguna). Quite también el correo de la política de Access.

## Consultar quién está registrado

```sql
SELECT c.slug, u.email, m.role, m.loads_daily_price, m.active AS membresia_activa, u.active AS usuario_activo
FROM app_user u
LEFT JOIN company_member m ON m.email = u.email
LEFT JOIN company c ON c.id = m.company_id
ORDER BY c.slug, m.role, u.email;
```
