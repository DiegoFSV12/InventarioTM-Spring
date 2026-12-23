# Migración Spring Boot

Migración gradual del backend Node a Spring Boot. Incluye categorías, productos y el flujo completo de autenticación, conectado a la misma base PostgreSQL y compatible con las cookies del backend anterior.

## Requisitos

- JDK 21 (LTS recomendado) o posterior compatible. Este proyecto compila a Java 21.
- Maven 3.6.3 o posterior; el entorno de desarrollo ya tiene Maven 3.9.9.
- Acceso a la base PostgreSQL existente y las variables `JWT_SECRET` actuales.
- `FACE_ENCRYPTION_KEY` actual para leer/escribir embeddings compatibles con el backend Node.

No requiere migraciones de esquema. Hibernate usa `ddl-auto=validate` para comprobar las tablas existentes sin modificarlas.

## Configuración local

En IntelliJ, abre `backend-spring/pom.xml` como proyecto Maven y configura el Project SDK en 21 o superior. La aplicación importa el archivo local ignorado `backend-spring/.env`; allí se guardan las credenciales de Neon y secretos para que IntelliJ pueda iniciar la clase `InventarioBackendApplication` sin ponerlos en el XML del proyecto.

```text
SPRING_DATASOURCE_URL=jdbc:postgresql://HOST:5432/BASE?sslmode=require
SPRING_DATASOURCE_USERNAME=USUARIO
SPRING_DATASOURCE_PASSWORD=CLAVE
JWT_SECRET=el_mismo_valor_del_backend_node
PORT=8080
```

Para Neon usa el host/usuario/clave del connection string existente. `SPRING_DATASOURCE_URL` debe tener formato JDBC, no `postgresql://`; usa el endpoint pooled para ejecución de la app.

También se puede iniciar desde PowerShell, dentro de `backend-spring`:

```powershell
$env:SPRING_DATASOURCE_URL = "jdbc:postgresql://HOST:5432/BASE?sslmode=require"
$env:SPRING_DATASOURCE_USERNAME = "USUARIO"
$env:SPRING_DATASOURCE_PASSWORD = "CLAVE"
$env:JWT_SECRET = "el_mismo_valor_del_backend_node"
mvn spring-boot:run
```

## API de categorías

- `GET /api/categorias?inactivas=true|false` — orden alfabético; por defecto devuelve activas.
- `POST /api/categorias` — recibe `{"nombre":"Bebidas"}` y responde `201` con `{id,nombre,activo}`.
- `PATCH /api/categorias/{id}` — acepta `nombre`, `activo` o ambos y responde con `{id,nombre,activo}`.

Se conserva la cookie `sesion` del backend existente: el servicio comprueba firma HS256, sesión activa/no expirada, usuario activo y permiso `productos` usando las tablas actuales. Errores de negocio mantienen los estados y mensajes del API anterior. Para una validación de nombre corta, por ejemplo, devuelve `400` con `{"error":"Mínimo 2 caracteres."}`.

También está migrado el grupo de rutas `/api/auth`: registro inicial de administrador, login con correo y contraseña, registro facial, acceso facial, cambio de contraseña inicial, validar/cerrar sesión y verificación facial para acciones sensibles. Los endpoints mantienen las cookies `sesion` y `pre_sesion` compartidas con Node.

Productos conserva paginación, filtros por texto/categoría/estado/stock bajo, opciones de categoría y proveedor, alta con stock inicial registrado en kardex, edición y control facial de precio/estado. En Vite, `/api/productos` y `/uploads/productos` se enrutan a Spring.

## Nota de transición

En Vite, `/api/auth`, `/api/categorias` y `/uploads/rostros` van a Spring en el puerto 8080. Los demás endpoints `/api` y las demás imágenes siguen en Node en el puerto 3000. Vercel todavía apunta a la API Node; la configuración actual es para desarrollo local.
