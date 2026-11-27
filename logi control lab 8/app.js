"use strict";

const CLAVE_ALMACENAMIENTO = "logiControl.v1";

// Datos de respaldo en caso de abrir el proyecto sin servidor local (file://) o si falla data.json
const DATOS_RESPALDO = {
  entregadosPrevios: 24,
  rutas: [
    "R-01 · Almacén Central → Zona Norte",
    "R-02 · Almacén Central → Zona Sur",
    "R-03 · Almacén Central → Parque Industrial",
    "R-04 · Centro de Distribución → Puerto",
    "R-05 · Centro de Distribución → Zona Este"
  ],
  productos: [
    { sku: "LC-1001", name: "Cajas de cartón corrugado", category: "Embalaje", location: "A-01", stock: 840, minStock: 200, unit: "und" },
    { sku: "LC-1002", name: "Pallets de madera estándar", category: "Carga", location: "A-04", stock: 96, minStock: 120, unit: "und" },
    { sku: "LC-1003", name: "Film stretch industrial", category: "Embalaje", location: "B-02", stock: 310, minStock: 80, unit: "rollos" },
    { sku: "LC-1004", name: "Agua mineral 625 ml", category: "Consumo", location: "C-07", stock: 0, minStock: 150, unit: "packs" },
    { sku: "LC-1005", name: "Aceite vegetal 1 L", category: "Consumo", location: "C-03", stock: 1240, minStock: 300, unit: "und" },
    { sku: "LC-1006", name: "Detergente industrial 5 kg", category: "Limpieza", location: "D-01", stock: 45, minStock: 60, unit: "bolsas" },
    { sku: "LC-1007", name: "Cinta de embalaje 48 mm", category: "Embalaje", location: "B-05", stock: 520, minStock: 100, unit: "rollos" },
    { sku: "LC-1008", name: "Arroz extra 50 kg", category: "Consumo", location: "E-02", stock: 210, minStock: 90, unit: "sacos" }
  ],
  despachos: [
    { id: "DSP-0421", sku: "LC-1005", productName: "Aceite vegetal 1 L", quantity: 180, unit: "und", plate: "BXR-482", driver: "Carla Méndez", route: "R-01 · Almacén Central → Zona Norte", status: "en-ruta", createdAt: "08:15" },
    { id: "DSP-0422", sku: "LC-1001", productName: "Cajas de cartón corrugado", quantity: 120, unit: "und", plate: "AKT-209", driver: "Jorge Salinas", route: "R-03 · Almacén Central → Parque Industrial", status: "cargando", createdAt: "09:02" },
    { id: "DSP-0423", sku: "LC-1008", productName: "Arroz extra 50 kg", quantity: 40, unit: "sacos", plate: "CFM-715", driver: "Lucía Paredes", route: "R-04 · Centro de Distribución → Puerto", status: "en-ruta", createdAt: "09:40" }
  ]
};

const estadoSistema = {
  productos: [],
  despachos: [],
  rutas: [],
  entregadosPrevios: 24,
  filtroActivo: "todos",
  textoBusqueda: ""
};

const obtenerElementoPorId = (id) => document.getElementById(id);
const formatoNumerico = new Intl.NumberFormat("es");
let temporizadorToast;

/**
 * Escapa caracteres especiales HTML para evitar inyección de código al renderizar texto dinámico.
 */
function escaparHTML(valor) {
  const mapaEscape = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(valor ?? "").replace(/[&<>"']/g, (caracter) => mapaEscape[caracter]);
}

/**
 * Determina el estado de inventario de un producto según su stock actual y mínimo.
 */
function calcularEstadoStock(producto) {
  if (producto.stock <= 0) return "agotado";
  if (producto.stock <= producto.minStock) return "bajo";
  return "disponible";
}

/**
 * Calcula el porcentaje visual de stock evitando divisiones por cero si minStock es 0 o inválido.
 */
function calcularPorcentajeStock(producto) {
  if (!Number.isFinite(producto.minStock) || producto.minStock <= 0) {
    return producto.stock > 0 ? 100 : 0;
  }
  const porcentaje = Math.round((producto.stock / (producto.minStock * 3)) * 100);
  return Math.max(0, Math.min(100, porcentaje));
}

/**
 * Persiste el inventario y los despachos actuales en localStorage.
 */
function guardarEstadoEnNavegador() {
  try {
    const respaldo = {
      productos: estadoSistema.productos,
      despachos: estadoSistema.despachos
    };
    localStorage.setItem(CLAVE_ALMACENAMIENTO, JSON.stringify(respaldo));
  } catch (error) {
    mostrarNotificacion("No se pudo guardar en este navegador. Revisa el espacio disponible.");
  }
}

/**
 * Intenta recuperar el estado guardado previamente en localStorage validando su estructura.
 */
function cargarEstadoGuardado() {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE_ALMACENAMIENTO) || "null");
    const productosValidos = guardado && Array.isArray(guardado.productos);
    const despachosValidos = guardado && Array.isArray(guardado.despachos);

    if (productosValidos && despachosValidos) {
      estadoSistema.productos = guardado.productos;
      estadoSistema.despachos = guardado.despachos;
      return true;
    }
  } catch (error) {
    localStorage.removeItem(CLAVE_ALMACENAMIENTO);
  }
  return false;
}

/**
 * Carga los datos iniciales desde data.json con respaldo seguro si el archivo no está disponible.
 */
async function cargarDatosIniciales() {
  try {
    const respuesta = await fetch("data.json", { cache: "no-store" });
    if (!respuesta.ok) throw new Error("No fue posible leer data.json");

    const datosJson = await respuesta.json();
    estadoSistema.rutas = Array.isArray(datosJson.routes) ? datosJson.routes : DATOS_RESPALDO.rutas;
    estadoSistema.entregadosPrevios = Number.isFinite(datosJson.deliveredEarlierToday)
      ? datosJson.deliveredEarlierToday
      : DATOS_RESPALDO.entregadosPrevios;

    if (!cargarEstadoGuardado()) {
      estadoSistema.productos = Array.isArray(datosJson.products) ? datosJson.products : DATOS_RESPALDO.productos;
      estadoSistema.despachos = Array.isArray(datosJson.dispatches) ? datosJson.dispatches : DATOS_RESPALDO.despachos;
    }
  } catch (error) {
    estadoSistema.rutas = DATOS_RESPALDO.rutas;
    estadoSistema.entregadosPrevios = DATOS_RESPALDO.entregadosPrevios;
    if (!cargarEstadoGuardado()) {
      estadoSistema.productos = DATOS_RESPALDO.productos;
      estadoSistema.despachos = DATOS_RESPALDO.despachos;
    }
  }
  renderizarPanelCompleto();
}

/**
 * Calcula los indicadores clave de operación para las tarjetas superiores del panel.
 */
function calcularResumenOperativo() {
  const enCarga = estadoSistema.despachos.filter((despacho) => despacho.status === "cargando").length;
  const enRuta = estadoSistema.despachos.filter((despacho) => despacho.status === "en-ruta").length;
  const entregados = estadoSistema.entregadosPrevios + estadoSistema.despachos.filter((despacho) => despacho.status === "entregado").length;
  const unidadesTotales = estadoSistema.productos.reduce((acumulado, producto) => acumulado + producto.stock, 0);
  const stockBajo = estadoSistema.productos.filter((producto) => calcularEstadoStock(producto) === "bajo").length;
  const agotados = estadoSistema.productos.filter((producto) => calcularEstadoStock(producto) === "agotado").length;

  return { enCarga, enRuta, entregados, unidadesTotales, stockBajo, agotados };
}

/**
 * Renderiza las cuatro tarjetas de métricas operativas.
 */
function renderizarMetricas() {
  const resumen = calcularResumenOperativo();
  obtenerElementoPorId("metrics").innerHTML = `
    <article class="metric-card metric-primary"><div class="metric-top">Despachos activos <span class="metric-symbol" aria-hidden="true">↗</span></div><p class="metric-value">${resumen.enCarga + resumen.enRuta}</p><div class="metric-foot"><span class="metric-tag">${resumen.enCarga} cargando</span><span class="metric-tag">${resumen.enRuta} en ruta</span></div></article>
    <article class="metric-card"><div class="metric-top">Entregados hoy <span class="metric-symbol" aria-hidden="true">✓</span></div><p class="metric-value">${resumen.entregados}</p><div class="metric-foot">96.4% dentro de la ventana horaria</div></article>
    <article class="metric-card"><div class="metric-top">Unidades en almacén <span class="metric-symbol" aria-hidden="true">▤</span></div><p class="metric-value">${formatoNumerico.format(resumen.unidadesTotales)}</p><div class="metric-foot"><button class="metric-click" type="button" data-metric-filter="todos">${estadoSistema.productos.length} SKU registrados · ver todos</button></div></article>
    <article class="metric-card metric-alert"><div class="metric-top">Alertas de stock <span class="metric-symbol" aria-hidden="true">!</span></div><p class="metric-value">${resumen.stockBajo + resumen.agotados}</p><div class="metric-foot"><button class="metric-tag metric-click" type="button" data-metric-filter="bajo">${resumen.stockBajo} bajo mínimo</button><button class="metric-tag metric-click" type="button" data-metric-filter="agotado">${resumen.agotados} agotados</button></div></article>`;
}

/**
 * Renderiza los botones de filtro por estado con el conteo actualizado de productos.
 */
function renderizarFiltrosInventario() {
  const conteos = { disponible: 0, bajo: 0, agotado: 0 };
  estadoSistema.productos.forEach((producto) => {
    conteos[calcularEstadoStock(producto)] += 1;
  });

  const opcionesFiltro = [
    ["todos", "Todos", estadoSistema.productos.length],
    ["disponible", "Disponible", conteos.disponible],
    ["bajo", "Stock bajo", conteos.bajo],
    ["agotado", "Agotado", conteos.agotado]
  ];

  obtenerElementoPorId("inventory-filters").innerHTML = opcionesFiltro
    .map(([valor, etiqueta, cantidad]) => `<button class="filter-button" type="button" data-filter="${valor}" aria-pressed="${estadoSistema.filtroActivo === valor}">${etiqueta} (${cantidad})</button>`)
    .join("");
}

/**
 * Filtra la lista de productos según el estado seleccionado y el término de búsqueda.
 */
function obtenerProductosFiltrados() {
  const consulta = estadoSistema.textoBusqueda.trim().toLocaleLowerCase("es");
  return estadoSistema.productos.filter((producto) => {
    const coincideEstado = estadoSistema.filtroActivo === "todos" || calcularEstadoStock(producto) === estadoSistema.filtroActivo;
    const coincideTexto = !consulta || [producto.name, producto.sku, producto.category]
      .some((campo) => String(campo).toLocaleLowerCase("es").includes(consulta));
    return coincideEstado && coincideTexto;
  });
}

/**
 * Construye el HTML de una fila individual para la tabla de inventario.
 */
function construirFilaProductoHTML(producto) {
  const etiquetasEstado = { disponible: "Disponible", bajo: "Stock bajo", agotado: "Agotado" };
  const estado = calcularEstadoStock(producto);
  const porcentaje = calcularPorcentajeStock(producto);
  const claseEstado = estado === "disponible" ? "status-available" : estado === "bajo" ? "status-low" : "status-out";
  const botonReabastecer = estado !== "disponible"
    ? `<button class="restock-button" type="button" data-restock="${escaparHTML(producto.sku)}">+ Reabastecer</button>`
    : "";

  return `<tr><td class="sku-cell">${escaparHTML(producto.sku)}</td><td><span class="product-name">${escaparHTML(producto.name)}</span><span class="product-category">${escaparHTML(producto.category)}</span></td><td class="location-cell">${escaparHTML(producto.location)}</td><td class="stock-cell"><span class="stock-number">${formatoNumerico.format(producto.stock)} <span class="stock-unit">${escaparHTML(producto.unit)}</span></span><span class="stock-meter ${estado === "disponible" ? "" : "is-alert"}" role="meter" aria-label="Nivel de stock" aria-valuenow="${porcentaje}" aria-valuemin="0" aria-valuemax="100"><span style="width:${porcentaje}%"></span></span></td><td class="numeric">${formatoNumerico.format(producto.minStock)}</td><td><span class="status-badge ${claseEstado}">${etiquetasEstado[estado]}</span></td><td>${botonReabastecer}</td></tr>`;
}

/**
 * Renderiza la tabla de inventario y el contador de resultados visibles.
 */
function renderizarInventario() {
  const productosVisibles = obtenerProductosFiltrados();
  const filasHTML = productosVisibles.map(construirFilaProductoHTML);

  obtenerElementoPorId("inventory-rows").innerHTML = filasHTML.length
    ? filasHTML.join("")
    : '<tr><td class="empty-row" colspan="7">No hay productos que coincidan con el filtro seleccionado.</td></tr>';

  obtenerElementoPorId("inventory-count").textContent = `Mostrando ${productosVisibles.length} de ${estadoSistema.productos.length} productos`;
}

/**
 * Actualiza los selectores de producto y ruta en el formulario de despacho.
 */
function renderizarOpcionesFormulario() {
  const selectProducto = obtenerElementoPorId("product-select");
  const skuSeleccionado = selectProducto.value;

  selectProducto.innerHTML = '<option value="">Selecciona un producto…</option>' + estadoSistema.productos.map((producto) => {
    const sinStock = producto.stock <= 0;
    const textoStock = sinStock ? "Agotado" : `${formatoNumerico.format(producto.stock)} ${escaparHTML(producto.unit)}`;
    return `<option value="${escaparHTML(producto.sku)}" ${sinStock ? "disabled" : ""}>${escaparHTML(producto.sku)} · ${escaparHTML(producto.name)} — ${textoStock}</option>`;
  }).join("");

  if (estadoSistema.productos.some((producto) => producto.sku === skuSeleccionado && producto.stock > 0)) {
    selectProducto.value = skuSeleccionado;
  }

  const selectRuta = obtenerElementoPorId("route");
  const rutaSeleccionada = selectRuta.value;
  selectRuta.innerHTML = '<option value="">Selecciona una ruta…</option>' + estadoSistema.rutas
    .map((ruta) => `<option value="${escaparHTML(ruta)}">${escaparHTML(ruta)}</option>`)
    .join("");

  if (estadoSistema.rutas.includes(rutaSeleccionada)) {
    selectRuta.value = rutaSeleccionada;
  }

  actualizarVistaPreviaStock();
}

/**
 * Ordena los despachos mostrando primero los activos (cargando y en ruta) y al final los entregados.
 */
function ordenarDespachosPorPrioridad() {
  const activos = estadoSistema.despachos.filter((despacho) => despacho.status !== "entregado");
  const entregados = estadoSistema.despachos.filter((despacho) => despacho.status === "entregado");
  return { activos, ordenados: [...activos, ...entregados] };
}

/**
 * Construye la tarjeta HTML de seguimiento para un despacho individual.
 */
function construirTarjetaDespachoHTML(despacho) {
  const accionesPorEstado = { cargando: "Iniciar ruta", "en-ruta": "Confirmar entrega" };
  const etiquetasEstado = { cargando: "Cargando", "en-ruta": "En ruta", entregado: "Entregado" };
  const bloqueAccion = accionesPorEstado[despacho.status]
    ? `<button class="dispatch-action" type="button" data-advance="${escaparHTML(despacho.id)}">${accionesPorEstado[despacho.status]}</button>`
    : '<p class="delivered-note">Entrega confirmada</p>';

  return `<article class="dispatch-item"><div class="dispatch-top"><div><p class="dispatch-id">${escaparHTML(despacho.id)}</p><p class="dispatch-product">${formatoNumerico.format(despacho.quantity)} ${escaparHTML(despacho.unit)} · ${escaparHTML(despacho.productName)}</p></div><span class="dispatch-status status-${escaparHTML(despacho.status)}">${etiquetasEstado[despacho.status] || escaparHTML(despacho.status)}</span></div><dl class="dispatch-details"><div><dt>Vehículo</dt><dd>${escaparHTML(despacho.plate)}</dd></div><div><dt>Conductor</dt><dd>${escaparHTML(despacho.driver)}</dd></div><div><dt>Ruta</dt><dd>${escaparHTML(despacho.route)}</dd></div><div><dt>Registro</dt><dd>${escaparHTML(despacho.createdAt)}</dd></div></dl>${bloqueAccion}</article>`;
}

/**
 * Renderiza la lista de despachos y actualiza el contador circular de salidas activas.
 */
function renderizarDespachos() {
  const { activos, ordenados } = ordenarDespachosPorPrioridad();
  const contador = obtenerElementoPorId("active-count");
  contador.textContent = String(activos.length);
  contador.setAttribute("aria-label", `${activos.length} despachos activos`);

  obtenerElementoPorId("dispatch-list").innerHTML = ordenados.length
    ? ordenados.map(construirTarjetaDespachoHTML).join("")
    : '<p class="no-dispatches">Todavía no hay despachos registrados.</p>';
}

/**
 * Sincroniza todos los componentes visuales del panel con el estado actual.
 */
function renderizarPanelCompleto() {
  renderizarMetricas();
  renderizarFiltrosInventario();
  renderizarInventario();
  renderizarOpcionesFormulario();
  renderizarDespachos();
}

/**
 * Muestra una vista previa en tiempo real del impacto del despacho sobre el stock disponible.
 */
function actualizarVistaPreviaStock() {
  const producto = estadoSistema.productos.find((item) => item.sku === obtenerElementoPorId("product-select").value);
  const cantidad = Number(obtenerElementoPorId("quantity").value);
  const vistaPrevia = obtenerElementoPorId("stock-preview");
  const pistaCantidad = obtenerElementoPorId("quantity-hint");

  if (producto) {
    pistaCantidad.textContent = `Disponible: ${formatoNumerico.format(producto.stock)} ${producto.unit}`;
    if (Number.isInteger(cantidad) && cantidad > 0) {
      const excedeStock = cantidad > producto.stock;
      const stockRestante = producto.stock - cantidad;
      vistaPrevia.hidden = false;
      vistaPrevia.classList.toggle("is-blocked", excedeStock);
      vistaPrevia.textContent = excedeStock
        ? `Despacho bloqueado: faltan ${formatoNumerico.format(cantidad - producto.stock)} ${producto.unit} para cubrir el pedido.`
        : `Stock verificado. Quedarán ${formatoNumerico.format(stockRestante)} ${producto.unit} en almacén${stockRestante <= producto.minStock ? " (por debajo del mínimo; se generará una alerta de reposición)" : ""}.`;
      return;
    }
  } else {
    pistaCantidad.textContent = "Unidades a despachar";
  }

  vistaPrevia.hidden = true;
  vistaPrevia.textContent = "";
  vistaPrevia.classList.remove("is-blocked");
}

/**
 * Asigna o limpia el mensaje de error accesible en un campo del formulario.
 */
function mostrarErrorCampo(campo, mensaje) {
  const entrada = obtenerElementoPorId(campo === "sku" ? "product-select" : campo);
  const contenedorError = document.querySelector(`[data-error="${campo}"]`);
  if (entrada) entrada.setAttribute("aria-invalid", String(Boolean(mensaje)));
  if (contenedorError) contenedorError.textContent = mensaje || "";
}

/**
 * Limpia todos los mensajes de error del formulario de despacho.
 */
function limpiarErroresFormulario() {
  ["sku", "quantity", "plate", "driver", "route"].forEach((campo) => mostrarErrorCampo(campo, ""));
}

/**
 * Valida los datos ingresados en el formulario de despacho y retorna el resultado limpio.
 */
function validarFormularioDespacho() {
  const sku = obtenerElementoPorId("product-select").value;
  const cantidad = Number(obtenerElementoPorId("quantity").value);
  const placa = obtenerElementoPorId("plate").value.trim().toUpperCase();
  const conductor = obtenerElementoPorId("driver").value.trim();
  const ruta = obtenerElementoPorId("route").value;
  const producto = estadoSistema.productos.find((item) => item.sku === sku);
  let esValido = true;

  if (!producto) {
    mostrarErrorCampo("sku", "Selecciona un producto del inventario.");
    esValido = false;
  }

  if (!Number.isInteger(cantidad) || cantidad <= 0) {
    mostrarErrorCampo("quantity", "Ingresa una cantidad entera mayor a 0.");
    esValido = false;
  } else if (producto && cantidad > producto.stock) {
    mostrarErrorCampo("quantity", `Stock insuficiente: solo hay ${formatoNumerico.format(producto.stock)} ${producto.unit} disponibles.`);
    esValido = false;
  }

  if (!/^[A-Z0-9]{3}-[A-Z0-9]{3,4}$/.test(placa)) {
    mostrarErrorCampo("plate", "Formato inválido. Ejemplo: ABC-123.");
    esValido = false;
  }

  if (conductor.length < 3 || !/[a-zA-ZÁÉÍÓÚáéíóúÑñ]/.test(conductor)) {
    mostrarErrorCampo("driver", "Ingresa un nombre de conductor válido (mínimo 3 letras).");
    esValido = false;
  }

  if (!ruta) {
    mostrarErrorCampo("route", "Selecciona una ruta de entrega.");
    esValido = false;
  }

  return { esValido, producto, cantidad, placa, conductor, ruta };
}

/**
 * Genera el siguiente código correlativo de despacho (ej. DSP-0424).
 */
function generarIdDespacho() {
  const numeroMaximo = Math.max(421, ...estadoSistema.despachos.map((item) => Number(item.id.slice(4)) || 0));
  return `DSP-${String(numeroMaximo + 1).padStart(4, "0")}`;
}

/**
 * Procesa el envío del formulario, descuenta el stock y registra el nuevo despacho.
 */
function procesarCreacionDespacho(evento) {
  evento.preventDefault();
  limpiarErroresFormulario();

  const { esValido, producto, cantidad, placa, conductor, ruta } = validarFormularioDespacho();
  if (!esValido) return;

  const nuevoDespacho = {
    id: generarIdDespacho(),
    sku: producto.sku,
    productName: producto.name,
    quantity: cantidad,
    unit: producto.unit,
    plate: placa,
    driver: conductor,
    route: ruta,
    status: "cargando",
    createdAt: new Intl.DateTimeFormat("es", { hour: "2-digit", minute: "2-digit" }).format(new Date())
  };

  producto.stock -= cantidad;
  estadoSistema.despachos.unshift(nuevoDespacho);
  guardarEstadoEnNavegador();
  obtenerElementoPorId("dispatch-form").reset();
  limpiarErroresFormulario();
  renderizarPanelCompleto();
  mostrarNotificacion(`${nuevoDespacho.id} registrado. Se descontaron ${formatoNumerico.format(cantidad)} ${producto.unit} de ${producto.name}.`);
}

/**
 * Muestra una notificación temporal (toast) en la esquina inferior derecha.
 */
function mostrarNotificacion(mensaje) {
  const toast = obtenerElementoPorId("toast");
  toast.textContent = mensaje;
  toast.classList.add("is-visible");
  window.clearTimeout(temporizadorToast);
  temporizadorToast = window.setTimeout(() => toast.classList.remove("is-visible"), 3800);
}

/**
 * Configura la apertura y cierre del menú de navegación móvil.
 */
function vincularEventosMenu() {
  obtenerElementoPorId("menu-toggle").addEventListener("click", (evento) => {
    const boton = evento.currentTarget;
    const estaAbierto = boton.getAttribute("aria-expanded") === "true";
    boton.setAttribute("aria-expanded", String(!estaAbierto));
    boton.setAttribute("aria-label", estaAbierto ? "Abrir menú" : "Cerrar menú");
    obtenerElementoPorId("main-nav").classList.toggle("is-open", !estaAbierto);
  });

  obtenerElementoPorId("main-nav").addEventListener("click", (evento) => {
    if (evento.target.closest("a")) {
      obtenerElementoPorId("main-nav").classList.remove("is-open");
      obtenerElementoPorId("menu-toggle").setAttribute("aria-expanded", "false");
      obtenerElementoPorId("menu-toggle").setAttribute("aria-label", "Abrir menú");
    }
  });
}

/**
 * Configura búsqueda, filtros por estado y reabastecimiento rápido de inventario.
 */
function vincularEventosInventario() {
  obtenerElementoPorId("inventory-search").addEventListener("input", (evento) => {
    estadoSistema.textoBusqueda = evento.target.value;
    renderizarInventario();
  });

  obtenerElementoPorId("inventory-filters").addEventListener("click", (evento) => {
    const boton = evento.target.closest("[data-filter]");
    if (!boton) return;
    estadoSistema.filtroActivo = boton.dataset.filter;
    renderizarFiltrosInventario();
    renderizarInventario();
  });

  obtenerElementoPorId("metrics").addEventListener("click", (evento) => {
    const boton = evento.target.closest("[data-metric-filter]");
    if (!boton) return;
    estadoSistema.filtroActivo = boton.dataset.metricFilter;
    renderizarFiltrosInventario();
    renderizarInventario();
    obtenerElementoPorId("inventario").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  obtenerElementoPorId("inventory-rows").addEventListener("click", (evento) => {
    const boton = evento.target.closest("[data-restock]");
    if (!boton) return;
    const producto = estadoSistema.productos.find((item) => item.sku === boton.dataset.restock);
    if (!producto) return;
    producto.stock += producto.minStock * 2;
    guardarEstadoEnNavegador();
    renderizarPanelCompleto();
    mostrarNotificacion(`${producto.name}: stock reabastecido a ${formatoNumerico.format(producto.stock)} ${producto.unit}.`);
  });
}

/**
 * Configura el formulario de nuevo despacho y el avance de estado de despachos activos.
 *   if (!despacho) return;
    despacho.status = despacho.status === "cargando" ? "en-ruta" : "entregado";
    guardarEstadoEnNavegador();
    renderizarPanelCompleto();
    mostrarNotificacion(`${despacho.id}: estado actualizado a ${despacho.status === "en-ruta" ? "En ruta" : "Entregado"}.`);
  });

  obtenerElementoPorId("dispatch-form").addEventListener("submit", procesarCreacionDespacho);
  obtenerElementoPorId("product-select").addEventListener("change", actualizarVistaPreviaStock);
  obtenerElementoPorId("quantity").addEventListener("input", actualizarVistaPreviaStock);
  obtenerElementoPorId("plate").addEventListener("input", (evento) => {
    evento.target.value = evento.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 8);
  });
}

/**
 * Inicializa todos los listeners de la interfaz al cargar el documento.
 */
function inicializarEventos() {
  vincularEventosMenu();
  vincularEventosInventario();
  vincularEventosDespacho();
}

document.addEventListener("DOMContentLoaded", () => {
  inicializarEventos();
  cargarDatosIniciales();
});/
function vincularEventosDespacho() {
  obtenerElementoPorId("dispatch-list").addEventListener("click", (evento) => {
    const boton = evento.target.closest("[data-advance]");
    if (!boton) return;
    const despacho = estadoSistema.despachos.find((item) => item.id === boton.dataset.advance);