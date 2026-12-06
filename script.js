// Lógica del sitio: carta, carrito, paneles, tema y horario.
(function () {
  "use strict";

  var DATOS = window.DATOS;
  var NEGOCIO = DATOS.negocio;

  var CLAVE_CARRITO = "rincon.carrito.v1";
  var CLAVE_TEMA = "rincon.tema";
  var MAXIMO = 99;

  var GLIFOS = {
    cafes: "#glifo-cafes",
    desayunos: "#glifo-desayunos",
    meriendas: "#glifo-meriendas",
    frias: "#glifo-frias",
  };

  var elementos = {
    filtros: document.getElementById("filtros"),
    busqueda: document.getElementById("busqueda"),
    lista: document.getElementById("lista-productos"),
    sinResultados: document.getElementById("carta-vacio"),

    botonCarrito: document.getElementById("boton-carrito"),
    contador: document.getElementById("contador-carrito"),
    masUno: document.getElementById("mas-uno"),
    panelCarrito: document.getElementById("carrito-panel"),
    items: document.getElementById("carrito-items"),
    carritoVacio: document.getElementById("carrito-vacio"),
    subtotal: document.getElementById("subtotal"),
    notaPedido: document.getElementById("nota-pedido"),
    pedidoEnLinea: document.getElementById("pedido-en-linea"),
    pedidoWhatsapp: document.getElementById("pedido-whatsapp"),
    continuarAplicacion: document.getElementById("continuar-aplicacion"),
    form: document.getElementById("form-pedido"),
    error: document.getElementById("error-pedido"),
    vaciar: document.getElementById("vaciar-carrito"),
    confirmacion: document.getElementById("confirmacion"),
    resumen: document.getElementById("resumen-pedido"),
    copiar: document.getElementById("copiar-pedido"),

    botonMenu: document.getElementById("boton-menu"),
    panelMenu: document.getElementById("panel-menu"),
    panelInfo: document.getElementById("panel-info"),
    velo: document.getElementById("velo"),

    botonTema: document.getElementById("boton-tema"),

    estadoCabecera: document.getElementById("estado-cabecera"),
    estadoTexto: document.getElementById("estado-texto"),
    estadoHorario: document.getElementById("estado-horario"),

    enlaceMapa: document.getElementById("enlace-mapa"),
    enlaceTelefono: document.getElementById("enlace-telefono"),

    anuncio: document.getElementById("anuncio"),
    anio: document.getElementById("anio"),
  };

  var estado = {
    carrito: [],          // [{ id: "espresso", cantidad: 2 }]
    filtro: "todos",
    busqueda: "",
    panel: null,          // "menu" | "info" | "carrito"
  };

  var focoOrigen = null;
  var transicionEnCurso = false;
  var temaActual = "claro";

  var paneles = {
    menu: elementos.panelMenu,
    info: elementos.panelInfo,
    carrito: elementos.panelCarrito,
  };

  var botonesPanel = {
    menu: elementos.botonMenu,
    carrito: elementos.botonCarrito,
  };

  /* ---------- Utilidades ---------- */

  function formatearPrecio(valor) {
    var numero = String(Math.round(valor)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return numero + " CUP";
  }

  function normalizar(texto) {
    return texto
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function buscarProducto(id) {
    for (var i = 0; i < DATOS.productos.length; i++) {
      if (DATOS.productos[i].id === id) return DATOS.productos[i];
    }
    return null;
  }

  function totalUnidades() {
    return estado.carrito.reduce(function (suma, linea) {
      return suma + linea.cantidad;
    }, 0);
  }

  function anunciar(texto) {
    if (!elementos.anuncio) return;
    elementos.anuncio.textContent = texto;
  }

  /* ---------- Almacenamiento ---------- */

  function leerCarrito() {
    try {
      var guardado = JSON.parse(localStorage.getItem(CLAVE_CARRITO) || "[]");
      if (!Array.isArray(guardado)) return [];

      // Se descartan entradas que ya no existan en la carta.
      return guardado
        .filter(function (linea) {
          return linea && buscarProducto(linea.id) && linea.cantidad > 0;
        })
        .map(function (linea) {
          return { id: linea.id, cantidad: Math.min(linea.cantidad, MAXIMO) };
        });
    } catch (error) {
      return [];
    }
  }

  function guardarCarrito() {
    try {
      localStorage.setItem(CLAVE_CARRITO, JSON.stringify(estado.carrito));
    } catch (error) {
      // Sin almacenamiento disponible el carrito sigue funcionando en memoria.
    }
  }

  /* ---------- Carta ---------- */

  function crearFiltros() {
    var opciones = [{ id: "todos", nombre: "Todo" }].concat(DATOS.categorias);

    opciones.forEach(function (categoria) {
      var boton = document.createElement("button");
      boton.type = "button";
      boton.className = "filtro";
      boton.textContent = categoria.nombre;
      boton.dataset.categoria = categoria.id;
      boton.setAttribute("aria-pressed", String(categoria.id === estado.filtro));

      boton.addEventListener("click", function () {
        estado.filtro = categoria.id;
        elementos.filtros.querySelectorAll(".filtro").forEach(function (otro) {
          otro.setAttribute("aria-pressed", String(otro === boton));
        });
        pintarCarta();
      });

      elementos.filtros.appendChild(boton);
    });
  }

  function productosVisibles() {
    var termino = normalizar(estado.busqueda.trim());

    return DATOS.productos.filter(function (producto) {
      var coincideCategoria =
        estado.filtro === "todos" || producto.categoria === estado.filtro;

      var coincideTexto =
        !termino ||
        normalizar(producto.nombre).indexOf(termino) !== -1 ||
        normalizar(producto.descripcion).indexOf(termino) !== -1;

      return coincideCategoria && coincideTexto;
    });
  }

  function pintarGlifo(caja, categoria) {
    var glifo = GLIFOS[categoria] || GLIFOS.cafes;
    caja.innerHTML =
      '<svg class="producto-glifo" viewBox="0 0 24 24"><use href="' +
      glifo +
      '"></use></svg>';
  }

  function crearFoto(producto) {
    var caja = document.createElement("div");
    caja.className = "producto-foto";
    caja.setAttribute("aria-hidden", "true");

    if (producto.imagen) {
      var imagen = document.createElement("img");
      imagen.src = producto.imagen;
      imagen.alt = "";
      imagen.loading = "lazy";
      imagen.decoding = "async";
      imagen.width = 88;
      imagen.height = 88;
      // Si la foto no existe o no carga, la tarjeta vuelve a su glifo en vez
      // de dejar un hueco vacío. Así una ruta mal escrita no rompe la carta.
      imagen.addEventListener("error", function () {
        imagen.remove();
        pintarGlifo(caja, producto.categoria);
      });
      caja.appendChild(imagen);
      return caja;
    }

    pintarGlifo(caja, producto.categoria);
    return caja;
  }

  function crearTarjetaProducto(producto, indice) {
    var articulo = document.createElement("article");
    articulo.className = "producto";
    articulo.dataset.categoria = producto.categoria;
    articulo.style.setProperty("--retraso", (indice % 10) * 40 + "ms");

    articulo.appendChild(crearFoto(producto));

    var cuerpo = document.createElement("div");
    cuerpo.className = "producto-cuerpo";

    var fila = document.createElement("div");
    fila.className = "producto-fila";

    var titulo = document.createElement("h3");
    titulo.textContent = producto.nombre;

    var precio = document.createElement("span");
    precio.className = "producto-precio";
    precio.textContent = formatearPrecio(producto.precio);

    fila.appendChild(titulo);
    fila.appendChild(precio);

    var descripcion = document.createElement("p");
    descripcion.className = "producto-descripcion";
    descripcion.textContent = producto.descripcion;

    var pie = document.createElement("div");
    pie.className = "producto-pie";

    if (producto.etiqueta) {
      var etiqueta = document.createElement("span");
      etiqueta.className = "etiqueta";
      etiqueta.textContent = producto.etiqueta;
      pie.appendChild(etiqueta);
    }

    var boton = document.createElement("button");
    boton.type = "button";
    boton.className = "añadir";
    boton.textContent = "Añadir";
    boton.setAttribute("aria-label", "Añadir " + producto.nombre + " al pedido");
    boton.addEventListener("click", function () {
      agregarAlCarrito(producto.id, boton);
    });

    pie.appendChild(boton);

    cuerpo.appendChild(fila);
    cuerpo.appendChild(descripcion);
    cuerpo.appendChild(pie);
    articulo.appendChild(cuerpo);

    return articulo;
  }

  function pintarCarta() {
    var productos = productosVisibles();

    elementos.lista.replaceChildren();
    productos.forEach(function (producto, indice) {
      elementos.lista.appendChild(crearTarjetaProducto(producto, indice));
    });

    elementos.sinResultados.hidden = productos.length > 0;
  }

  /* ---------- Realimentación breve ---------- */

  function marcarAnadido(boton) {
    if (!boton) return;

    boton.dataset.estado = "hecho";
    boton.textContent = "Añadido";

    window.clearTimeout(boton._temporizador);
    boton._temporizador = window.setTimeout(function () {
      delete boton.dataset.estado;
      boton.textContent = "Añadir";
    }, 1200);
  }

  function celebrar() {
    var boton = elementos.botonCarrito;

    boton.classList.remove("salto");
    void boton.offsetWidth;
    boton.classList.add("salto");

    elementos.masUno.classList.remove("va");
    void elementos.masUno.offsetWidth;
    elementos.masUno.classList.add("va");

    window.setTimeout(function () {
      boton.classList.remove("salto");
    }, 480);
  }

  /* ---------- Carrito ---------- */

  function cantidadEnCarrito(id) {
    for (var i = 0; i < estado.carrito.length; i++) {
      if (estado.carrito[i].id === id) return estado.carrito[i].cantidad;
    }
    return 0;
  }

  function agregarAlCarrito(id, boton) {
    var producto = buscarProducto(id);
    if (!producto) return;

    if (cantidadEnCarrito(id) === 0) {
      estado.carrito.push({ id: id, cantidad: 1 });
    } else {
      for (var i = 0; i < estado.carrito.length; i++) {
        if (estado.carrito[i].id === id) {
          estado.carrito[i].cantidad = Math.min(
            estado.carrito[i].cantidad + 1,
            MAXIMO
          );
        }
      }
    }

    guardarCarrito();
    pintarCarrito();
    celebrar();
    marcarAnadido(boton);
    anunciar(
      producto.nombre + " añadido. " + totalUnidades() + " productos en el pedido."
    );
  }

  function cambiarCantidad(id, diferencia) {
    for (var i = 0; i < estado.carrito.length; i++) {
      if (estado.carrito[i].id !== id) continue;

      estado.carrito[i].cantidad += diferencia;

      if (estado.carrito[i].cantidad <= 0) {
        estado.carrito.splice(i, 1);
      } else if (estado.carrito[i].cantidad > MAXIMO) {
        estado.carrito[i].cantidad = MAXIMO;
      }
      break;
    }

    guardarCarrito();
    pintarCarrito();
  }

  function quitarDelCarrito(id) {
    estado.carrito = estado.carrito.filter(function (linea) {
      return linea.id !== id;
    });
    guardarCarrito();
    pintarCarrito();
  }

  function totalDelCarrito() {
    return estado.carrito.reduce(function (total, linea) {
      var producto = buscarProducto(linea.id);
      return total + (producto ? producto.precio * linea.cantidad : 0);
    }, 0);
  }

  function crearLineaCarrito(linea) {
    var producto = buscarProducto(linea.id);

    var item = document.createElement("li");
    item.className = "carrito-item";

    var nombre = document.createElement("span");
    nombre.className = "carrito-item-nombre";
    nombre.textContent = producto.nombre;

    var total = document.createElement("span");
    total.className = "carrito-item-total";
    total.textContent = formatearPrecio(producto.precio * linea.cantidad);

    var unitario = document.createElement("span");
    unitario.className = "carrito-item-precio";
    unitario.textContent = formatearPrecio(producto.precio) + " c/u";

    var controles = document.createElement("div");
    controles.className = "carrito-item-controles";

    var cajaCantidad = document.createElement("div");
    cajaCantidad.className = "cantidad";

    var menos = document.createElement("button");
    menos.type = "button";
    menos.textContent = "−";
    menos.setAttribute("aria-label", "Quitar una unidad de " + producto.nombre);
    menos.addEventListener("click", function () {
      cambiarCantidad(producto.id, -1);
    });

    var numero = document.createElement("span");
    numero.textContent = linea.cantidad;
    numero.setAttribute("aria-label", linea.cantidad + " unidades");

    var mas = document.createElement("button");
    mas.type = "button";
    mas.textContent = "+";
    mas.setAttribute("aria-label", "Añadir una unidad de " + producto.nombre);
    mas.addEventListener("click", function () {
      cambiarCantidad(producto.id, 1);
    });

    cajaCantidad.appendChild(menos);
    cajaCantidad.appendChild(numero);
    cajaCantidad.appendChild(mas);

    var quitar = document.createElement("button");
    quitar.type = "button";
    quitar.className = "quitar";
    quitar.textContent = "Quitar";
    quitar.addEventListener("click", function () {
      quitarDelCarrito(producto.id);
    });

    controles.appendChild(cajaCantidad);
    controles.appendChild(quitar);

    item.appendChild(nombre);
    item.appendChild(total);
    item.appendChild(unitario);
    item.appendChild(controles);

    return item;
  }

  function pintarCarrito() {
    elementos.items.replaceChildren();

    estado.carrito.forEach(function (linea) {
      elementos.items.appendChild(crearLineaCarrito(linea));
    });

    var vacio = estado.carrito.length === 0;
    elementos.carritoVacio.hidden = !vacio;
    elementos.items.hidden = vacio;
    elementos.pedidoWhatsapp.hidden = vacio;
    elementos.pedidoEnLinea.hidden = vacio || !NEGOCIO.urlPedidos;
    elementos.vaciar.hidden = vacio;

    var unidades = totalUnidades();

    elementos.subtotal.textContent = formatearPrecio(totalDelCarrito());

    var antes = elementos.contador.textContent;
    elementos.contador.textContent = String(unidades);
    elementos.contador.dataset.vacio = unidades === 0 ? "si" : "no";

    if (unidades > 0 && String(unidades) !== antes) {
      elementos.contador.classList.remove("pop");
      void elementos.contador.offsetWidth;
      elementos.contador.classList.add("pop");
    }

    if (vacio) elementos.confirmacion.hidden = true;
  }

  /* ---------- Paneles ---------- */

  function panelEnfocable(panel) {
    var nodos = panel.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );

    return Array.prototype.filter.call(nodos, function (nodo) {
      return nodo.offsetParent !== null;
    });
  }

  function abrirPanel(nombre, origen) {
    var panel = paneles[nombre];
    if (!panel) return;

    if (estado.panel === nombre) {
      cerrarPanel();
      return;
    }

    var veniaDeOtro = estado.panel !== null;

    if (veniaDeOtro) cerrarPanel(true);

    focoOrigen = veniaDeOtro ? focoOrigen : origen || document.activeElement;

    estado.panel = nombre;
    elementos.velo.hidden = false;
    panel.dataset.abierto = "si";
    panel.setAttribute("aria-hidden", "false");
    document.body.classList.add("sin-scroll");

    if (botonesPanel[nombre]) {
      botonesPanel[nombre].setAttribute("aria-expanded", "true");
    }

    if (nombre === "carrito") {
      elementos.botonCarrito.setAttribute("aria-label", "Cerrar el carrito");
    }

    var primero = panelEnfocable(panel)[0];
    if (primero) primero.focus();
  }

  function cerrarPanel(inmediato) {
    if (!estado.panel) return;

    var panel = paneles[estado.panel];
    var nombre = estado.panel;

    panel.dataset.abierto = "no";
    panel.setAttribute("aria-hidden", "true");
    estado.panel = null;

    elementos.velo.hidden = true;
    document.body.classList.remove("sin-scroll");

    if (botonesPanel[nombre]) {
      botonesPanel[nombre].setAttribute("aria-expanded", "false");
    }

    if (nombre === "carrito") {
      elementos.botonCarrito.setAttribute("aria-label", "Abrir el carrito");
    }

    if (!inmediato && focoOrigen && document.contains(focoOrigen)) {
      focoOrigen.focus();
    }

    if (!inmediato) focoOrigen = null;
  }

  /* ---------- Pedido ---------- */

  function datosDelFormulario() {
    return {
      nombre: document.getElementById("nombre").value.trim(),
      telefono: document.getElementById("telefono").value.trim(),
      entrega: document.getElementById("entrega").value,
      nota: document.getElementById("nota").value.trim(),
    };
  }

  function validar(datos) {
    if (datos.nombre.length < 2) {
      return "Escribe tu nombre para que sepamos a quién entregar el pedido.";
    }

    var soloDigitos = datos.telefono.replace(/[^0-9]/g, "");
    if (soloDigitos.length < 6) {
      return "Escribe un teléfono de contacto válido.";
    }

    if (estado.carrito.length === 0) {
      return "El carrito está vacío. Añade algo de la carta antes de enviar.";
    }

    return "";
  }

  function armarMensaje(datos) {
    var lineas = [
      "*Pedido*",
      "Nombre: " + datos.nombre,
      "Teléfono: " + datos.telefono,
      "Entrega: " + datos.entrega,
    ];

    if (datos.nota) lineas.push("Nota: " + datos.nota);

    lineas.push("");

    estado.carrito.forEach(function (linea) {
      var producto = buscarProducto(linea.id);
      lineas.push(
        linea.cantidad + " × " + producto.nombre + " — " +
        formatearPrecio(producto.precio * linea.cantidad)
      );
    });

    lineas.push("");
    lineas.push("Total: " + formatearPrecio(totalDelCarrito()));

    return lineas.join("\n");
  }

  function enviarPedido(evento) {
    evento.preventDefault();

    var datos = datosDelFormulario();
    var problema = validar(datos);

    elementos.error.hidden = !problema;
    elementos.error.textContent = problema;

    if (problema) {
      return;
    }

    var mensaje = armarMensaje(datos);
    var enlace = "https://wa.me/" + NEGOCIO.whatsapp + "?text=" + encodeURIComponent(mensaje);

    elementos.resumen.textContent = mensaje;
    elementos.confirmacion.hidden = false;

    window.open(enlace, "_blank", "noopener");

    estado.carrito = [];
    guardarCarrito();
    pintarCarrito();

    elementos.form.reset();
    elementos.confirmacion.hidden = false;
    elementos.confirmacion.scrollIntoView({ block: "nearest", behavior: "smooth" });
    anunciar("Pedido preparado. Se abrió WhatsApp con el resumen.");
  }

  function irALaAplicacion() {
    if (!estado.carrito.length || !NEGOCIO.urlPedidos) return;

    var items = estado.carrito
      .map(function (linea) {
        return linea.id + ":" + linea.cantidad;
      })
      .join(",");

    try {
      var url = new URL(NEGOCIO.urlPedidos, window.location.href);
      url.searchParams.set("items", items);
      window.location.href = url.toString();
    } catch (error) {
      anunciar("La dirección de la aplicación no es válida.");
    }
  }

  function prepararPedidoEnLinea() {
    if (!NEGOCIO.urlPedidos) return;

    elementos.pedidoWhatsapp.open = false;
    elementos.notaPedido.textContent =
      "Precios en pesos cubanos. El total se confirma en la aplicación.";
    elementos.continuarAplicacion.addEventListener("click", irALaAplicacion);
  }

  function copiarResumen() {
    var texto = elementos.resumen.textContent;

    var confirmar = function (correcto) {
      var original = "Copiar el resumen";
      elementos.copiar.textContent = correcto ? "Copiado" : "No se pudo copiar";
      anunciar(correcto ? "Resumen copiado." : "No se pudo copiar el resumen.");

      window.setTimeout(function () {
        elementos.copiar.textContent = original;
      }, 1600);
    };

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(texto).then(
        function () { confirmar(true); },
        function () { confirmar(false); }
      );
      return;
    }

    var area = document.createElement("textarea");
    area.value = texto;
    document.body.appendChild(area);
    area.select();

    try {
      document.execCommand("copy");
      confirmar(true);
    } catch (error) {
      confirmar(false);
    }

    area.remove();
  }

  /* ---------- Tema ---------- */

  function pintarIconoTema(animar) {
    var oscuro = document.documentElement.dataset.tema === "oscuro";

    elementos.botonTema.setAttribute(
      "aria-label",
      oscuro ? "Cambiar al tema claro" : "Cambiar al tema oscuro"
    );

    if (!animar) return;

    var iconos = elementos.botonTema.querySelector(".tema-iconos");
    iconos.classList.remove("girando");
    // Reinicia la animación aunque se pulse dos veces seguidas.
    void iconos.offsetWidth;
    iconos.classList.add("girando");
  }

  function sinMovimiento() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function aplicarTema(nuevo) {
    temaActual = nuevo;
    document.documentElement.dataset.tema = nuevo;
    pintarIconoTema(true);

    try {
      localStorage.setItem(CLAVE_TEMA, nuevo);
    } catch (error) {
      // Sin almacenamiento, el tema vuelve al del sistema en la próxima visita.
    }
  }

  // Punto donde nace la onda. Se toma el punto pulsado si cae dentro del botón
  // (ratón o dedo) y, si no, el centro del botón (teclado o clic sintético).
  // Así la onda siempre sale del botón de tema, nunca de otra parte de la
  // pantalla, aunque el rectángulo se mida mientras la barra aún entra.
  function puntoDeOnda(evento) {
    var caja = elementos.botonTema.getBoundingClientRect();
    var x = caja.left + caja.width / 2;
    var y = caja.top + caja.height / 2;

    if (evento && (evento.clientX || evento.clientY)) {
      var dentroX = evento.clientX >= caja.left && evento.clientX <= caja.right;
      var dentroY = evento.clientY >= caja.top && evento.clientY <= caja.bottom;
      if (dentroX && dentroY) {
        x = evento.clientX;
        y = evento.clientY;
      }
    }

    var ancho = window.innerWidth || document.documentElement.clientWidth;
    var alto = window.innerHeight || document.documentElement.clientHeight;

    return {
      x: Math.min(Math.max(x, 0), ancho),
      y: Math.min(Math.max(y, 0), alto),
    };
  }

  function prepararOnda(x, y) {
    var ancho = window.innerWidth || document.documentElement.clientWidth;
    var alto = window.innerHeight || document.documentElement.clientHeight;

    var alcanceX = Math.max(x, ancho - x);
    var alcanceY = Math.max(y, alto - y);
    var radio = Math.sqrt(alcanceX * alcanceX + alcanceY * alcanceY);

    // Las variables siguen ahí como respaldo para la animación del CSS.
    var raiz = document.documentElement;
    raiz.style.setProperty("--onda-x", x + "px");
    raiz.style.setProperty("--onda-y", y + "px");
    raiz.style.setProperty("--onda-r", radio + "px");

    // Y además se escribe la animación con las coordenadas ya resueltas. Si el
    // navegador no hereda las variables en ::view-transition-new(root), la onda
    // caería en el centro de la pantalla; con los valores literales, no.
    var estilo = document.getElementById("estilo-onda");
    if (!estilo) {
      estilo = document.createElement("style");
      estilo.id = "estilo-onda";
      document.head.appendChild(estilo);
    }

    estilo.textContent =
      "::view-transition-new(root){" +
      "animation:onda-tema 720ms cubic-bezier(0.4, 0, 0.2, 1) forwards;" +
      "}" +
      "@keyframes onda-tema{" +
      "from{clip-path:circle(0px at " + x + "px " + y + "px);}" +
      "to{clip-path:circle(" + radio + "px at " + x + "px " + y + "px);}" +
      "}";
  }

  function alternarTema(evento) {
    // El tema se lleva en memoria porque el cambio real del DOM dentro de una
    // transición de vista ocurre después; leer el atributo daría un valor viejo.
    var nuevo = temaActual === "oscuro" ? "claro" : "oscuro";

    // Sin la API de transiciones (o con movimiento reducido) se cambia de golpe.
    // Con una transición en curso también: Chrome descarta la nueva y no aplica
    // su cambio, así que el tema quedaría sin actualizar.
    if (!document.startViewTransition || sinMovimiento() || transicionEnCurso) {
      aplicarTema(nuevo);
      return;
    }

    var punto = puntoDeOnda(evento);
    prepararOnda(punto.x, punto.y);

    transicionEnCurso = true;
    temaActual = nuevo;

    var transicion = document.startViewTransition(function () {
      // Se aplica el último tema pedido, no el que había al abrir la transición.
      aplicarTema(temaActual);
    });

    var liberar = function () {
      transicionEnCurso = false;
      var estilo = document.getElementById("estilo-onda");
      if (estilo) estilo.remove();
    };

    transicion.finished.then(liberar, liberar);
  }

  /* ---------- Horario ---------- */

  var FRANJAS = {
    0: [9 * 60, 15 * 60],
    1: [7 * 60, 19 * 60],
    2: [7 * 60, 19 * 60],
    3: [7 * 60, 19 * 60],
    4: [7 * 60, 19 * 60],
    5: [7 * 60, 19 * 60],
    6: [8 * 60, 21 * 60],
  };

  function formatearHora(minutos) {
    var horas = Math.floor(minutos / 60);
    var resto = minutos % 60;
    var sufijo = horas < 12 ? "a.m." : "p.m.";
    var hora12 = horas % 12 === 0 ? 12 : horas % 12;

    return hora12 + ":" + String(resto).padStart(2, "0") + " " + sufijo;
  }

  function horaEnTexto(minutos) {
    // La hora ya termina en punto (a.m. / p.m.); al cerrar la frase no se repite.
    return formatearHora(minutos).replace(/\.$/, "");
  }

  function pintarHorario() {
    var ahora = new Date();
    var dia = ahora.getDay();
    var minutos = ahora.getHours() * 60 + ahora.getMinutes();
    var franja = FRANJAS[dia];
    var abierto = minutos >= franja[0] && minutos < franja[1];

    document.querySelectorAll(".horario tr[data-dia]").forEach(function (fila) {
      var dias = fila.dataset.dia.split(",").map(Number);
      fila.dataset.hoy = dias.indexOf(dia) !== -1 ? "si" : "no";
    });

    var mensaje;
    var corto;

    if (abierto) {
      mensaje = "Ahora mismo estamos abiertos. Cerramos a las " + horaEnTexto(franja[1]) + ".";
      corto = "Abierto · hasta " + formatearHora(franja[1]);
    } else if (minutos < franja[0]) {
      mensaje = "Ahora está cerrado. Hoy abrimos a las " + horaEnTexto(franja[0]) + ".";
      corto = "Cerrado · abre " + formatearHora(franja[0]);
    } else {
      var manana = FRANJAS[(dia + 1) % 7][0];
      mensaje = "Ahora está cerrado. Mañana abrimos a las " + horaEnTexto(manana) + ".";
      corto = "Cerrado · abre mañana";
    }

    elementos.estadoCabecera.dataset.estado = abierto ? "abierto" : "cerrado";
    elementos.estadoTexto.textContent = corto;

    elementos.estadoHorario.textContent = mensaje;
    elementos.estadoHorario.dataset.abierto = abierto ? "si" : "no";
  }

  /* ---------- Enlaces de datos ---------- */

  function prepararEnlaces() {
    var numero = String(NEGOCIO.whatsapp).replace(/[^0-9]/g, "");

    document.querySelectorAll("[data-whatsapp]").forEach(function (enlace) {
      var mensaje = enlace.closest("#encargos")
        ? "Hola, quiero encargar algo para un evento."
        : "";
      var url = "https://wa.me/" + numero;

      if (mensaje) url += "?text=" + encodeURIComponent(mensaje);

      enlace.href = url;
      enlace.target = "_blank";
      enlace.rel = "noopener";
    });

    if (elementos.enlaceTelefono) {
      elementos.enlaceTelefono.href = "tel:" + String(NEGOCIO.telefono).replace(/[^0-9+]/g, "");
    }

    if (elementos.enlaceMapa && NEGOCIO.coordenadas) {
      elementos.enlaceMapa.href =
        "https://www.google.com/maps/search/?api=1&query=" +
        NEGOCIO.coordenadas.lat + "," + NEGOCIO.coordenadas.lng;
    }

    var linkTelefonoConfirmacion = document.querySelector('.confirmacion a[href^="tel:"]');
    if (linkTelefonoConfirmacion) {
      linkTelefonoConfirmacion.textContent = NEGOCIO.telefono;
      linkTelefonoConfirmacion.href = "tel:" + String(NEGOCIO.telefono).replace(/[^0-9+]/g, "");
    }
  }

  /* ---------- Movimiento ---------- */

  function prepararRevelados() {
    var nodos = document.querySelectorAll("[data-revelar]");

    if (sinMovimiento() || !("IntersectionObserver" in window)) {
      nodos.forEach(function (nodo) {
        nodo.dataset.visible = "si";
      });
      return;
    }

    var observador = new IntersectionObserver(
      function (entradas) {
        entradas.forEach(function (entrada) {
          if (!entrada.isIntersecting) return;
          entrada.target.dataset.visible = "si";
          observador.unobserve(entrada.target);
        });
      },
      { threshold: 0.15, rootMargin: "0px 0px -8% 0px" }
    );

    nodos.forEach(function (nodo) {
      observador.observe(nodo);
    });
  }

  function vigilarCabecera() {
    var cabecera = document.querySelector(".cabecera");
    if (!cabecera) return;

    var actualizar = function () {
      cabecera.dataset.desplazado = window.scrollY > 12 ? "si" : "no";
    };

    window.addEventListener("scroll", actualizar, { passive: true });
    actualizar();
  }

  // En pantallas estrechas la barra flotante vive abajo, centrada. Cuando los
  // filtros de la carta pasan por debajo de ella, la barra se aparta para no
  // taparlos; vuelve en cuanto dejan de solaparse.
  function vigilarRail() {
    var rail = document.querySelector(".rail");
    var filtros = document.getElementById("filtros");
    if (!rail || !filtros) return;

    var movil = window.matchMedia("(max-width: 640px)");

    var revisar = function () {
      // Si el foco llegó con el teclado, la barra se queda visible para no
      // ocultar el control que se está usando; con el puntero, puede apartarse.
      var focoEnRail = rail.contains(document.activeElement);
      var focoVisible = false;
      if (focoEnRail) {
        try {
          focoVisible = document.activeElement.matches(":focus-visible");
        } catch (error) {
          focoVisible = true;
        }
      }

      if (!movil.matches || (focoEnRail && focoVisible)) {
        rail.classList.remove("rail-oculto");
        return;
      }

      // Se mide la posición de reposo de la barra, no la animada: cuando está
      // oculta se ha desplazado hacia abajo y su caja real ya no solapa.
      var estiloRail = window.getComputedStyle(rail);
      var margenAbajo = parseFloat(estiloRail.bottom) || 0;
      var railArriba = window.innerHeight - margenAbajo - rail.offsetHeight;
      var railAbajo = window.innerHeight - margenAbajo;
      var railIzquierda = (window.innerWidth - rail.offsetWidth) / 2;
      var railDerecha = railIzquierda + rail.offsetWidth;

      var cajaFiltros = filtros.getBoundingClientRect();
      var margen = 8;
      var solapa =
        cajaFiltros.bottom > railArriba - margen &&
        cajaFiltros.top < railAbajo + margen &&
        cajaFiltros.right > railIzquierda &&
        cajaFiltros.left < railDerecha;

      rail.classList.toggle("rail-oculto", solapa);
    };

    window.addEventListener("scroll", revisar, { passive: true });
    window.addEventListener("resize", revisar, { passive: true });
    movil.addEventListener("change", revisar);
    revisar();
  }

  /* ---------- Arranque ---------- */

  function iniciar() {
    estado.carrito = leerCarrito();
    temaActual = document.documentElement.dataset.tema || "claro";

    crearFiltros();
    pintarCarta();
    pintarCarrito();
    prepararPedidoEnLinea();
    pintarIconoTema(false);
    pintarHorario();
    prepararRevelados();
    vigilarCabecera();
    vigilarRail();
    prepararEnlaces();

    if (elementos.anio) {
      elementos.anio.textContent = String(new Date().getFullYear());
    }

    var enlaceCarta = document.querySelector('.menu-enlace[href="#carta"] small');
    if (enlaceCarta) {
      enlaceCarta.textContent = DATOS.productos.length + " productos";
    }

    elementos.busqueda.addEventListener("input", function (evento) {
      estado.busqueda = evento.target.value;
      pintarCarta();
    });

    elementos.botonCarrito.addEventListener("click", function () {
      abrirPanel("carrito", elementos.botonCarrito);
    });

    elementos.botonMenu.addEventListener("click", function () {
      abrirPanel("menu", elementos.botonMenu);
    });

    document.addEventListener("click", function (evento) {
      var abridor = evento.target.closest("[data-abrir-panel]");
      if (!abridor) return;

      evento.preventDefault();
      abrirPanel(abridor.dataset.abrirPanel, abridor);
    });

    document.querySelectorAll("[data-cerrar]").forEach(function (boton) {
      boton.addEventListener("click", function () {
        cerrarPanel();
      });
    });

    elementos.velo.addEventListener("click", function () {
      cerrarPanel();
    });

    var irCarta = document.querySelector("[data-ir-carta]");
    if (irCarta) {
      irCarta.addEventListener("click", function () {
        cerrarPanel(true);

        var carta = document.getElementById("carta");
        if (!carta) return;

        carta.scrollIntoView({
          behavior: sinMovimiento() ? "auto" : "smooth",
          block: "start",
        });

        var titulo = document.getElementById("titulo-carta");
        if (titulo) titulo.focus({ preventScroll: true });
      });
    }

    // Al elegir una sección desde el menú, se cierra sin devolver el foco.
    elementos.panelMenu.addEventListener("click", function (evento) {
      if (evento.target.closest('a[href^="#"]')) cerrarPanel(true);
    });

    elementos.form.addEventListener("submit", enviarPedido);
    elementos.copiar.addEventListener("click", copiarResumen);

    elementos.vaciar.addEventListener("click", function () {
      estado.carrito = [];
      guardarCarrito();
      pintarCarrito();
      anunciar("Carrito vacío.");
    });

    elementos.botonTema.addEventListener("click", alternarTema);

    document.addEventListener("keydown", function (evento) {
      if (evento.key === "Escape" && estado.panel) {
        cerrarPanel();
        return;
      }

      if (evento.key !== "Tab" || !estado.panel) return;

      var panel = paneles[estado.panel];
      var focos = panelEnfocable(panel);
      if (!focos.length) return;

      var primero = focos[0];
      var ultimo = focos[focos.length - 1];

      if (evento.shiftKey && document.activeElement === primero) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primero.focus();
      }
    });

    window.setInterval(pintarHorario, 60000);
  }

  document.addEventListener("DOMContentLoaded", iniciar);
})();
