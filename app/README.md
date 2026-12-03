# Cafetería · aplicación (Etapa 2)

Carta, pedidos y panel del dueño. Python + Flask + SQLite, sin dependencias de
JavaScript ni de ningún servicio externo: funciona sin conexión. El panel está
protegido con una sola contraseña y cada pedido tiene un enlace privado.

## Cómo arrancarla

Desde la raíz del repositorio, en Windows:

```
app\.venv\Scripts\python.exe app\app.py
```

Y abre <http://127.0.0.1:5000/>. La primera vez se crea `app\cafeteria.db` con
los productos de `app\datos.py`. La primera vez que se abra el panel se pedirá
crear la contraseña del dueño.

Para empezar de cero, cierra el servidor y borra `app\cafeteria.db`; se vuelve
a crear al arrancar (y habrá que crear otra vez la contraseña).

## Entorno virtual

```
python -m venv app\.venv
app\.venv\Scripts\python.exe -m pip install -r app\requirements.txt
```

## Páginas

| Ruta | Qué hace |
| --- | --- |
| `/` | Carta pública, con filtros por categoría y carrito. |
| `/pedido/<codigo>` | Resumen privado del pedido y enlace para enviarlo por WhatsApp. |
| `/panel/crear-clave` | Primera visita: define la contraseña del panel. |
| `/panel/entrar` | Acceso con la contraseña. |
| `/panel/clave` | Cambiar la contraseña (con la sesión iniciada). |
| `/panel` | Resumen: pedidos por estado y productos visibles. |
| `/panel/pedidos` | Pedidos, con filtro por estado y cambio rápido. |
| `/panel/pedidos/<n>` | Detalle del pedido y cambio de estado. |
| `/panel/productos` | Lista de productos, con editar y ocultar. |
| `/panel/productos/nuevo` | Crear un producto. |
| `/panel/productos/<id>` | Editar un producto. |

`GET /?items=espresso:2,cafe-con-leche:1` precarga el carrito con el pedido que
llega del sitio estático.

## Pedido desde el sitio estático

El sitio de la raíz puede enviar su carrito a la aplicación. Cuando
`negocio.urlPedidos` en `datos.js` tiene una dirección, el botón «Continuar en la
aplicación» abre `/` con los productos en `?items=id:cantidad,...`.

- La aplicación valida cada identificador y cantidad, consulta nombre y precio en
  SQLite y descarta los productos ocultos o inexistentes. Nunca confía en los
  precios del navegador.
- El carrito de la aplicación se reemplaza por el que llega del sitio, se abre el
  panel y la dirección se limpia para que recargar no repita la operación.
- Si no queda ningún producto válido, se muestra un aviso y se puede elegir de nuevo.
- Sin `urlPedidos`, el sitio sigue usando WhatsApp y la aplicación no cambia.

## Acceso al panel

- La contraseña se crea la primera vez que se abre `/panel`. Se guarda como
  hash (no como texto) en la tabla `ajustes` de SQLite.
- La sesión vive en una cookie firmada y dura 7 días. El botón **Salir** la
  borra; el enlace **Contraseña** permite cambiarla.
- Si se olvida, se puede restablecer desde la terminal, sin tocar la base a mano:

```
app\.venv\Scripts\python.exe app\reset_clave.py
```

- Al publicar con HTTPS hay que arrancar con `CAFETERIA_HTTPS=1` para que la
  cookie se marque como segura. En local se deja desactivado porque se sirve
  por HTTP.
- **Crea la contraseña en local antes de publicar.** Si el panel queda expuesto
  sin contraseña, la primera persona que abra `/panel` podrá definirla.

## Privacidad de los pedidos

- Cada pedido recibe un código aleatorio de 12 caracteres. El resumen vive en
  `/pedido/<codigo>`; la URL por número (`/pedido/3`) devuelve 404, así que no se
  pueden leer pedidos ajenos probando números consecutivos.
- El código se genera al guardar el pedido y la carta lo usa para llevar al cliente
  a su resumen. La confirmación muestra el enlace completo para guardarlo.
- Las páginas de pedido y del panel se envían con `Cache-Control: no-store` y
  `noindex`, para que no queden en la caché del navegador ni en buscadores.
- Los pedidos creados antes de este cambio reciben su código automáticamente al
  arrancar. Los enlaces antiguos por número dejan de funcionar.

## Protecciones del panel

- Todos los formularios del panel llevan un token CSRF guardado en la sesión. Si
  falta o no coincide, la petición se rechaza con la página de error 400.
- El acceso se bloquea 15 minutos después de 5 contraseñas incorrectas desde la
  misma dirección. El bloqueo vive en memoria: se borra al reiniciar el servidor y
  no afecta a otros clientes.
- Al iniciar sesión se renueva la sesión y el token CSRF. Al cambiar la contraseña,
  las demás sesiones abiertas dejan de valer.

## Publicar en un hosting

La aplicación necesita un hosting que ejecute Python y permita escribir un archivo
SQLite. PythonAnywhere tiene un plan gratuito sin tarjeta y encaja con estas piezas.
Los pasos aproximados son:

1. Sube el repositorio a GitHub cuando decidas publicar, o sube una copia en zip
   desde la pestaña **Files** del hosting.
2. Crea un entorno virtual e instala las dependencias (elige la versión de Python
   que ofrezca el hosting):

   ```
   mkvirtualenv --python=/usr/bin/python3.13 cafeteria
   pip install -r ~/portal-cafeteria/app/requirements.txt
   ```

3. En **Web → Add a new web app**, elige **Manual configuration**, la misma versión
   de Python y el entorno virtual que creaste.
4. Edita el archivo WSGI del hosting y deja esto antes de la aplicación:

   ```python
   import os
   import sys
   import time

   sys.path.insert(0, "/home/TU_USUARIO/portal-cafeteria/app")
   os.environ["CAFETERIA_HTTPS"] = "1"
   os.environ["CAFETERIA_PROXY"] = "1"
   os.environ["TZ"] = "America/Havana"
   time.tzset()

   from wsgi import application
   ```

   `CAFETERIA_HTTPS` marca la cookie de sesión como segura. `CAFETERIA_PROXY` hace
   que el límite de intentos lea la IP real del cliente y que los enlaces externos
   usen HTTPS; solo debe activarse detrás del proxy del hosting. `TZ` y `time.tzset()`
   hacen que las fechas y el horario del negocio usen la hora local; sin ellas,
   PythonAnywhere trabaja en UTC.
5. Opcional: en **Static files**, asigna `/static/` a
   `/home/TU_USUARIO/portal-cafeteria/app/static` para que el hosting sirva los
   archivos estáticos sin pasar por Flask.
6. Recarga la aplicación. La primera vez se crea `app/cafeteria.db`.
7. Define la contraseña antes de abrir el panel al público. Puedes hacerlo desde
   una consola del hosting:

   ```
   cd ~/portal-cafeteria
   ~/.virtualenvs/cafeteria/bin/python app/reset_clave.py
   ```

   Si no, la primera persona que abra `/panel` podrá crearla.
8. Comprueba que el enlace privado de un pedido de prueba abre con HTTPS y que el
   panel pide la contraseña.

El despliegue actual está en **https://darioverdecia.pythonanywhere.com/**. La cuenta
es `darioverdecia`, el plan es el gratuito Beginner y hay que renovarlo con «Run until
1 month from today» antes del 2 de enero de 2027.

La base SQLite es un solo archivo (`app/cafeteria.db`): para respaldarla basta con
descargarla desde **Files**. El plan gratuito de PythonAnywhere tiene una sola
aplicación web y un límite de CPU, suficiente para una demostración.

## Decisiones de esta etapa

- **Una sola contraseña de administrador.** No hay registro de usuarios ni
  cuentas: el panel es de una persona. Se creó el 24 de noviembre de 2026,
  después de la primera versión sin contraseña.
- **Los precios y nombres se leen de la base de datos al guardar el pedido**,
  nunca del navegador. El total que se muestra es informativo.
- **Ocultar no borra.** Un producto oculto desaparece de la carta, pero los
  pedidos antiguos conservan su nombre y su precio.
- **`datos.js` del sitio estático y `datos.py` son independientes.** El sitio
  de GitHub Pages sigue funcionando solo; la aplicación es la versión con
  servidor. Unificarlas es una decisión pendiente.
- **WhatsApp queda como opción secundaria.** El pedido se guarda en SQLite y
  después se ofrece el resumen para enviarlo a mano.
- **Enlaces privados por pedido.** Se añadieron el 29 de noviembre de 2026 para que
  los resúmenes no se puedan leer probando números consecutivos.
- **CSRF y límite de intentos.** Se añadieron en la misma fecha, antes de publicar
  la aplicación en un hosting.
- **Preparación para publicar.** También el 29 de noviembre se añadió `wsgi.py`, el
  soporte opcional de proxy (`CAFETERIA_PROXY=1`) y cabeceras básicas de seguridad.
- **Despliegue.** El 3 de diciembre de 2026 la aplicación se publicó en PythonAnywhere,
  con HTTPS, zona horaria local y los estáticos servidos directamente por el hosting.
  La guía de PythonAnywhere está más arriba.
