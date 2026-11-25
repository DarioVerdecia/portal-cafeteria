# Cafetería · aplicación (Etapa 2)

Carta, pedidos y panel del dueño. Python + Flask + SQLite, sin dependencias de
JavaScript ni de ningún servicio externo: funciona sin conexión.

## Cómo arrancarla

Desde la raíz del repositorio, en Windows:

```
app\.venv\Scripts\python.exe app\app.py
```

Y abre <http://127.0.0.1:5000/>. La primera vez se crea `app\cafeteria.db` con
los productos de `app\datos.py`.

Para empezar de cero, cierra el servidor y borra `app\cafeteria.db`; se vuelve
a crear al arrancar.

## Entorno virtual

```
python -m venv app\.venv
app\.venv\Scripts\python.exe -m pip install -r app\requirements.txt
```

## Páginas

| Ruta | Qué hace |
| --- | --- |
| `/` | Carta pública, con filtros por categoría y carrito. |
| `/pedido/<n>` | Resumen del pedido y enlace para enviarlo por WhatsApp. |
| `/panel` | Resumen: pedidos por estado y productos visibles. |
| `/panel/pedidos` | Pedidos, con filtro por estado y cambio rápido. |
| `/panel/pedidos/<n>` | Detalle del pedido y cambio de estado. |
| `/panel/productos` | Lista de productos, con editar y ocultar. |
| `/panel/productos/nuevo` | Crear un producto. |
| `/panel/productos/<id>` | Editar un producto. |

## Decisiones de esta etapa

- **Sin contraseña todavía.** El servidor escucha solo en `127.0.0.1` y el
  panel lo avisa. La contraseña se añadirá cuando haya que publicarlo.
- **Los precios y nombres se leen de la base de datos al guardar el pedido**,
  nunca del navegador. El total que se muestra es informativo.
- **Ocultar no borra.** Un producto oculto desaparece de la carta, pero los
  pedidos antiguos conservan su nombre y su precio.
- **`datos.js` del sitio estático y `datos.py` son independientes.** El sitio
  de GitHub Pages sigue funcionando solo; la aplicación es la versión con
  servidor. Unificarlas es una decisión pendiente.
- **WhatsApp queda como opción secundaria.** El pedido se guarda en SQLite y
  después se ofrece el resumen para enviarlo a mano.
