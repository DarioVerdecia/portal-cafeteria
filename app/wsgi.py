"""Punto de entrada para servidores WSGI.

En local se arranca con `python app/app.py`. En un hosting (por ejemplo
PythonAnywhere) se importa `wsgi:application` con la carpeta `app/` dentro de
`sys.path`, como se explica en `README.md`.

No conviene importarlo como `app.wsgi`: dentro de `app/` el módulo de la
aplicación también se llama `app` y el nombre se confunde.
"""

from app import app as application
