# Inventario TM

Sistema web de inventario y ventas con autenticación facial. El frontend está hecho con React y el backend con Java Spring Boot; los datos se almacenan en PostgreSQL.

**Aplicación publicada:** https://inventario-tm-nu.vercel.app

- **Frontend:** React 19, Vite y React Router (`frontend/`).
- **Backend:** Java 21, Spring Boot y Maven (`backend-spring/`).
- **Base de datos:** PostgreSQL, compatible con Neon.
- **Reconocimiento facial:** `@vladmandic/face-api` en el navegador; el servidor compara los embeddings numéricos.
- **Escáner de productos:** modelo TensorFlow.js entrenado con Teachable Machine.

## Inicio local

### Requisitos

- JDK 21.
- Maven 3.6.3 o posterior.
- Node.js 20 o posterior y npm.
- Acceso a una base PostgreSQL.

### Configurar el backend

Crea `backend-spring/.env` con las credenciales de PostgreSQL y las claves de la aplicación. El archivo se carga automáticamente al iniciar Spring Boot y no debe incluirse en Git.

```properties
SPRING_DATASOURCE_URL=jdbc:postgresql://HOST:5432/BASE?sslmode=require
SPRING_DATASOURCE_USERNAME=USUARIO
SPRING_DATASOURCE_PASSWORD=CLAVE
JWT_SECRET=CLAVE_SECRETA_JWT
FACE_ENCRYPTION_KEY=CLAVE_CIFRADO_FACIAL
PORT=8080
```

Usa el formato JDBC para `SPRING_DATASOURCE_URL` (no `postgresql://`). Para Neon, configura el host, usuario y contraseña de la conexión PostgreSQL. Conserva las claves existentes si necesitas compatibilidad con los tokens o embeddings ya almacenados.

Inicia el backend desde la raíz del repositorio:

```bash
cd backend-spring\
mvn spring-boot:run
```

La API queda disponible en `http://localhost:8080`. Spring valida el esquema existente (`ddl-auto=validate`); no crea ni modifica tablas al iniciar.

### Iniciar el frontend

En otra terminal, desde la raíz del repositorio:

```bash
cd frontend
npm install
npm run dev
```

Abre `http://localhost:5173`. Vite envía las rutas `/api` y `/uploads` al backend Spring Boot en `http://localhost:8080`.

## Acceso y sesiones

1. **Primer uso:** si no hay usuarios, la página de login permite crear la cuenta de Administrador y registrar su rostro con cinco capturas guiadas.
2. **Alta de empleados:** el administrador registra nombre, correo y rol. Se genera una contraseña aleatoria que se muestra una sola vez. Restablecer la contraseña genera otra y borra el rostro registrado para que el empleado vuelva a escanearlo.
3. **Primer ingreso del empleado:** inicia con correo y contraseña, registra su rostro y crea una contraseña propia.
4. **Ingresos posteriores:** puede ingresar con correo y contraseña o con el rostro. Tras tres contraseñas incorrectas, la cuenta se bloquea durante cinco minutos.
5. **Acciones sensibles:** operaciones como cambiar precios, registrar mermas o ajustes, anular ventas y administrar usuarios requieren verificación facial. La autorización dura dos minutos y permite una acción.

El navegador envía embeddings numéricos, no video. Los embeddings se cifran con AES-256-GCM. El JWT de sesión se guarda en una cookie `httpOnly`, dura ocho horas y se valida contra la sesión activa en la base de datos. Cada cuenta puede tener una sola sesión activa.

## Roles y módulos

Los permisos se configuran por módulo. El administrador puede crear y editar roles desde el panel.

| Rol inicial | Módulos |
|---|---|
| Administrador (protegido) | Todos |
| Almacenero | Dashboard, Productos, Inventario y Proveedores |
| Vendedor | Dashboard y Ventas |

Módulos disponibles: Dashboard, Productos y categorías, Inventario (kardex), Proveedores, Ventas, Usuarios y roles, Verificaciones y Configuración. Todos los usuarios tienen acceso a Mi perfil para administrar sus datos, foto y contraseña.

## Interfaz y reportes

- El login presenta una escena isométrica animada y una tarjeta de acceso; la interfaz es adaptable a móviles.
- Un indicador global aparece cuando una petición tarda más de 250 ms.
- Productos, Inventario, Ventas, Proveedores, Usuarios y Verificaciones permiten exportar a PDF y Excel. Las exportaciones respetan los filtros activos e incluyen todos los resultados filtrados.
- La interfaz usa iconos de `lucide-react` y un logo propio.

## Escáner de productos

En **Ventas → Nueva venta**, el botón **Escanear producto** abre la cámara. Cuando el modelo reconoce un producto con al menos 85 % de confianza, lo agrega al carrito respetando el stock. También se puede desactivar el agregado automático para confirmar cada producto.

El modelo incluido está en `frontend/public/modelos/productos/`. Contiene diez productos identificados por SKU y una clase `Fondo`. El resto de los productos se puede agregar con el buscador.

Para reemplazar o ampliar el modelo con [Teachable Machine](https://teachablemachine.withgoogle.com/train/image):

1. Crea una clase por producto y usa su SKU exacto como nombre; añade también una clase `Fondo`.
2. Graba entre 150 y 300 imágenes por clase, variando ángulos, distancias e iluminación.
3. Entrena y prueba el modelo.
4. Exporta como TensorFlow.js y copia `model.json`, `metadata.json` y `weights.bin` a `frontend/public/modelos/productos/`.

Al añadir productos al catálogo, actualiza también las clases del modelo si quieres reconocerlos con la cámara. El código del escáner está en `frontend/src/features/ventas/escaner/`.

## Reglas de inventario

- El stock solo cambia mediante movimientos del kardex: entrada, venta, devolución, merma o ajuste. El movimiento y el stock se guardan en la misma transacción.
- La base de datos impide el stock negativo y los movimientos incoherentes mediante restricciones.
- Productos, proveedores y ventas se desactivan o anulan para conservar el historial.

## Backend Spring Boot

El backend vive en `backend-spring/`, usa Java 21, Spring Boot, Spring Data JPA y PostgreSQL, y valida el esquema existente sin aplicar migraciones automáticas.

Incluye autenticación y sesiones, verificación facial para acciones sensibles, categorías y productos. Las rutas de autenticación mantienen las cookies `sesion` y `pre_sesion`. Las categorías se exponen mediante:

- `GET /api/categorias?inactivas=true|false`: lista categorías; por defecto, solo activas.
- `POST /api/categorias`: crea una categoría con `{"nombre":"Bebidas"}`.
- `PATCH /api/categorias/{id}`: actualiza `nombre`, `activo` o ambos.

Productos conserva paginación y filtros por texto, categoría, estado y stock bajo; también ofrece opciones de categoría y proveedor, alta con stock inicial en kardex, edición y control facial para cambios de precio o estado.

## Estructura del repositorio

```text
backend-spring/                 API Java Spring Boot
  src/main/java/                aplicación, rutas, servicios y persistencia
  src/main/resources/           configuración Spring
  uploads/                      archivos locales del backend
frontend/
  public/modelos/productos/     modelo del escáner (JSON, metadatos y pesos)
  src/app/                      router y registro de módulos
  src/features/                 módulos de la aplicación
  src/lib/face/                 cámara y reconocimiento facial
  src/shared/                   cliente HTTP y componentes compartidos
```

En desarrollo, el frontend y el backend se ejecutan por separado. El frontend usa el proxy de Vite definido en `frontend/vite.config.js` para enviar `/api` y `/uploads` al puerto `8080`.
