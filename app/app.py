"""Aplicación de la cafetería: carta, pedidos y panel del dueño.

Etapa 2 del proyecto. La carta y los pedidos viven en SQLite; el panel permite
editar productos y seguir los pedidos.

El panel está protegido con una sola contraseña, creada en la primera visita y
guardada como hash en la base. La sesión va en una cookie firmada. Los
formularios del panel llevan un token CSRF y el acceso se bloquea unos minutos
después de varios fallos seguidos.
"""

import hashlib
import hmac
import os
import re
import secrets
import threading
import time
import unicodedata
from datetime import datetime, timedelta
from urllib.parse import quote

from flask import (
    Flask,
    abort,
    jsonify,
    redirect,
    render_template,
    request,
    session,
    url_for,
)
from werkzeug.middleware.proxy_fix import ProxyFix
from werkzeug.security import check_password_hash, generate_password_hash

import db
from datos import CATEGORIAS, NEGOCIO

CLAVE_MINIMA = 8
DIAS_SESION = 7
RUTAS_SIN_CLAVE = {"entrar", "crear_clave"}
INTENTOS_MAXIMOS = 5
MINUTOS_BLOQUEO = 15
SEGUNDOS_BLOQUEO = MINUTOS_BLOQUEO * 60

ESTADOS = {
    "nuevo": "Nuevo",
    "preparacion": "En preparación",
    "entregado": "Entregado",
}

# Minutos desde medianoche en que abre y cierra cada día (lunes = 0).
FRANJAS = {
    0: (9 * 60, 15 * 60),
    1: (7 * 60, 19 * 60),
    2: (7 * 60, 19 * 60),
    3: (7 * 60, 19 * 60),
    4: (7 * 60, 19 * 60),
    5: (7 * 60, 19 * 60),
    6: (8 * 60, 21 * 60),
}

IDS_CATEGORIA = {categoria["id"] for categoria in CATEGORIAS}


# ---------------------------------------------------------------- utilidades


def formato_precio(valor):
    """1100 -> '1.100 CUP'. Se hace a mano para no depender del idioma."""
    return "{:,}".format(int(valor)).replace(",", ".") + " CUP"


def hora12(minutos):
    horas, resto = divmod(minutos, 60)
    sufijo = "a.m." if horas < 12 else "p.m."
    return "%d:%02d %s" % (horas % 12 or 12, resto, sufijo)


def hora_texto(minutos):
    """Igual que hora12, sin el punto final para cerrar bien la frase."""
    return hora12(minutos).rstrip(".")


def estado_negocio():
    ahora = datetime.now()
    inicio, fin = FRANJAS[ahora.weekday()]
    minutos = ahora.hour * 60 + ahora.minute

    if inicio <= minutos < fin:
        return {"abierto": True, "texto": "Abierto · hasta %s" % hora_texto(fin)}
    return {"abierto": False, "texto": "Cerrado · abre a las %s" % hora_texto(inicio)}


def slug(texto):
    """'Café con leche' -> 'cafe-con-leche', sin tildes ni símbolos."""
    base = unicodedata.normalize("NFKD", texto)
    base = "".join(letra for letra in base if not unicodedata.combining(letra))
    base = re.sub(r"[^a-z0-9]+", "-", base.lower()).strip("-")
    return base[:48] or "producto"


def id_libre(bd, base):
    """Evita repetir el identificador de un producto existente."""
    candidato = base
    numero = 2
    while bd.execute("SELECT 1 FROM productos WHERE id = ?", (candidato,)).fetchone():
        candidato = "%s-%d" % (base, numero)
        numero += 1
    return candidato


def volver_al_panel(formulario, por_defecto):
    """Regresa a la página de origen del formulario, sin salir del panel."""
    volver = (formulario.get("volver") or "").strip()
    return volver if volver.startswith("/panel") else url_for(por_defecto)


def huella_clave(hash_clave):
    """Identifica la contraseña vigente dentro de la cookie de sesión.

    Al cambiarla, las sesiones abiertas en otros navegadores dejan de valer.
    """
    return hashlib.sha256(hash_clave.encode("utf-8")).hexdigest()[:16]


def sesion_iniciada():
    hash_clave = db.clave_guardada()
    return bool(hash_clave) and session.get("panel") == huella_clave(hash_clave)


# ---------------------------------------------------------------- seguridad


def csrf_token():
    """Token del formulario, guardado en la sesión."""
    token = session.get("csrf")
    if not token:
        token = secrets.token_urlsafe(32)
        session["csrf"] = token
    return token


def csrf_valido():
    esperado = session.get("csrf", "")
    recibido = request.form.get("csrf_token") or request.headers.get("X-CSRF-Token", "")
    return bool(esperado) and hmac.compare_digest(esperado, recibido)


_intentos = {}
_candado = threading.Lock()


def ip_cliente():
    return request.remote_addr or "desconocida"


def segundos_bloqueo(ip):
    """Segundos que le quedan a un cliente bloqueado (0 si puede probar)."""
    with _candado:
        registro = _intentos.get(ip)
        if registro is None or not registro["hasta"]:
            return 0
        restante = registro["hasta"] - time.monotonic()
        if restante <= 0:
            _intentos.pop(ip, None)
            return 0
        return int(restante) + 1


def anotar_fallo(ip):
    """Suma un fallo y bloquea al cliente al llegar al máximo."""
    with _candado:
        ahora = time.monotonic()
        registro = _intentos.setdefault(ip, {"fallos": [], "hasta": 0.0})
        if registro["hasta"]:
            return
        registro["fallos"] = [
            momento
            for momento in registro["fallos"]
            if ahora - momento < SEGUNDOS_BLOQUEO
        ]
        registro["fallos"].append(ahora)
        if len(registro["fallos"]) >= INTENTOS_MAXIMOS:
            registro["hasta"] = ahora + SEGUNDOS_BLOQUEO
            registro["fallos"] = []


def olvidar_fallos(ip):
    with _candado:
        _intentos.pop(ip, None)


def aviso_bloqueo(segundos):
    minutos = max(1, -(-segundos // 60))
    if minutos == 1:
        return "Demasiados intentos fallidos. Espera 1 minuto antes de volver a probar."
    return (
        "Demasiados intentos fallidos. Espera %d minutos antes de volver a probar."
        % minutos
    )


def validar_clave(clave, repetir, actual=None):
    """Devuelve la lista de errores de una contraseña nueva."""
    errores = []
    if len(clave) < CLAVE_MINIMA:
        errores.append("La contraseña tiene que tener al menos 8 caracteres.")
    elif len(clave) > 128:
        errores.append("La contraseña no puede pasar de 128 caracteres.")
    if repetir is not None and clave != repetir:
        errores.append("Las dos contraseñas no coinciden.")
    if actual is not None and clave == actual:
        errores.append("La contraseña nueva tiene que ser distinta de la actual.")
    return errores


def leer_formulario_producto():
    """Devuelve (valores, errores) del formulario de producto."""
    valores = {
        "nombre": (request.form.get("nombre") or "").strip(),
        "categoria": (request.form.get("categoria") or "").strip(),
        "descripcion": (request.form.get("descripcion") or "").strip(),
        "precio": (request.form.get("precio") or "").strip(),
        "visible": 1 if request.form.get("visible") else 0,
    }

    errores = []
    if len(valores["nombre"]) < 2:
        errores.append("El nombre tiene que tener al menos 2 caracteres.")
    elif len(valores["nombre"]) > 80:
        errores.append("El nombre no puede pasar de 80 caracteres.")

    if valores["categoria"] not in IDS_CATEGORIA:
        errores.append("Elige una categoría válida.")

    if len(valores["descripcion"]) > 200:
        errores.append("La descripción no puede pasar de 200 caracteres.")

    try:
        precio = int(valores["precio"])
    except (TypeError, ValueError):
        precio = 0
        errores.append("El precio tiene que ser un número entero en CUP.")
    else:
        if not 1 <= precio <= 100000:
            errores.append("El precio tiene que estar entre 1 y 100.000 CUP.")

    valores["precio"] = precio
    return valores, errores


# ------------------------------------------------------------ pedido entrante


def leer_pedido(datos):
    """Valida los datos de contacto. Lanza ValueError con el motivo."""
    if not isinstance(datos, dict):
        raise ValueError("No se recibió ningún pedido.")

    nombre = str(datos.get("nombre", "")).strip()
    telefono = str(datos.get("telefono", "")).strip()
    entrega = str(datos.get("entrega", "barra")).strip()
    direccion = str(datos.get("direccion", "")).strip()
    nota = str(datos.get("nota", "")).strip()
    lineas = datos.get("lineas")

    errores = []
    if len(nombre) < 2:
        errores.append("Escribe tu nombre.")
    elif len(nombre) > 60:
        errores.append("El nombre es demasiado largo.")

    digitos = re.sub(r"\D", "", telefono)
    if len(digitos) < 6:
        errores.append("El teléfono tiene que tener al menos 6 dígitos.")
    elif len(digitos) > 15:
        errores.append("El teléfono es demasiado largo.")

    if entrega not in ("barra", "domicilio"):
        errores.append("Elige cómo quieres recibir el pedido.")
    if entrega == "domicilio" and len(direccion) < 5:
        errores.append("Falta la dirección de entrega.")
    if len(direccion) > 160:
        errores.append("La dirección es demasiado larga.")
    if len(nota) > 200:
        errores.append("La nota es demasiado larga.")
    if not isinstance(lineas, list) or not lineas:
        errores.append("El pedido está vacío.")

    if errores:
        raise ValueError(" ".join(errores))

    return {
        "nombre": nombre,
        "telefono": "+" + digitos,
        "entrega": entrega,
        "direccion": direccion if entrega == "domicilio" else "",
        "nota": nota,
    }


def lineas_del_pedido(lineas_json):
    """Junta cantidades y toma nombre y precio de la base, nunca del cliente."""
    cantidades = {}
    for item in lineas_json:
        if not isinstance(item, dict):
            raise ValueError("Hay una línea del pedido que no es válida.")

        producto_id = str(item.get("id", "")).strip()
        if not producto_id:
            raise ValueError("Hay una línea sin producto.")

        try:
            cantidad = int(item.get("cantidad", 0))
        except (TypeError, ValueError):
            raise ValueError("Hay una cantidad que no es un número.")

        if cantidad < 1:
            raise ValueError("Las cantidades tienen que ser mayores que cero.")

        cantidades[producto_id] = cantidades.get(producto_id, 0) + cantidad
        if cantidades[producto_id] > 99:
            raise ValueError("No se pueden pedir más de 99 unidades de un producto.")

    bd = db.conectar()
    try:
        lineas = []
        for producto_id, cantidad in cantidades.items():
            producto = bd.execute(
                "SELECT id, nombre, precio FROM productos WHERE id = ? AND visible = 1",
                (producto_id,),
            ).fetchone()
            if producto is None:
                raise ValueError("Uno de los productos ya no está disponible.")
            lineas.append({"producto": producto, "cantidad": cantidad})
    finally:
        bd.close()

    return lineas


def leer_pedido_inicial(texto):
    """Lee el pedido que llega del sitio estático sin fiarse de él.

    El formato es ``id:cantidad,id:cantidad``. Las líneas inválidas se
    descartan y el nombre y el precio salen siempre de la base. Devuelve las
    líneas válidas y cuántos productos distintos se quedaron fuera.
    """
    if not texto:
        return [], 0

    cantidades = {}
    for pieza in texto.split(","):
        if ":" not in pieza:
            continue

        producto_id, cantidad_texto = pieza.split(":", 1)
        producto_id = producto_id.strip()
        if not re.fullmatch(r"[a-z0-9-]{1,48}", producto_id):
            continue

        try:
            cantidad = int(cantidad_texto)
        except (TypeError, ValueError):
            continue

        if not 1 <= cantidad <= 99:
            continue

        cantidades[producto_id] = min(cantidades.get(producto_id, 0) + cantidad, 99)

    if not cantidades:
        return [], 0

    bd = db.conectar()
    try:
        marcadores = ",".join("?" for _ in cantidades)
        filas = bd.execute(
            "SELECT id, nombre, precio FROM productos "
            "WHERE visible = 1 AND id IN (%s)" % marcadores,
            tuple(cantidades),
        ).fetchall()
    finally:
        bd.close()

    por_id = {fila["id"]: fila for fila in filas}
    lineas = []
    for producto_id, cantidad in cantidades.items():
        fila = por_id.get(producto_id)
        if fila is None:
            continue
        lineas.append(
            {
                "id": fila["id"],
                "nombre": fila["nombre"],
                "precio": fila["precio"],
                "cantidad": cantidad,
            }
        )

    return lineas, len(cantidades) - len(lineas)


def resumen_whatsapp(pedido, lineas):
    """Texto plano del pedido para el botón de WhatsApp."""
    partes = ["Pedido #%d · %s" % (pedido["id"], NEGOCIO["nombre"])]
    for linea in lineas:
        partes.append(
            "%d × %s — %s"
            % (
                linea["cantidad"],
                linea["nombre"],
                formato_precio(linea["precio"] * linea["cantidad"]),
            )
        )

    partes.append("Total: " + formato_precio(pedido["total"]))
    partes.append("")
    partes.append("Nombre: " + pedido["nombre"])
    partes.append("Teléfono: " + pedido["telefono"])
    if pedido["entrega"] == "domicilio":
        partes.append("Entrega: a domicilio — " + pedido["direccion"])
    else:
        partes.append("Entrega: en la barra")
    if pedido["nota"]:
        partes.append("Nota: " + pedido["nota"])

    return "\n".join(partes)


# ------------------------------------------------------------------ la app


def crear_app():
    app = Flask(__name__)
    db.inicializar()

    app.config.update(
        SECRET_KEY=db.secreto_sesion(),
        SESSION_COOKIE_NAME="cafeteria_panel",
        SESSION_COOKIE_HTTPONLY=True,
        SESSION_COOKIE_SAMESITE="Lax",
        # En local se sirve por http; al publicar con https se activa con
        # CAFETERIA_HTTPS=1 para que la cookie no viaje sin cifrar.
        SESSION_COOKIE_SECURE=os.environ.get("CAFETERIA_HTTPS") == "1",
        PERMANENT_SESSION_LIFETIME=timedelta(days=DIAS_SESION),
    )

    if os.environ.get("CAFETERIA_PROXY") == "1":
        # Detrás del proxy del hosting: una capa de confianza para leer la IP
        # real del cliente y el esquema HTTPS. No activar si el servidor está
        # expuesto directamente, porque esas cabeceras se podrían falsificar.
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

    @app.before_request
    def proteger_panel():
        """Pide contraseña y token en todo /panel salvo las páginas de acceso."""
        if not request.path.startswith("/panel"):
            return None

        if request.endpoint in RUTAS_SIN_CLAVE:
            if request.method == "POST" and not csrf_valido():
                abort(400)
            return None

        if db.clave_guardada() is None:
            return redirect(url_for("crear_clave"))
        if not sesion_iniciada():
            return redirect(url_for("entrar"))
        if request.method == "POST" and not csrf_valido():
            abort(400)
        return None

    @app.after_request
    def cabeceras_seguras(respuesta):
        """Evita la caché privada y añade cabeceras básicas de seguridad."""
        if request.path.startswith("/panel") or request.path.startswith("/pedido/"):
            respuesta.headers["Cache-Control"] = "no-store"
        respuesta.headers.setdefault("X-Content-Type-Options", "nosniff")
        respuesta.headers.setdefault("Referrer-Policy", "same-origin")
        respuesta.headers.setdefault("X-Frame-Options", "DENY")
        return respuesta

    @app.template_filter("precio")
    def filtro_precio(valor):
        return formato_precio(valor)

    @app.template_filter("fecha")
    def filtro_fecha(texto):
        """'2026-11-24 14:30:00' -> '24/11/2026 14:30'."""
        try:
            momento = datetime.strptime(texto, "%Y-%m-%d %H:%M:%S")
        except (TypeError, ValueError):
            return texto
        return momento.strftime("%d/%m/%Y %H:%M")

    @app.context_processor
    def contexto_comun():
        return {
            "negocio": NEGOCIO,
            "horario": estado_negocio(),
            "anio": datetime.now().year,
            "categorias": CATEGORIAS,
            "categoria_nombre": {
                categoria["id"]: categoria["nombre"] for categoria in CATEGORIAS
            },
            "sesion_iniciada": sesion_iniciada(),
            "csrf_token": csrf_token,
        }

    @app.get("/")
    def carta():
        categoria = request.args.get("categoria", "todos")
        pedido_inicial, descartados = leer_pedido_inicial(
            request.args.get("items", "")
        )
        pedido_inicial_presente = "items" in request.args
        aviso_inicial = ""

        if pedido_inicial_presente:
            if not pedido_inicial:
                aviso_inicial = (
                    "No pudimos cargar los productos de ese pedido. "
                    "Elige de nuevo de la carta."
                )
            elif descartados:
                aviso_inicial = (
                    "Algunos productos ya no están disponibles; "
                    "los quitamos del pedido."
                )

        bd = db.conectar()
        try:
            if categoria in IDS_CATEGORIA:
                productos = bd.execute(
                    """
                    SELECT * FROM productos
                    WHERE visible = 1 AND categoria = ?
                    ORDER BY orden, nombre
                    """,
                    (categoria,),
                ).fetchall()
            else:
                categoria = "todos"
                productos = bd.execute(
                    "SELECT * FROM productos WHERE visible = 1 ORDER BY orden, nombre"
                ).fetchall()
        finally:
            bd.close()

        return render_template(
            "carta.html",
            productos=productos,
            categorias=CATEGORIAS,
            categoria=categoria,
            pedido_inicial=pedido_inicial,
            pedido_inicial_presente=pedido_inicial_presente,
            aviso_inicial=aviso_inicial,
        )

    @app.post("/api/pedidos")
    def crear_pedido():
        datos = request.get_json(silent=True)
        try:
            pedido = leer_pedido(datos)
            lineas = lineas_del_pedido(datos.get("lineas"))
        except ValueError as error:
            return jsonify(error=str(error)), 400

        total = sum(linea["producto"]["precio"] * linea["cantidad"] for linea in lineas)
        codigo = db.codigo_nuevo()

        bd = db.conectar()
        try:
            with bd:
                cursor = bd.execute(
                    """
                    INSERT INTO pedidos
                        (codigo, creado, nombre, telefono, entrega, direccion, nota, total)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        codigo,
                        db.ahora(),
                        pedido["nombre"],
                        pedido["telefono"],
                        pedido["entrega"],
                        pedido["direccion"],
                        pedido["nota"],
                        total,
                    ),
                )
                pedido_id = cursor.lastrowid
                bd.executemany(
                    """
                    INSERT INTO lineas (pedido_id, producto_id, nombre, precio, cantidad)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    [
                        (
                            pedido_id,
                            linea["producto"]["id"],
                            linea["producto"]["nombre"],
                            linea["producto"]["precio"],
                            linea["cantidad"],
                        )
                        for linea in lineas
                    ],
                )
        finally:
            bd.close()

        return jsonify(id=pedido_id, codigo=codigo, total=total), 201

    @app.get("/pedido/<codigo>")
    def ver_pedido(codigo):
        bd = db.conectar()
        try:
            pedido = bd.execute(
                "SELECT * FROM pedidos WHERE codigo = ?", (codigo,)
            ).fetchone()
            lineas = []
            if pedido is not None:
                lineas = bd.execute(
                    "SELECT * FROM lineas WHERE pedido_id = ? ORDER BY id",
                    (pedido["id"],),
                ).fetchall()
        finally:
            bd.close()

        if pedido is None:
            abort(404)

        texto = resumen_whatsapp(pedido, lineas)
        enlace = "https://wa.me/%s?text=%s" % (
            NEGOCIO["whatsapp"],
            quote(texto, safe=""),
        )

        return render_template(
            "pedido.html", pedido=pedido, lineas=lineas, enlace_whatsapp=enlace
        )

    # ------------------------------------------------------- acceso al panel

    @app.route("/panel/crear-clave", methods=["GET", "POST"])
    def crear_clave():
        """Primera visita: el dueño define la contraseña del panel."""
        if db.clave_guardada() is not None:
            return redirect(url_for("entrar"))

        errores = []
        if request.method == "POST":
            clave = request.form.get("clave", "")
            repetir = request.form.get("repetir", "")
            errores = validar_clave(clave, repetir)
            if not errores:
                hash_clave = generate_password_hash(clave)
                db.guardar_clave(hash_clave)
                session.clear()
                session["panel"] = huella_clave(hash_clave)
                session.permanent = True
                return redirect(url_for("panel"))

        return render_template("panel_clave.html", modo="crear", errores=errores)

    @app.route("/panel/entrar", methods=["GET", "POST"])
    def entrar():
        if db.clave_guardada() is None:
            return redirect(url_for("crear_clave"))
        if sesion_iniciada():
            return redirect(url_for("panel"))

        error = None
        if request.method == "POST":
            ip = ip_cliente()
            espera = segundos_bloqueo(ip)
            if espera:
                return (
                    render_template("panel_entrar.html", error=aviso_bloqueo(espera)),
                    429,
                    {"Retry-After": str(espera)},
                )

            clave = request.form.get("clave", "")
            hash_clave = db.clave_guardada()
            if check_password_hash(hash_clave, clave):
                olvidar_fallos(ip)
                session.clear()
                session["panel"] = huella_clave(hash_clave)
                session.permanent = True
                return redirect(url_for("panel"))

            anotar_fallo(ip)
            espera = segundos_bloqueo(ip)
            if espera:
                return (
                    render_template("panel_entrar.html", error=aviso_bloqueo(espera)),
                    429,
                    {"Retry-After": str(espera)},
                )
            error = "La contraseña no es correcta."

        return render_template("panel_entrar.html", error=error)

    @app.route("/panel/clave", methods=["GET", "POST"])
    def cambiar_clave():
        errores = []
        if request.method == "POST":
            actual = request.form.get("actual", "")
            clave = request.form.get("clave", "")
            repetir = request.form.get("repetir", "")
            hash_clave = db.clave_guardada()

            if not check_password_hash(hash_clave, actual):
                errores.append("La contraseña actual no es correcta.")
            else:
                errores = validar_clave(clave, repetir, actual)
                if not errores:
                    hash_nueva = generate_password_hash(clave)
                    db.guardar_clave(hash_nueva)
                    session["panel"] = huella_clave(hash_nueva)
                    session.permanent = True
                    return redirect(url_for("cambiar_clave", guardado="1"))

        return render_template("panel_clave.html", modo="cambiar", errores=errores)

    @app.post("/panel/salir")
    def salir():
        session.clear()
        return redirect(url_for("entrar"))

    # ------------------------------------------------------------- el panel

    @app.get("/panel")
    def panel():
        bd = db.conectar()
        try:
            conteos = {
                estado: bd.execute(
                    "SELECT COUNT(*) FROM pedidos WHERE estado = ?", (estado,)
                ).fetchone()[0]
                for estado in ESTADOS
            }
            ultimos = bd.execute(
                "SELECT * FROM pedidos ORDER BY id DESC LIMIT 6"
            ).fetchall()
            productos = bd.execute(
                "SELECT COUNT(*) AS total, COALESCE(SUM(visible), 0) AS visibles FROM productos"
            ).fetchone()
        finally:
            bd.close()

        return render_template(
            "panel.html",
            conteos=conteos,
            ultimos=ultimos,
            productos=productos,
            estados=ESTADOS,
        )

    @app.get("/panel/pedidos")
    def panel_pedidos():
        estado = request.args.get("estado", "todos")
        bd = db.conectar()
        try:
            if estado in ESTADOS:
                pedidos = bd.execute(
                    "SELECT * FROM pedidos WHERE estado = ? ORDER BY id DESC",
                    (estado,),
                ).fetchall()
            else:
                estado = "todos"
                pedidos = bd.execute("SELECT * FROM pedidos ORDER BY id DESC").fetchall()
        finally:
            bd.close()

        return render_template(
            "panel_pedidos.html", pedidos=pedidos, estado=estado, estados=ESTADOS
        )

    @app.get("/panel/pedidos/<int:pedido_id>")
    def panel_pedido(pedido_id):
        bd = db.conectar()
        try:
            pedido = bd.execute(
                "SELECT * FROM pedidos WHERE id = ?", (pedido_id,)
            ).fetchone()
            lineas = bd.execute(
                "SELECT * FROM lineas WHERE pedido_id = ? ORDER BY id", (pedido_id,)
            ).fetchall()
        finally:
            bd.close()

        if pedido is None:
            abort(404)

        texto = resumen_whatsapp(pedido, lineas)
        enlace = "https://wa.me/%s?text=%s" % (
            NEGOCIO["whatsapp"],
            quote(texto, safe=""),
        )

        return render_template(
            "panel_pedido.html",
            pedido=pedido,
            lineas=lineas,
            estados=ESTADOS,
            enlace_whatsapp=enlace,
        )

    @app.post("/panel/pedidos/<int:pedido_id>/estado")
    def cambiar_estado(pedido_id):
        estado = request.form.get("estado", "")
        if estado not in ESTADOS:
            abort(400)

        bd = db.conectar()
        try:
            with bd:
                bd.execute("UPDATE pedidos SET estado = ? WHERE id = ?", (estado, pedido_id))
        finally:
            bd.close()

        return redirect(volver_al_panel(request.form, "panel_pedidos"))

    @app.get("/panel/productos")
    def panel_productos():
        bd = db.conectar()
        try:
            productos = bd.execute(
                "SELECT * FROM productos ORDER BY categoria, orden, nombre"
            ).fetchall()
        finally:
            bd.close()

        return render_template(
            "panel_productos.html", productos=productos, categorias=CATEGORIAS
        )

    @app.post("/panel/productos/<producto_id>/visible")
    def alternar_visible(producto_id):
        bd = db.conectar()
        try:
            with bd:
                bd.execute(
                    "UPDATE productos SET visible = 1 - visible WHERE id = ?",
                    (producto_id,),
                )
        finally:
            bd.close()

        return redirect(volver_al_panel(request.form, "panel_productos"))

    @app.route("/panel/productos/nuevo", methods=["GET", "POST"])
    def nuevo_producto():
        valores = {
            "nombre": "",
            "categoria": CATEGORIAS[0]["id"],
            "descripcion": "",
            "precio": "",
            "visible": 1,
        }
        errores = []

        if request.method == "POST":
            valores, errores = leer_formulario_producto()
            if not errores:
                bd = db.conectar()
                try:
                    with bd:
                        producto_id = id_libre(bd, slug(valores["nombre"]))
                        orden = bd.execute(
                            "SELECT COALESCE(MAX(orden), -1) + 1 FROM productos"
                        ).fetchone()[0]
                        bd.execute(
                            """
                            INSERT INTO productos
                                (id, nombre, categoria, descripcion, precio, visible, orden)
                            VALUES (?, ?, ?, ?, ?, ?, ?)
                            """,
                            (
                                producto_id,
                                valores["nombre"],
                                valores["categoria"],
                                valores["descripcion"],
                                valores["precio"],
                                valores["visible"],
                                orden,
                            ),
                        )
                finally:
                    bd.close()

                return redirect(url_for("panel_productos", guardado="nuevo"))

        return render_template(
            "panel_producto.html",
            producto=valores,
            errores=errores,
            categorias=CATEGORIAS,
            es_nuevo=True,
        )

    @app.route("/panel/productos/<producto_id>", methods=["GET", "POST"])
    def editar_producto(producto_id):
        bd = db.conectar()
        try:
            producto = bd.execute(
                "SELECT * FROM productos WHERE id = ?", (producto_id,)
            ).fetchone()
        finally:
            bd.close()

        if producto is None:
            abort(404)

        valores = dict(producto)
        errores = []

        if request.method == "POST":
            valores, errores = leer_formulario_producto()
            if not errores:
                bd = db.conectar()
                try:
                    with bd:
                        bd.execute(
                            """
                            UPDATE productos
                            SET nombre = ?, categoria = ?, descripcion = ?, precio = ?, visible = ?
                            WHERE id = ?
                            """,
                            (
                                valores["nombre"],
                                valores["categoria"],
                                valores["descripcion"],
                                valores["precio"],
                                valores["visible"],
                                producto_id,
                            ),
                        )
                finally:
                    bd.close()

                return redirect(url_for("panel_productos", guardado=producto_id))

        return render_template(
            "panel_producto.html",
            producto=valores,
            errores=errores,
            categorias=CATEGORIAS,
            es_nuevo=False,
        )

    @app.errorhandler(400)
    def solicitud_invalida(error):
        return render_template("400.html"), 400

    @app.errorhandler(404)
    def no_encontrado(error):
        return render_template("404.html"), 404

    return app


app = crear_app()


if __name__ == "__main__":
    # Solo local: el panel tiene contraseña, pero el servidor no debe exponerse.
    app.run(host="127.0.0.1", port=5000, debug=True)
