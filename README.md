# Inventario TM: inventario con identificación facial

Sistema de inventario y ventas en el que **cada acceso y cada acción sensible se confirma con el rostro** de la persona (reconocimiento facial con IA en el navegador).

**App publicada:** https://inventario-tm-nu.vercel.app (API: https://inventario-tm-api.vercel.app)

- **Frontend:** React 19 + Vite + React Router (`frontend/`)
- **Backend:** Node.js + Express 5 + Prisma (`backend/`)
- **Base de datos:** PostgreSQL en [Neon](https://neon.com)
- **IA:** [`@vladmandic/face-api`](https://github.com/vladmandic/face-api): detección, 68 puntos faciales y embeddings de 128 valores
- **Despliegue:** Vercel (dos proyectos: backend y frontend)

## Cómo funciona el acceso

1. **Primer uso:** si no hay usuarios, la página de login pide crear la cuenta de **Administrador** y registrar su rostro (5 capturas guiadas).
2. **Alta de empleados:** el admin ingresa nombres, correo y rol (sin cámara). El sistema genera una **contraseña aleatoria** que se muestra una sola vez para entregarla al empleado. Si alguien la olvida, **Restablecer contraseña** genera una nueva y borra su rostro registrado para que lo vuelva a escanear.
3. **Primer ingreso del empleado:** correo y contraseña → **registro facial obligatorio** → crear su propia contraseña.
4. **Ingresos siguientes**, de dos formas:
   - **Solo con el rostro** ("Ingresar con mi rostro"): el sistema **identifica** a la persona comparando su rostro con todos los registrados (1:N) y entra si la mejor coincidencia supera el umbral.
   - **Con correo y contraseña**: entra directo. Tras 3 contraseñas incorrectas, la cuenta se bloquea 5 minutos.
5. **Acciones sensibles** (cambiar precios, mermas, ajustes, anular ventas, gestionar usuarios y roles, cambiar el umbral): se vuelve a pedir el rostro. El permiso dura 2 minutos y sirve para una sola acción.

**Sesiones:** el token de sesión (JWT en una cookie `httpOnly`) dura **8 horas** y lleva el id de una fila de la tabla `sesiones`. Solo es válido mientras esa sesión esté **activa** y no haya expirado:

- Al iniciar sesión, las sesiones anteriores de la misma cuenta pasan a inactivas (`NUEVA_SESION`): cada cuenta tiene una sola sesión activa.
- Al cerrar sesión, la sesión pasa a inactiva (`LOGOUT`): el token deja de servir aunque alguien lo haya copiado.
- El middleware `authenticate` valida el token contra la base de datos en cada petición protegida. Además, el frontend llama a `GET /api/auth/validar` cada vez que se cambia de módulo; si la sesión ya no es válida, avisa el motivo y vuelve al login.

El navegador solo envía **vectores numéricos** (embeddings), nunca video. El servidor compara, decide con el umbral configurable (80 % por defecto) y guarda cada intento con sus métricas: similitud, calidad, tiempo y resultado por fotograma. Los embeddings se guardan **cifrados con AES-256-GCM**.

## Roles y módulos

El acceso se define **por módulo**, y el administrador crea y edita roles desde el panel.

| Rol inicial | Módulos |
|---|---|
| Administrador (de sistema, no editable) | Todos |
| Almacenero | Dashboard, Productos, Inventario, Proveedores |
| Vendedor | Dashboard, Ventas |

Módulos: Dashboard · Productos (y categorías) · Inventario (kardex) · Proveedores · Ventas · Usuarios y roles · Verificaciones · Configuración. Todos los usuarios tienen además **Mi perfil**: datos, foto de perfil y contraseña.

## Interfaz

- **Login:** escena isométrica animada (SVG) a la izquierda y la tarjeta de acceso con forma de caja a la derecha. Es responsive.
- **Indicador de carga global:** si una petición a la API tarda más de 250 ms, aparece una caja animada en el centro de la pantalla, en todos los módulos y acciones.
- **Exportar a PDF y Excel** en Productos, Inventario (kardex), Ventas, Proveedores, Usuarios y Verificaciones. Se exportan todos los registros que cumplen los filtros activos, no solo la página visible (`jspdf` + `jspdf-autotable` y `exceljs`, cargados solo al exportar).
- Iconos de [`lucide-react`](https://lucide.dev); logo y favicon propios (`shared/ui/Logo.jsx`, `public/favicon.svg`).

## Escáner de productos en Ventas (Teachable Machine)

En **Ventas → Nueva venta**, el botón **Escanear producto** abre la cámara: el vendedor muestra el artículo y, si el modelo lo reconoce con 85 % de confianza o más durante un momento, se agrega al carrito (respetando el stock). También puede desactivarse el agregado automático para confirmar cada producto.

**Modelo incluido:** `frontend/public/modelos/productos/` trae un modelo ya entrenado con 10 productos (auriculares AUD-001, mochila ACC-001, gorra ACC-002, lentes ACC-004, agua San Luis BEB-001, Coca-Cola BEB-002, celular TEC-006, mouse TEC-004, taza HOG-001 y cuaderno UTI-001) más `Fondo`. Se entrenó con la imagen del catálogo y con fotos reales libres de Wikimedia Commons, con la misma arquitectura y formato que exporta Teachable Machine (MobileNet v2 0.35 + capa de clasificación). Acierta alrededor del 84 % con fotos reales que no vio al entrenar. El resto de productos se agrega al carrito con el buscador.

**Archivos del modelo** (formato TensorFlow.js que exporta Teachable Machine):

- `model.json`: estructura de la red neuronal y el índice de sus pesos.
- `metadata.json`: nombres de las clases en orden; cada clase se llama como el **SKU** del producto, así el resultado se conecta directo con el catálogo.
- `weights.bin`: los pesos aprendidos (~2,2 MB).

`features/ventas/escaner/modeloProductos.js` los carga con `tf.loadLayersModel` y clasifica cada fotograma (recorte cuadrado de 224×224, como Teachable Machine); `EscanerProducto.jsx` promedia las lecturas y agrega el producto al carrito.

Para entrenarlo con productos reales en [Teachable Machine](https://teachablemachine.withgoogle.com/train/image) (proyecto de imagen estándar):

1. Una clase por producto, **con el SKU exacto como nombre** (por ejemplo `AUD-001`), más una clase **`Fondo`** con la cámara sin ningún producto.
2. En cada clase, grabar con la cámara web unas 150–300 imágenes: distintos ángulos, distancias y luz, y con la mano sosteniendo el producto.
3. **Entrenar modelo** y probarlo en la vista previa.
4. **Exportar modelo → TensorFlow.js → Descargar** y copiar `model.json`, `metadata.json` y `weights.bin` en `frontend/public/modelos/productos/`.

Al agregar un producto nuevo al catálogo hay que añadir su clase, volver a entrenar y reemplazar esos archivos (conviene guardar el proyecto de Teachable Machine para no empezar de cero). El modelo se ejecuta en el navegador con el TensorFlow.js que ya incluye face-api; el código está en `frontend/src/features/ventas/escaner/`.

## Reglas de inventario

- El **stock nunca se edita directamente**: solo cambia mediante movimientos del **kardex** (entrada, venta, devolución, merma, ajuste). El movimiento y el stock se guardan en la misma transacción.
- La base de datos impide el stock negativo y los movimientos incoherentes (restricciones `CHECK`).
- Productos, proveedores y ventas **no se borran**: se desactivan o se anulan, para conservar el historial.

## Arquitectura

```
backend/
├── prisma/
│   ├── schema.prisma             modelo de datos (14 tablas, incluida sesiones)
│   ├── migrations/               historial de cambios de la base de datos
│   ├── seed.js                   módulos y roles iniciales
│   └── demo.js                   datos de demostración
└── src/
    ├── config/env.js             configuración validada al arrancar
    ├── shared/
    │   ├── domain/               reglas puras: biometría, seguridad, acciones, fechas
    │   ├── errors/               errores tipados → HTTP
    │   ├── http/                 validación (zod), cookies, middlewares de sesión/módulo/admin/rostro
    │   └── infrastructure/       Prisma, cifrado, contraseñas, almacenamiento de imágenes
    ├── modules/<módulo>/
    │   ├── application/          casos de uso (no conocen Express ni Prisma)
    │   ├── infrastructure/       repositorios Prisma
    │   └── http/                 rutas + esquemas de validación
    ├── modules/auth/
    │   ├── application/          LoginService, SesionService (sesiones con estado), VerificadorFacial…
    │   └── infrastructure/       JwtTokenService, PrismaSesionRepository, PrismaRostroRepository
    ├── container.js              único lugar donde se conectan las dependencias
    └── app.js                    crea la app (local: server.js · Vercel: api/index.js)

frontend/
├── public/modelos/productos/     modelo del escáner (Teachable Machine): model.json · metadata.json · weights.bin
└── src/
    ├── app/                      router y registro de módulos (modulos.js)
    ├── features/<módulo>/        api.js · hooks · componentes · página
    ├── features/auth/            login, AuthContext y validación de la sesión al cambiar de módulo
    ├── features/ventas/escaner/  escáner de productos: cámara, carga del modelo y clasificación
    ├── lib/face/                 cámara, captura y escaneo facial
    └── shared/                   cliente HTTP, hooks y componentes de interfaz
```

Principios: cada capa depende de abstracciones inyectadas (repositorios, servicios), no de implementaciones. Agregar un módulo es crear su carpeta y registrarlo en `container.js` (backend) y en `modulos.js` (frontend).

## Desarrollo local

Requisitos: Node.js 20 o superior y una base de datos en Neon.

```bash
# Backend
cd backend
cp .env.example .env          # completa las credenciales de Neon y las claves
npm install
npm run db:deploy             # crea las tablas
npm run db:seed               # módulos, roles y configuración
npm run dev                   # http://localhost:3000

# Frontend (otra terminal)
cd frontend
npm install
npm run dev                   # http://localhost:5173
```

Después de crear la cuenta de administrador puedes cargar productos de ejemplo con `npm run db:demo` (en `backend/`).

| Script (backend) | Qué hace |
|---|---|
| `npm run dev` | API con recarga automática |
| `npm run db:deploy` | Aplica las migraciones pendientes |
| `npm run db:seed` | Datos base (se puede repetir sin duplicar) |
| `npm run db:demo` | Productos, categorías y proveedor de ejemplo |
| `npm run db:studio` | Ver y editar los datos en el navegador |

## Despliegue en Vercel

Se usan **dos proyectos de Vercel** desde el mismo repositorio. El frontend redirige `/api/*` al backend, así que el navegador ve un solo dominio y las cookies de sesión funcionan sin CORS.

1. **Backend**: Root Directory `backend`.
   - Variables: `DATABASE_URL`, `DATABASE_URL_POOLED`, `JWT_SECRET`, `FACE_ENCRYPTION_KEY`.
   - En *Storage* crea un **Blob store** y conéctalo al proyecto (agrega `BLOB_READ_WRITE_TOKEN`). Ahí se guardan las fotos de productos, perfiles y registro facial.
2. **Frontend**: Root Directory `frontend` (framework Vite).
   - `frontend/vercel.json` redirige `/api/*` a `https://inventario-tm-api.vercel.app`; si el backend cambia de dominio, actualízalo ahí.

La cámara requiere **HTTPS**; Vercel lo da por defecto, así que el sistema funciona en el celular.
