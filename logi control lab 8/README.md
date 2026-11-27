# LogiControl — Sistema Integrado de Inventario, Despacho y Rutas

## Título del Proyecto y Descripción General
**LogiControl** es una aplicación web interactiva diseñada para resolver la desconexión operativa entre el control de almacén y la gestión de flota de transporte. En muchas operaciones logísticas, el inventario y los envíos se registran en hojas de cálculo separadas, lo que genera despachos sin existencias reales, retrasos en la carga y falta de trazabilidad.

LogiControl centraliza ambos procesos en un solo panel de control: valida automáticamente el stock disponible antes de confirmar cualquier salida, asigna un vehículo y conductor a cada despacho, descuenta las unidades en tiempo real y permite dar seguimiento al ciclo completo de entrega (`Cargando` → `En ruta` → `Entregado`).

## Tecnologías y Librerías Utilizadas
- **HTML5:** Estructura semántica de secciones, tablas accesibles, formularios con atributos de validación y regiones dinámicas (`aria-live`).
- **CSS3:** Sistema de diseño responsivo mediante variables CSS (`:root`), CSS Grid, Flexbox, animaciones sutiles y media queries para escritorio, tablet y móvil.
- **JavaScript (ES6+):** Lógica de negocio modularizada en `app.js` usando `fetch` API, manipulación del DOM, `Intl.NumberFormat`, expresiones regulares para validación de placas y persistencia en `localStorage`.
- **JSON (`data.json`):** Fuente de datos inicial con el catálogo de productos (SKU, stock actual, stock mínimo, ubicación), rutas disponibles y despachos activos.
- **Google Fonts:** Tipografías *Manrope* y *DM Sans* cargadas desde CDN para la jerarquía visual.

## Estructura del Repositorio
- `index.html`: Documento principal que define la portada (*hero*), la sección explicativa del flujo operativo, las tarjetas de métricas, la tabla de inventario, el formulario de registro de despachos y la lista de seguimiento.
- `style.css`: Hoja de estilos completa con la paleta de colores, diseño de tarjetas, tabla responsiva, estados visuales de stock/despacho y menú adaptable.
- `app.js`: Módulo principal de JavaScript encargado de cargar `data.json`, validar formularios, calcular indicadores operativos, filtrar/buscar inventario y persistir cambios en el navegador.
- `data.json`: Archivo de datos iniciales que alimenta productos, rutas y despachos de ejemplo al iniciar la aplicación.
- `public/images/hero-logistica.png`: Imagen principal del muelle de carga mostrada en la sección inicial.
- `README.md`: Documentación técnica y guía de uso del proyecto.

## Instrucciones de Instalación y Configuración
1. **Descargar o descomprimir el proyecto:** Extrae la carpeta del proyecto en tu computadora asegurándote de mantener juntos `index.html`, `style.css`, `app.js`, `data.json` y la carpeta `public/`.
2. **Ejecutar con un servidor local (recomendado):** Para que el navegador cargue `data.json` mediante `fetch()` sin bloqueos de seguridad CORS, abre la carpeta en **Visual Studio Code** y haz clic en **Go Live** (extensión *Live Server*), o ejecuta en terminal:
   ```bash
   python -m http.server 8000
   ```
   Luego abre `http://localhost:8000` en tu navegador.
3. **Apertura directa:** También puedes abrir `index.html` directamente en el navegador; si el navegador bloquea la lectura de `data.json`, la aplicación activará automáticamente sus datos de respaldo internos.

## Guía Rápida de Uso
1. **Consultar indicadores y alertas:** En la sección **Panel**, revisa las tarjetas superiores para ver despachos activos, entregas del día, unidades totales y alertas de stock bajo o agotado.
2. **Filtrar y buscar inventario:** Utiliza el buscador por SKU o nombre, o los botones de filtro (`Todos`, `Disponible`, `Stock bajo`, `Agotado`). Si un producto está en alerta, haz clic en **+ Reabastecer** para sumar stock automáticamente.
3. **Registrar un nuevo despacho:** En **Registro de despacho**, selecciona un producto disponible, ingresa la cantidad (el sistema verificará en vivo si alcanza el stock), escribe la placa en formato `ABC-123`, indica el conductor y elige una ruta. Presiona **Procesar despacho**.
4. **Dar seguimiento a la flota:** En **Despachos activos**, utiliza el botón **Iniciar ruta** y luego **Confirmar entrega** para actualizar el estado del envío en tiempo real.
