/* Pedido de la cafetería: carrito en el navegador y envío al servidor.
   Los precios que se muestran son solo informativos: el servidor vuelve a
   calcularlos con la base de datos antes de guardar el pedido. */

(function () {
  "use strict";

  var CLAVE = "cafeteria-app.pedido";
  var MAXIMO = 99;

  var barra = document.getElementById("abrir-carrito");
  var velo = document.getElementById("velo");
  var panel = document.getElementById("carrito");
  var cerrar = document.getElementById("cerrar-carrito");
  var lineasCaja = document.getElementById("lineas");
  var vacio = document.getElementById("carrito-vacio");
  var cantidadTexto = document.getElementById("carrito-cantidad");
  var totalTexto = document.getElementById("carrito-total");
  var totalBoton = document.getElementById("total-boton");
  var formulario = document.getElementById("formulario");
  var aviso = document.getElementById("aviso");
  var enviar = document.getElementById("enviar");
  var enviarTexto = document.getElementById("enviar-texto");
  var campoDireccion = document.getElementById("campo-direccion");
  var direccion = document.getElementById("direccion");
  var radios = formulario.querySelectorAll('input[name="entrega"]');

  /* ---------- Almacenamiento ---------- */

  function normalizar(items) {
    if (!Array.isArray(items)) return [];

    return items
      .filter(function (item) {
        return (
          item &&
          typeof item.id === "string" &&
          typeof item.nombre === "string" &&
          Number.isFinite(item.precio) &&
          Number.isInteger(item.cantidad) &&
          item.cantidad > 0
        );
      })
      .map(function (item) {
        return {
          id: item.id,
          nombre: item.nombre,
          precio: item.precio,
          cantidad: Math.min(item.cantidad, MAXIMO),
        };
      });
  }

  function leer() {
    try {
      return normalizar(JSON.parse(localStorage.getItem(CLAVE) || "[]"));
    } catch (error) {
      return [];
    }
  }

  function leerInicial() {
    var nodo = document.getElementById("pedido-inicial");
    if (!nodo) return null;

    try {
      return normalizar(JSON.parse(nodo.textContent || "[]"));
    } catch (error) {
      return [];
    }
  }

  function limpiarParametro() {
    if (!window.history || !window.history.replaceState) return;

    try {
      var url = new URL(window.location.href);
      url.searchParams.delete("items");
      window.history.replaceState({}, "", url.pathname + url.search + url.hash);
    } catch (error) {
      // Si no se puede limpiar, la dirección se queda como está.
    }
  }

  var carrito = leer();
  var inicial = leerInicial();

  if (inicial !== null) {
    carrito = inicial;
    guardar();
    limpiarParametro();
  }

  var abierto = false;
  var focoAnterior = null;

  function guardar() {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(carrito));
    } catch (error) {
      // Sin almacenamiento el pedido vive solo en esta página.
    }
  }

  /* ---------- Formato ---------- */

  function precio(valor) {
    return String(valor).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " CUP";
  }

  function unidades() {
    return carrito.reduce(function (suma, item) {
      return suma + item.cantidad;
    }, 0);
  }

  function total() {
    return carrito.reduce(function (suma, item) {
      return suma + item.precio * item.cantidad;
    }, 0);
  }

  /* ---------- Pintado ---------- */

  function pintar() {
    lineasCaja.textContent = "";

    carrito.forEach(function (item) {
      var linea = document.createElement("li");
      linea.className = "linea";

      var texto = document.createElement("div");
      texto.className = "linea-texto";

      var nombre = document.createElement("strong");
      nombre.textContent = item.nombre;

      var importe = document.createElement("span");
      importe.textContent = precio(item.precio * item.cantidad);

      texto.appendChild(nombre);
      texto.appendChild(importe);

      var mando = document.createElement("div");
      mando.className = "linea-mando";

      var menos = document.createElement("button");
      menos.type = "button";
      menos.dataset.accion = "menos";
      menos.dataset.id = item.id;
      menos.setAttribute("aria-label", "Quitar una unidad de " + item.nombre);
      menos.textContent = "−";

      var cantidad = document.createElement("span");
      cantidad.className = "linea-cantidad";
      cantidad.textContent = String(item.cantidad);

      var mas = document.createElement("button");
      mas.type = "button";
      mas.dataset.accion = "mas";
      mas.dataset.id = item.id;
      mas.setAttribute("aria-label", "Añadir una unidad de " + item.nombre);
      mas.textContent = "+";

      var quitar = document.createElement("button");
      quitar.type = "button";
      quitar.className = "quitar";
      quitar.dataset.accion = "quitar";
      quitar.dataset.id = item.id;
      quitar.setAttribute("aria-label", "Quitar " + item.nombre + " del pedido");
      quitar.textContent = "Quitar";

      mando.appendChild(menos);
      mando.appendChild(cantidad);
      mando.appendChild(mas);
      mando.appendChild(quitar);

      linea.appendChild(texto);
      linea.appendChild(mando);
      lineasCaja.appendChild(linea);
    });

    var hay = carrito.length > 0;
    vacio.hidden = hay;
    enviar.disabled = !hay;
    barra.dataset.vacio = hay ? "no" : "si";

    cantidadTexto.textContent = String(unidades());
    totalTexto.textContent = precio(total());
    totalBoton.textContent = precio(total());
  }

  /* ---------- Abrir y cerrar ---------- */

  function abrirCarrito(enfocar) {
    if (abierto) return;

    abierto = true;
    focoAnterior = document.activeElement;
    panel.classList.add("abierto");
    panel.setAttribute("aria-hidden", "false");
    barra.setAttribute("aria-expanded", "true");
    velo.hidden = false;
    document.body.classList.add("sin-scroll");
    if (enfocar !== false) cerrar.focus();
  }

  function cerrarCarrito() {
    if (!abierto) return;

    abierto = false;
    panel.classList.remove("abierto");
    panel.setAttribute("aria-hidden", "true");
    barra.setAttribute("aria-expanded", "false");
    velo.hidden = true;
    document.body.classList.remove("sin-scroll");

    var destino =
      focoAnterior && document.contains(focoAnterior) && focoAnterior.offsetParent !== null
        ? focoAnterior
        : document.querySelector(".añadir");

    if (destino) destino.focus();
  }

  /* ---------- Carrito ---------- */

  function añadir(id, nombre, precioUnidad) {
    var existente = carrito.find(function (item) {
      return item.id === id;
    });

    if (existente) {
      existente.cantidad = Math.min(existente.cantidad + 1, MAXIMO);
    } else {
      carrito.push({ id: id, nombre: nombre, precio: precioUnidad, cantidad: 1 });
    }

    guardar();
    pintar();
  }

  function cambiarCantidad(id, delta) {
    var item = carrito.find(function (elemento) {
      return elemento.id === id;
    });
    if (!item) return;

    item.cantidad += delta;
    if (item.cantidad < 1) item.cantidad = 1;
    if (item.cantidad > MAXIMO) item.cantidad = MAXIMO;

    guardar();
    pintar();
  }

  function quitar(id) {
    carrito = carrito.filter(function (item) {
      return item.id !== id;
    });
    guardar();
    pintar();
  }

  /* ---------- Formulario ---------- */

  function mostrarAviso(texto) {
    aviso.textContent = texto;
    aviso.hidden = false;
  }

  function limpiarAviso() {
    aviso.textContent = "";
    aviso.hidden = true;
  }

  function entregaElegida() {
    var elegido = formulario.querySelector('input[name="entrega"]:checked');
    return elegido ? elegido.value : "barra";
  }

  function ajustarDireccion() {
    var domicilio = entregaElegida() === "domicilio";
    campoDireccion.hidden = !domicilio;
    direccion.required = domicilio;
    if (!domicilio) direccion.value = "";
  }

  function enviarPedido(evento) {
    evento.preventDefault();
    limpiarAviso();

    if (!carrito.length) {
      mostrarAviso("Añade algún producto antes de enviar el pedido.");
      return;
    }

    if (!formulario.reportValidity()) return;

    var datos = {
      nombre: document.getElementById("nombre").value.trim(),
      telefono: document.getElementById("telefono").value.trim(),
      entrega: entregaElegida(),
      direccion: domicilioDireccion(),
      nota: document.getElementById("nota").value.trim(),
      lineas: carrito.map(function (item) {
        return { id: item.id, cantidad: item.cantidad };
      }),
    };

    enviar.disabled = true;
    enviarTexto.textContent = "Enviando…";

    fetch("/api/pedidos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(datos),
    })
      .then(function (respuesta) {
        return respuesta.json().then(function (cuerpo) {
          return { ok: respuesta.ok, cuerpo: cuerpo };
        });
      })
      .then(function (resultado) {
        if (!resultado.ok) {
          throw new Error(resultado.cuerpo.error || "No se pudo enviar el pedido.");
        }

        try {
          localStorage.removeItem(CLAVE);
        } catch (error) {
          // Nada que limpiar si el navegador no guarda.
        }

        window.location.href = "/pedido/" + encodeURIComponent(resultado.cuerpo.codigo);
      })
      .catch(function (error) {
        mostrarAviso(error.message || "No se pudo enviar el pedido. Revisa la conexión.");
        enviar.disabled = false;
        enviarTexto.textContent = "Enviar pedido";
      });
  }

  function domicilioDireccion() {
    return entregaElegida() === "domicilio" ? direccion.value.trim() : "";
  }

  /* ---------- Enlaces de la página ---------- */

  document.querySelectorAll(".añadir").forEach(function (boton) {
    boton.addEventListener("click", function () {
      añadir(boton.dataset.id, boton.dataset.nombre, Number(boton.dataset.precio));

      var original = boton.textContent;
      boton.textContent = "Añadido";
      boton.classList.add("hecho");
      boton.disabled = true;

      window.setTimeout(function () {
        boton.textContent = original;
        boton.classList.remove("hecho");
        boton.disabled = false;
      }, 1200);
    });
  });

  barra.addEventListener("click", abrirCarrito);
  cerrar.addEventListener("click", cerrarCarrito);
  velo.addEventListener("click", cerrarCarrito);

  lineasCaja.addEventListener("click", function (evento) {
    var boton = evento.target.closest("button[data-accion]");
    if (!boton) return;

    var id = boton.dataset.id;
    if (boton.dataset.accion === "mas") cambiarCantidad(id, 1);
    if (boton.dataset.accion === "menos") cambiarCantidad(id, -1);
    if (boton.dataset.accion === "quitar") quitar(id);
  });

  radios.forEach(function (radio) {
    radio.addEventListener("change", ajustarDireccion);
  });

  formulario.addEventListener("submit", enviarPedido);

  document.addEventListener("keydown", function (evento) {
    if (evento.key === "Escape" && abierto) {
      cerrarCarrito();
      return;
    }

    if (evento.key !== "Tab" || !abierto) return;

    var focos = Array.prototype.filter.call(
      panel.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select, textarea'
      ),
      function (elemento) {
        return elemento.offsetParent !== null;
      }
    );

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

  ajustarDireccion();
  pintar();

  if (inicial !== null) abrirCarrito(false);
})();
