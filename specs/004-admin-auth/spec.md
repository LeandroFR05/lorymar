# Spec 004 — Autenticación real con Supabase Auth

Estado: borrador

## Contexto y objetivo

El acceso al panel `/admin` es hoy una farsa: una marca en `sessionStorage` (`lorymar-admin`) que cualquiera escribe desde la consola y credenciales demo en el cliente (`src/data/admin.js`, `admin`/`lorymar2026`), validadas en el navegador por un modal (`AdminLogin`). La spec 003 ya dejó la base lista: los usuarios viven en Supabase Auth, los roles en el claim `role` de `app_metadata` (sin tablas de usuarios en `public`) y 18 políticas RLS que solo el claim `admin` puede escribir; la autenticación real quedó "para specs posteriores".

**Objetivo:** una única página de ingreso con autenticación real de Supabase Auth (correo y contraseña), redirección según el rol del claim, panel `/admin` protegido con un guard asíncrono, cierre de sesión y un frontend sin ninguna credencial.

**Alcance (decisiones del usuario).** El login es **general**: una sola página `/login` para administradores y clientes; el registro desde la web queda fuera de alcance. El Navbar **no se mueve**: sigue solo en la home; `/admin` y `/login` se muestran sin Navbar y el cierre de sesión de `/admin` vive en `AdminPanel`. El Navbar gana un ícono de persona (SVG inline) que lleva a `/login` sin sesión, un botón "Ir al panel" visible solo para el administrador y un botón "Cerrar sesión" visible cuando hay sesión. El estado global de autenticación vive en **Zustand** (principio 1) en el directorio nuevo `src/stores/`. **Cero cambios en la base**: sin migraciones, sin tablas nuevas, sin tocar las políticas RLS. Visualmente no se rediseña nada: solo se crean los elementos que el alcance exige (página `/login`, ícono, "Ir al panel", "Cerrar sesión"), y la página `/login` reutiliza el estilo existente (variables CSS, `.btn`, `.eyebrow`, tipografías).

## Usuarios

- Administrador (dueño): cuenta ya creada en Supabase Auth con claim `role = 'admin'`; entra al panel y mantiene el catálogo.
- Cliente: cuenta auto-registrada por API, sin claim `admin`; puede autenticarse en `/login`, pero no entra al panel.
- Visitante anónimo: recorre el catálogo sin cuenta; el ícono de persona lo lleva a `/login`.

## Historias de usuario

- HU-1. Como dueño, quiero entrar con mi correo y contraseña reales, para que el acceso no dependa de una marca en el navegador.
- HU-2. Como dueño, quiero que mi sesión sobreviva al refresco de página, para no tener que entrar de nuevo en cada visita.
- HU-3. Como dueño, quiero cerrar sesión desde la web, para dejar el panel cuando termino.
- HU-4. Como visitante, quiero un ícono de persona en el Navbar que me lleve a una página de ingreso clara, no a un modal que se cierra solo.
- HU-5. Como cliente, quiero que mi cuenta no sirva para entrar al panel, aunque tenga una sesión válida, y que ninguna credencial real ni demo quede en el repositorio.

## Definiciones

- **Sesión de Supabase Auth**: el par token de acceso y refresh que devuelve el servicio al autenticar; incluye la identidad del usuario y sus claims.
- **Claim de rol**: valor `role` dentro de `app_metadata` del usuario, firmado en el JWT (spec 003). Solo el dashboard del proyecto o el acceso de servicio lo editan.
- **Administrador**: usuario autenticado cuyo claim `role` vale exactamente `admin`. **Cliente (`customer`)**: usuario autenticado sin ese claim, estado de toda cuenta auto-registrada.
- **Estado de autenticación**: `loading` (aún no se sabe si hay sesión), `authenticated` (hay sesión y se conoce su claim), `anonymous` (no hay sesión) o `error` (la resolución falló; no se sabe si hay sesión).
- **Cliente de Supabase de autenticación**: instancia de `createClient` con `persistSession: true` y `autoRefreshToken: true`; es la única que **guarda y usa** la sesión (el cliente del catálogo también crea una instancia de `GoTrueClient`, pero no persiste nada).
- **Cliente de Supabase del catálogo**: la instancia actual (`src/utils/supabaseClient.js`), anónima, con `persistSession: false`, `autoRefreshToken: false`, `detectSessionInUrl: false` y `db: { retry: false }`; es la única que lee el catálogo público.

## Requisitos funcionales

### Ingreso, rol y guard de `/admin`

- RF-1: EL SISTEMA debe autenticar con correo y contraseña mediante Supabase Auth desde la página `/login`; CUANDO las credenciales sean inválidas, ENTONCES EL SISTEMA debe mostrar el mensaje de error literal **"Correo o contraseña incorrectos."** en español, sin revelar qué parte falló (ni el correo, ni la contraseña, ni si la cuenta existe). La interfaz muestra **siempre el mismo mensaje ante cualquier fallo de autenticación**, sin inspeccionar el código de error del servidor: es la forma segura de no filtrar información.
- RF-2: CUANDO el ingreso con éxito, ENTONCES EL SISTEMA debe **guardar la sesión antes de navegar** y navegar según el rol del claim: a `/admin` si `app_metadata.role === 'admin'`, y a `/` (catálogo) en cualquier otro caso, incluido el valor ausente.
- RF-3: EL SISTEMA debe mantener la sesión persistente: CUANDO el usuario recargue la página, ENTONCES debe volver a tener su sesión sin volver a ingresar.
- RF-4: CUANDO el ingreso está en curso, ENTONCES EL SISTEMA debe bloquear el formulario (campos y botón deshabilitados) y no admitir un segundo envío: dos llamadas concurrentes a la acción de ingreso producen **una sola** petición de autenticación. El motivo es evitar el gasto de una segunda petición y no disparar el 429 de la cuota horaria de Auth (deuda anotada en `MEMORY.md`), que la UI confundiría con credenciales inválidas.
- RF-5: EL SISTEMA debe considerar administrador únicamente al usuario con sesión cuyo claim `app_metadata.role` sea exactamente `admin`, leído con acceso seguro (`session?.user?.app_metadata?.role`), de modo que un usuario sin `app_metadata` se trate como cliente y no lance `TypeError`; toda cuenta con sesión y sin ese claim —incluidas las auto-registradas— es cliente y no accede al panel.
- RF-6: EL SISTEMA debe leer el claim de rol de `app_metadata.role` y no de `user_metadata` ni de ningún campo editable por el usuario; un usuario no puede auto-asignarse el rol (spec 003, RF-2).
- RF-7: EL SISTEMA debe obtener el estado de autenticación **antes** de decidir el acceso al panel: mientras la sesión no esté resuelta debe permanecer en estado de carga, sin renderizar el contenido protegido y sin redirigir; CUANDO la resolución termine, ENTONCES EL SISTEMA debe mostrar el panel al administrador y redirigir a `/login` al resto. La redirección **no conserva la ruta de origen** y `/login` no está protegida, así que no hay riesgo de bucle de redirección.
- RF-8: SI la resolución de la sesión falla (error de red), ENTONCES EL SISTEMA debe pasar a un estado de error distinto del de "cargando" y del de "sin sesión": la interfaz muestra el mensaje **"No pudimos verificar tu sesión. Revisá tu conexión e intentá de nuevo."** con un botón de reintento, y el guard **no expulsa al administrador ni redirige**, porque todavía no se sabe si hay sesión. El reintento vuelve al estado de carga y llama otra vez a `getSession()`.
- RF-9: CUANDO una sesión válida pertenece a una cuenta sin claim `admin`, ENTONCES EL SISTEMA debe negar el acceso a `/admin` por URL directa; el acceso se decide por el claim, no por la validez del token.
- RF-10: EL SISTEMA debe reflejar en el estado global todo cambio de sesión notificado por el listener (`INITIAL_SESSION`, `SIGNED_IN`, `SIGNED_OUT`, `TOKEN_REFRESHED`), sin necesidad de recargar la página. Las transiciones de navegación (redirigir por rol) ocurren **solo** en la inicialización y en la acción explícita de ingreso, nunca en cada `SIGNED_IN` del listener: ese evento puede dispararse con frecuencia y aun cuando el usuario ya esté autenticado (p. ej. al reenfocar una pestaña), y tratarlo como "nueva sesión" causaría navegaciones espurias en la página de ingreso.

### Cierre de sesión, aislamiento del catálogo y estado global

- RF-11: EL SISTEMA debe ofrecer cierre de sesión en el Navbar (visible cuando hay sesión) y en el panel (`AdminPanel`): CUANDO se cierra sesión, ENTONCES debe invalidar la sesión en Supabase con alcance **global** (`signOut({ scope: 'global' })`), vaciar el estado de autenticación, expulsar del panel y navegar a `/` (la home). El logout desde `AdminPanel` navega explícitamente a `/` —no a `/login`— para que el guard y el logout no peleen por la misma navegación. Se elige el alcance global porque "cerrar sesión" debe cerrar la sesión en todos los dispositivos: es lo esperable y evita que una sesión revocada quede viva en otro navegador.
- RF-12: EL SISTEMA debe vaciar el estado **únicamente** a partir del evento `SIGNED_OUT` que emite el listener (fuente única): la acción de cerrar sesión llama a `signOut()` y no escribe el estado por su cuenta, para que no haya doble escritura ni condición de carrera entre la acción y el evento. Excepción: solo en el camino de error de RF-13, la acción encadena un segundo `signOut()` y puede escribir el estado.
- RF-13: SI `signOut({ scope: 'global' })` devuelve error de red, ENTONCES EL SISTEMA debe encadenar `signOut({ scope: 'local' })`, que borra la sesión local **antes** de la petición de red y emite siempre `SIGNED_OUT`: la sesión local se elimina igual y `/admin` queda protegida; el fallo no se traduce en "sigo dentro".
- RF-14: EL SISTEMA debe mantener la lectura del catálogo público anónima: la consulta del catálogo sigue usando el cliente anónimo y **no hereda** la sesión del administrador, con una sola petición y sin reintentos automáticos (spec 002, RF-3 y RF-28).
- RF-15: EL SISTEMA debe usar un cliente de Supabase distinto del que lee el catálogo (`src/utils/supabaseAuthClient.js`), con `persistSession: true` y `autoRefreshToken: true`; el cliente del catálogo (`src/utils/supabaseClient.js`) conserva `persistSession: false`, `autoRefreshToken: false`, `detectSessionInUrl: false` y `db: { retry: false }`: su comportamiento no cambia, solo se reorganiza para que sus opciones sean testeables (RF-30).
- RF-16: EL SISTEMA debe dar a **los dos** clientes una `storageKey` propia, y **distinta entre sí**: `sb-lorymar-auth-token` para el de autenticación y `sb-lorymar-catalog-token` para el del catálogo, ambas distintas de la de por defecto (`sb-<project-ref>-auth-token`, derivada solo de la URL del proyecto). Motivo: `auth-js` cuenta las instancias de `GoTrueClient` **por clave de almacenamiento** y avisa por consola cuando hay dos con la misma ("Multiple GoTrueClient instances detected in the same browser context…"), así que basta con que una de las dos sea distinta para silenciar el aviso.

### Navbar, página de ingreso y cierre del acceso provisional

- RF-17: EL SISTEMA debe sustituir el botón "Administrador" del Navbar por un ícono de persona (SVG inline, sin dependencias nuevas) que navega a `/login` cuando no hay sesión.
- RF-18: EL SISTEMA debe mostrar en el Navbar un botón "Ir al panel" **solo** cuando el usuario es administrador (`isAdmin`), que lo lleva a `/admin`.
- RF-19: EL SISTEMA debe mostrar en el Navbar un botón "Cerrar sesión" cuando hay sesión, que cierra la sesión (RF-11); como el Navbar solo vive en la home, el logout desde ahí deja al usuario en la home.
- RF-20: EL SISTEMA no debe ofrecer registro: la página `/login` no tiene enlace ni formulario de alta de cuenta, ni "¿No tenés cuenta?".
- RF-21: CUANDO el usuario ya está en `/login` con una sesión activa, ENTONCES EL SISTEMA debe navegar según su rol sin pedir credenciales: a `/admin` si el claim es `admin`, y a `/` (catálogo) si es cliente, porque no tiene nada que hacer en la página de ingreso. CUANDO no hay sesión, ENTONCES el formulario de ingreso queda disponible; y si la sesión expira mientras el usuario está en `/login`, el formulario sigue disponible (no se redirige a `/admin`, porque ya no hay sesión de administrador).
- RF-22: MIENTRAS el estado de autenticación sea `loading`, ENTONCES EL SISTEMA debe mostrar el formulario de ingreso **sin bloquear** y sin redirigir; la redirección por rol ocurre solo cuando el estado ya no es `loading`.
- RF-23: EL SISTEMA debe mantener el Navbar solo en la home (`HomePage.jsx`), como hoy: no se mueve a `App.jsx`; `/admin` y `/login` se muestran sin Navbar.
- RF-24: EL SISTEMA no debe conservar ninguna credencial en el frontend: `src/data/admin.js` se elimina por completo y no queda ninguna contraseña, usuario, token ni marca `sessionStorage` escrita en el código.
- RF-25: EL SISTEMA no debe usar `sessionStorage` ni `localStorage` **propio de la aplicación** (ni una marca tipo `lorymar-admin`) para decidir el acceso al panel: el acceso depende únicamente de la sesión de Supabase y su claim. La sesión de Supabase **sí** vive en `localStorage` bajo su `storageKey`, por diseño de la librería (`persistSession: true`).
- RF-26: EL SISTEMA debe eliminar el modal de ingreso (`AdminLogin`) y sus estilos `.admin-login*` (en `src/styles/sections/navbar.css` y en `src/styles/responsive.css`); el acceso al panel es la página `/login`, no un modal.
- RF-27: EL SISTEMA debe exponer el estado de autenticación mediante un store global de Zustand con una única fuente de verdad, del que beben el guard, el Navbar, la página de ingreso y el panel. El store guarda la **sesión**; `isAdmin` no es un booleano almacenado sino un **selector derivado** del claim, con una función pura `isAdminFromUser(user)` testeable por separado.
- RF-28: EL SISTEMA debe registrar el listener `onAuthStateChange` **una sola vez** en toda la aplicación, en la inicialización del store y no por componente; montar y desmontar la interfaz no puede multiplicarlo. Las transiciones del store son: `SIGNED_OUT` → `anonymous` **desde cualquier estado, incluido `error`** (así el guard nunca queda con el panel visible); `SIGNED_IN` y `TOKEN_REFRESHED` → `authenticated` si hay sesión, `anonymous` si no; `error` → `authenticated` o `anonymous` cuando la resolución o el reintento termine.
- RF-29: EL SISTEMA debe crear el cliente de autenticación **una sola vez** (no uno por componente ni por render) y resolver el estado inicial con un **único `getSession()`** en la inicialización del store (su `error` sí es distinguible, a diferencia del evento); `onAuthStateChange` queda para los cambios posteriores. Nunca una consulta por render.
- RF-30: EL SISTEMA debe construir el store con `createStore` de `zustand/vanilla` (no `create`, que devuelve un hook no invocable fuera de React y viola `react/rules-of-hooks`), de modo que `setState`, `getState` y `subscribe` sean testeables con `node --test` sin React y, desde React, se consuma con `useStore(store, selector)`. El store debe admitir un **cliente de Supabase inyectado** (p. ej. `createAuthStore(client)`) más una instancia por defecto con el cliente real, como hace `src/utils/catalogQuery.test.js` con `fetchCatalog(client)`.
- RF-31: EL SISTEMA debe exponer una única fachada de hook (`useAdminSession`) que no duplica estado: lee del store global y devuelve el estado de autenticación, el selector `isAdmin`, las acciones de ingreso y cierre de sesión, el **estado de ingreso en curso** (para el bloqueo del doble envío) y la **acción de reintento** (para el error de resolución). La fachada se mantiene en `src/hooks/` y no cambia de ubicación.

## Requisitos no funcionales

- RNF-1: Aislamiento del catálogo: el cliente anónimo sigue siendo el único que consulta el catálogo; una sola petición por página, sin reintentos automáticos y sin sesión persistida, aunque haya un administrador autenticado (spec 002, RF-3 y RF-28).
- RNF-2: Un solo oyente de autenticación en toda la aplicación, registrado en la inicialización del store y no por cada componente que lo consuma (RF-28).
- RNF-3: No se renderiza contenido protegido antes de resolver la sesión: el guard muestra un indicador de carga accesible (`role="status"`), no el panel y no una redirección (RF-7).
- RNF-4: Lógica fuera de los componentes (principio 3): el store de autenticación, sus selectores y la derivación del claim viven en `src/stores/` —la extensión puntual de ese principio que autoriza este nuevo directorio—, fuera de `src/components/` y `src/pages/`, y son importables y testeables sin React.
- RNF-5: Tests para lógica, no para UI (principio 4): toda función no trivial del store y de sus selectores lleva test con `node --test`, junto al módulo, sin red ni credenciales. El cliente de Supabase se prueba con un cliente falso inyectado y **ambos** clientes deben ser importables en Node: ninguno lee `import.meta.env` en el nivel del módulo, lo leen **dentro de una función** (`readSupabaseConfig(import.meta.env)`), siguiendo el patrón de `src/utils/env.js` (`findMissingEnvVars(env)` / `assertRequiredEnv(env)`, que reciben el entorno por parámetro).
- RNF-6: Cero datos reales en el cliente (principio 5): ninguna credencial real ni demo versionada; solo la URL del proyecto y la clave pública por variables de entorno, como en la excepción aprobada de la spec 002.
- RNF-7: Idioma (principio 6): identificadores en inglés; todos los textos visibles, mensajes de error y la spec en español.
- RNF-8: Accesibilidad: el formulario de ingreso tiene etiquetas asociadas a sus campos, `autocomplete` adecuado (`email` y `current-password`), el estado de carga se anuncia con `role="status"` y el estado de error con reintento también se anuncia. El mensaje de error va en un **contenedor persistente** con `aria-live="assertive"` (o `role="alert"` sobre un nodo ya presente), porque un `role="alert"` montado condicionalmente no siempre se anuncia. El ícono de persona tiene nombre accesible (`aria-label`) y no depende solo del color para distinguirse.
- RNF-9: Cero cambios en la base de datos: esta spec no crea tablas, no migra y no altera ninguna política RLS; el claim y los permisos ya están resueltos por la spec 003.
- RNF-10: Rendimiento mínimo: el guard no espera un `getSession()` en cada render; la resolución de la sesión ocurre una sola vez por carga de la aplicación y se reutiliza (RF-29).
- RNF-11: Dependencias: se añade `zustand` a `dependencies` de `package.json` (última estable de la serie 5.x, con prefijo `^`); no arrastra dependencias y no se añade ningún UI-kit (principio 1).
- RNF-12: Verificabilidad: cada RF tiene al menos una comprobación manual en el navegador (con Chrome DevTools, incluida la vista móvil), un test automatizado o una lectura directa del estado.
- RNF-13: Coherencia visual: la página `/login` reutiliza el estilo existente del sitio (variables CSS, `.btn`, `.eyebrow`, tipografías); no se rediseña el catálogo, la home ni el panel.

## Casos límite

- Recargas y expiraciones: con sesión persistida la página se recupera del almacenamiento de Supabase y el guard muestra la carga hasta resolver; una recarga inmediata tras el ingreso no pierde el acceso (la sesión se guarda antes de navegar, RF-2); si la sesión expira o se revoca, el listener actualiza el estado, `isAdmin` pasa a falso y el panel se expulsa sin recargar.
- El claim `role` se quita desde el dashboard: el efecto aparece recién al refrescar el token (limitación ya declarada en la spec 003); con `autoRefreshToken: true`, a quien se le quite el claim se le mantiene el acceso hasta el próximo refresco. Limitación conocida y aceptada: esta spec no la resuelve.
- El usuario cierra sesión en otra pestaña: el `BroadcastChannel` del cliente de autenticación (que solo se crea con `persistSession: true`) reparte el cambio y el estado global se actualiza en todas las pestañas. Si el navegador no soporta `BroadcastChannel`, `auth-js` escribe un error en consola y **no hay sincronización**: cada pestaña se actualiza solo al recargar.
- Fallos y doble envío: doble clic en "Ingresar" → el bloqueo produce **una sola** petición de autenticación (sin segundo `signInWithPassword`); error de red al ingresar → mensaje **"No pudimos conectar con el servicio de inicio de sesión. Revisá tu conexión e intentá de nuevo."**, sin sesión creada y con el estado anterior conservado; error de red al resolver la sesión persistida → estado de error con el mensaje de RF-8 y reintento, sin expulsar al administrador ni quedar colgado; `signOut({ scope: 'global' })` con error de red → se encadena `scope: 'local'`, la sesión local se elimina igual y el panel queda protegido.
- Claim `role` con valor inesperado (error de tipeo): la cuenta se comporta como cliente (spec 003), igual que una cuenta auto-registrada: entra bien a `/login`, al resolver se la lleva a `/` y `/admin` la expulsa sin renderizar el panel ni un instante.
- Correo con mayúsculas o espacios: lo decide el servicio de Auth; la interfaz no valida el formato más allá del navegador y nunca muestra el detalle del fallo. Formulario con correo o contraseña vacíos: el navegador lo bloquea por `required` y no se envía la petición.
- Cierre de sesión y botón "atrás": el guard expulsa al usuario; no queda contenido del panel visible. En `/login` con sesión activa: el administrador va a `/admin` sin pedir credenciales y el cliente va a `/` (RF-21); si la sesión expira estando en `/login`, el formulario sigue disponible.
- El panel hoy **no escribe nada** (`AddProductForm` sigue con su TODO): la caducidad del token a mitad de una escritura no aplica todavía; la persistencia del formulario `/admin` sigue fuera de alcance (deuda ya anotada en `MEMORY.md`). Constancia, sin requisitos nuevos.
- Zustand no se puede instalar por un fallo de red: el comportamiento exigido por los RF no cambia. Fallback documentado: la misma interfaz de `useAdminSession` se implementa sobre un Provider de contexto de React (mismo estado, mismo listener único). La compatibilidad con React 19 no está en duda (Zustand 5.x declara `peerDependencies: { react: '>=18.0.0' }` y prueba contra React 19); el fallback es solo por instalación fallida, no por incompatibilidad.

## Fuera de alcance

- Registro de cuentas desde la web, "olvidé mi contraseña", recuperación, confirmación de correo y cualquier otro ajuste de la configuración de Supabase Auth.
- Flujos de cliente (carrito, favoritos, checkout, historial): la cuenta cliente existe y puede autenticarse, pero no tiene funcionalidad propia.
- Gestión de roles y usuarios desde la web: los claims se asignan desde el dashboard (spec 003).
- Persistencia del formulario de `/admin`: sigue sin guardar (deuda aparte en `MEMORY.md`).
- Subida y almacenamiento de imágenes; cualquier cambio en el esquema de la base, en las políticas RLS o en los datos del catálogo.
- Migración a TypeScript, UI-kit nuevo, tests automatizados de interfaz; vista de detalle y carrusel de categorías (specs futuras).
- Mover el Navbar a `/admin` o a `/login`: el Navbar se queda solo en la home (decisión del usuario); el cierre de sesión de `/admin` vive en `AdminPanel`.
- Rediseño visual del catálogo, la home o el panel: los cambios visuales se limitan a los elementos nuevos que exige el alcance.
- Protección de otras rutas: solo `/admin` queda protegida.
- Página de manejo del perfil (cambiar correo, cambiar contraseña, ver la propia cuenta): no existe todavía y queda para una spec futura; hoy el cliente autenticado solo accede al catálogo.

## Criterios de finalización

- Se añade `zustand` a `dependencies` de `package.json`; la aplicación compila, arranca y el análisis estático (`npm run lint`) pasa sin errores.
- Con la cuenta real del administrador, `/login` acepta el correo y la contraseña reales, valida contra Supabase Auth y navega a `/admin`; el panel se muestra (verificación del equipo con acceso al proyecto de Supabase: no es automatizable).
- Con credenciales inválidas: la pantalla muestra exactamente "Correo o contraseña incorrectos.", sin revelar qué parte falló; no se crea sesión. Con una cuenta auto-registrada (sin claim): el ingreso la lleva a `/` y `/admin` por URL directa no muestra el panel y redirige a `/login`; la lectura del catálogo público sigue devolviendo lo mismo que para el anónimo.
- Tras recargar la página con la sesión iniciada, el acceso se conserva sin volver a ingresar (sesión persistente).
- El guard muestra un estado de carga accesible mientras resuelve la sesión y no renderiza el panel ni redirige antes de resolver; con un fallo de red muestra el estado de error con reintento, sin expulsar al administrador.
- El cierre de sesión desde el Navbar y desde el panel invalida la sesión en Supabase con alcance global (con fallback a `local` si la red falla), vacía el estado, expulsa del panel, navega a `/` y deja `/admin` protegida de nuevo; el botón "atrás" no devuelve al contenido protegido.
- En el Navbar: el botón "Administrador" ya no existe; hay un ícono de persona que lleva a `/login`, el botón "Ir al panel" solo aparece para el administrador y el botón "Cerrar sesión" aparece cuando hay sesión. La página `/login` no ofrece registro ni "¿No tenés cuenta?"; en `/admin` y en `/login` no hay Navbar.
- El modal `AdminLogin` y sus estilos `.admin-login*` ya no existen en el código; `src/data/admin.js` se borró; la búsqueda de `lorymar2026`, `ADMIN_CREDENTIALS` y `lorymar-admin` no devuelve resultados en `src/`.
- El catálogo público se sigue cargando con una sola petición y sin reintentos automáticos (actividad de red del navegador), con el cliente anónimo y sin sesión persistida.
- En la consola del navegador **no aparece** el aviso "Multiple GoTrueClient instances detected in the same browser context" al cargar la app: las dos `storageKey` son distintas (comprobado con las constantes exportadas de RF-30).
- Existe un único listener de autenticación y un único cliente de autenticación en toda la aplicación: montar y desmontar varias veces la interfaz no multiplica las llamadas al servicio de Auth.
- Los tests con `node --test` cubren, como mínimo: la función pura `isAdminFromUser` (admin, cliente, claim con valor inesperado, usuario sin `app_metadata`, sin sesión); las transiciones del store (`SIGNED_OUT` → `anonymous` desde cualquier estado incluido `error`; `SIGNED_IN`/`TOKEN_REFRESHED` según haya sesión o no; `error` → `authenticated`/`anonymous` al reintentar); el comportamiento del ingreso con éxito y con error (mensaje genérico, sin detalle del fallo) y el bloqueo del doble envío (una sola invocación de `signInWithPassword` con dos llamadas concurrentes); el cierre de sesión, incluido el fallback de `scope: 'local'` ante error de red; y las constantes de configuración de **ambos** clientes (`CATALOG_CLIENT_OPTIONS` y `AUTH_CLIENT_OPTIONS`), verificando que las dos `storageKey` difieren. Los tests usan un cliente de Supabase falso inyectado, sin red ni credenciales.
- La suite completa de tests pasa; no hay contradicciones entre requisitos; el usuario aprueba la spec.
- `MEMORY.md` se actualiza: la decisión "Sin Zustand" queda sustituida por "Zustand para el estado de autenticación"; se anotan las deudas cerradas (login provisional, modal `AdminLogin`, focus trap) y las que siguen (persistencia del formulario `/admin`, página de manejo del perfil).
- `AGENTS.md` se actualiza: su sección "Estructura" menciona el directorio nuevo `src/stores/` y el store de autenticación.

## Dudas abiertas

Ninguna. Decisiones declaradas (defaults) que el usuario valida al aprobar:

1. **Zustand para el estado de autenticación** (en lugar de Provider de contexto), por el principio 1 de la constitución, por el guard asíncrono que vive fuera del árbol de providers, por el listener único y por la testeabilidad con `node --test` sin React. Se añade `zustand` en versión estable de la serie 5.x (con prefijo `^`); el fallback (Provider de contexto con la misma interfaz de `useAdminSession`) queda anotado solo por fallo de instalación, no por incompatibilidad con React 19.
2. **Ruta del login**: `/login` (general, para administradores y clientes), no `/admin/login`. El guard de `/admin` redirige ahí, no a la home, porque es el destino natural de quien no tiene acceso.
3. **Destino post-ingreso**: según el rol, `/admin` si el claim es `admin` y `/` en cualquier otro caso. No se conserva la ruta de origen.
4. **Cierre de sesión**: alcance **global** con fallback a `local` ante error de red (RF-13), en el Navbar (cuando hay sesión) y en `AdminPanel`; el estado se vacía solo a partir del evento `SIGNED_OUT` y el logout desde el panel navega a `/`.
5. **Mensajes de error**: literales fijos en español — "Correo o contraseña incorrectos." (credenciales inválidas), "No pudimos conectar con el servicio de inicio de sesión. Revisá tu conexión e intentá de nuevo." (fallo de red al ingresar) y "No pudimos verificar tu sesión. Revisá tu conexión e intentá de nuevo." (fallo al resolver la sesión persistida) — sin inspeccionar el código de error del servidor.
6. **Estado de error del guard**: si la resolución de la sesión falla, el guard muestra error con reintento y **no** expulsa ni redirige; solo la resolución efectiva sin sesión de administrador expulsa a `/login`.

## Nota posterior (pendiente de anotar en la spec 003)

Al implementar, añadir al final de `specs/003-user_roles/spec.md` una nota que aclare que su "Fuera de alcance" —el punto "Autenticación real del panel: el login provisional (`sessionStorage`, credenciales demo en el cliente) no cambia; sustituirlo es spec posterior"— queda cubierto y superado por esta spec 004: el login provisional se elimina (se borran `src/data/admin.js`, el modal `AdminLogin` y sus estilos) y el acceso al panel pasa a depender de la sesión de Supabase Auth y del claim `role = 'admin'`. Al final de `specs/002-public_catalog/spec.md`, **una nota breve que remita a la spec 004** (la autenticación del panel, allí fuera de alcance, queda cubierta), sin repetir lo que su nota posterior ya establece sobre la existencia de autenticación y los permisos por rol. El resto de la 002 y de la 003 sigue vigente.
