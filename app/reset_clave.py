"""Cambia la contraseña del panel desde la terminal.

Sirve para recuperar el acceso si se olvidó la contraseña. No hace falta
tener la aplicación arrancada; solo la base de datos.

Uso, desde la raíz del repositorio:

    app\\.venv\\Scripts\\python.exe app\\reset_clave.py

La contraseña se escribe sin mostrarse en pantalla. Al cambiarla, las
sesiones abiertas dejan de valer.
"""

import getpass
import sys

from werkzeug.security import generate_password_hash

import db

CLAVE_MINIMA = 8


def main():
    db.inicializar()

    print("Contraseña nueva del panel de la cafetería.")
    print("Se escribe sin mostrarse en pantalla. Al menos %d caracteres." % CLAVE_MINIMA)
    print()

    clave = getpass.getpass("Nueva contraseña: ")
    repetir = getpass.getpass("Repite la contraseña: ")

    if len(clave) < CLAVE_MINIMA:
        print("Error: la contraseña tiene que tener al menos %d caracteres." % CLAVE_MINIMA)
        return 1
    if len(clave) > 128:
        print("Error: la contraseña no puede pasar de 128 caracteres.")
        return 1
    if clave != repetir:
        print("Error: las dos contraseñas no coinciden.")
        return 1

    db.guardar_clave(generate_password_hash(clave))
    print()
    print("Contraseña actualizada. Abre http://127.0.0.1:5000/panel/entrar")
    return 0


if __name__ == "__main__":
    sys.exit(main())
