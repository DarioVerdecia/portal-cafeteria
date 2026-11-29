"""SQLite: ruta del archivo, esquema, conexión y siembra inicial.

La base se crea sola la primera vez que se arranca la aplicación, con los
productos de `datos.py`. Para empezar de cero basta con borrar el archivo
`cafeteria.db` (no está en el repositorio).
"""

import os
import secrets
import sqlite3
from datetime import datetime

from datos import PRODUCTOS_INICIALES

RUTA_BD = os.environ.get(
    "CAFETERIA_BD",
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "cafeteria.db"),
)

ESQUEMA = """
CREATE TABLE IF NOT EXISTS productos (
    id          TEXT PRIMARY KEY,
    nombre      TEXT NOT NULL,
    categoria   TEXT NOT NULL,
    descripcion TEXT NOT NULL DEFAULT '',
    precio      INTEGER NOT NULL CHECK (precio > 0),
    imagen      TEXT,
    visible     INTEGER NOT NULL DEFAULT 1,
    orden       INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS pedidos (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    codigo     TEXT,
    creado     TEXT NOT NULL,
    nombre     TEXT NOT NULL,
    telefono   TEXT NOT NULL,
    entrega    TEXT NOT NULL CHECK (entrega IN ('barra', 'domicilio')),
    direccion  TEXT NOT NULL DEFAULT '',
    nota       TEXT NOT NULL DEFAULT '',
    total      INTEGER NOT NULL CHECK (total >= 0),
    estado     TEXT NOT NULL DEFAULT 'nuevo'
               CHECK (estado IN ('nuevo', 'preparacion', 'entregado'))
);

CREATE TABLE IF NOT EXISTS lineas (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    pedido_id   INTEGER NOT NULL REFERENCES pedidos (id) ON DELETE CASCADE,
    producto_id TEXT NOT NULL,
    nombre      TEXT NOT NULL,
    precio      INTEGER NOT NULL,
    cantidad    INTEGER NOT NULL CHECK (cantidad > 0)
);

CREATE INDEX IF NOT EXISTS pedidos_por_estado ON pedidos (estado, creado);
CREATE INDEX IF NOT EXISTS lineas_por_pedido ON lineas (pedido_id);

CREATE TABLE IF NOT EXISTS ajustes (
    clave TEXT PRIMARY KEY,
    valor TEXT NOT NULL
);
"""


def conectar():
    """Abre una conexión con las filas como diccionarios y claves foráneas."""
    bd = sqlite3.connect(RUTA_BD)
    bd.row_factory = sqlite3.Row
    bd.execute("PRAGMA foreign_keys = ON")
    return bd


def ahora():
    """Fecha y hora local del servidor, ordenable como texto."""
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def codigo_nuevo():
    """Código aleatorio que hace privada la URL de un pedido."""
    return secrets.token_urlsafe(9)


def sembrar(bd):
    """Llena la carta con el catálogo inicial. Solo se llama si está vacía."""
    bd.executemany(
        """
        INSERT INTO productos (id, nombre, categoria, descripcion, precio, visible, orden)
        VALUES (:id, :nombre, :categoria, :descripcion, :precio, 1, :orden)
        """,
        PRODUCTOS_INICIALES,
    )


def _migrar_codigos(bd):
    """Añade el código privado a los pedidos creados antes de esta versión."""
    columnas = {fila["name"] for fila in bd.execute("PRAGMA table_info(pedidos)")}
    if "codigo" not in columnas:
        bd.execute("ALTER TABLE pedidos ADD COLUMN codigo TEXT")

    usados = {
        fila["codigo"]
        for fila in bd.execute("SELECT codigo FROM pedidos WHERE codigo IS NOT NULL")
    }
    pendientes = bd.execute(
        "SELECT id FROM pedidos WHERE codigo IS NULL OR codigo = ''"
    ).fetchall()
    for fila in pendientes:
        codigo = codigo_nuevo()
        while codigo in usados:
            codigo = codigo_nuevo()
        usados.add(codigo)
        bd.execute(
            "UPDATE pedidos SET codigo = ? WHERE id = ?", (codigo, fila["id"])
        )

    bd.execute(
        "CREATE UNIQUE INDEX IF NOT EXISTS pedidos_por_codigo ON pedidos (codigo)"
    )


def inicializar():
    """Crea el esquema si falta y siembra la carta la primera vez."""
    bd = conectar()
    try:
        bd.executescript(ESQUEMA)
        _migrar_codigos(bd)
        vacia = bd.execute("SELECT COUNT(*) FROM productos").fetchone()[0] == 0
        if vacia:
            sembrar(bd)
        bd.commit()
    finally:
        bd.close()


# --------------------------------------------------------- ajustes internos


def leer_ajuste(nombre):
    """Valor guardado en la tabla de ajustes, o None si no existe."""
    bd = conectar()
    try:
        fila = bd.execute(
            "SELECT valor FROM ajustes WHERE clave = ?", (nombre,)
        ).fetchone()
        return fila["valor"] if fila else None
    finally:
        bd.close()


def guardar_ajuste(nombre, valor):
    """Crea o actualiza un ajuste."""
    bd = conectar()
    try:
        with bd:
            bd.execute(
                """
                INSERT INTO ajustes (clave, valor) VALUES (?, ?)
                ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor
                """,
                (nombre, valor),
            )
    finally:
        bd.close()


def secreto_sesion():
    """Clave con la que Flask firma la cookie de sesión.

    Se crea una vez y se guarda en la base para que las sesiones sobrevivan a
    los reinicios. El INSERT OR IGNORE evita que dos procesos recién
    arrancados generen secretos distintos.
    """
    bd = conectar()
    try:
        with bd:
            bd.execute(
                "INSERT OR IGNORE INTO ajustes (clave, valor) VALUES ('secreto_sesion', ?)",
                (secrets.token_hex(32),),
            )
        return bd.execute(
            "SELECT valor FROM ajustes WHERE clave = 'secreto_sesion'"
        ).fetchone()["valor"]
    finally:
        bd.close()


def clave_guardada():
    """Hash de la contraseña del panel, o None si todavía no se ha creado."""
    return leer_ajuste("panel_clave")


def guardar_clave(hash_clave):
    guardar_ajuste("panel_clave", hash_clave)
