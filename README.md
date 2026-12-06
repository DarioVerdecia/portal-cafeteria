# Portal web: Cafetería

Sitio web de una cafetería en San Cristóbal, Artemisa. Hecho con HTML, CSS y
JavaScript, sin dependencias, sin frameworks y sin proceso de compilación.

La idea es que sirva como plantilla para cualquier negocio pequeño: se cambian los
datos de un solo archivo y el sitio queda listo para entregar a un cliente.

El repositorio tiene dos versiones del mismo negocio: el sitio estático,
publicado en GitHub Pages, y la aplicación con servidor en `app/` (Python, Flask
y SQLite), que guarda los pedidos y añade un panel protegido con contraseña. La
aplicación se explica en `app/README.md`.

**Sitio publicado:** https://darioverdecia.github.io/portal-cafeteria/  
**Aplicación de pedidos:** https://darioverdecia.pythonanywhere.com/

![Portada del sitio](docs/capturas/inicio.png)

## Qué incluye

- **Marca dibujada a mano**: un emblema en SVG con la taza y el texto «CAFETERÍA» en
  arco. No usa imágenes generadas ni archivos externos, así que se ve nítido en
  cualquier tamaño y hereda el color del tema.
- **Carta interactiva**: 17 productos cargados desde `datos.js`, con filtros por
  categoría y búsqueda que ignora tildes y mayúsculas.
- **Tarjetas con foto**: cada producto muestra su fotografía, nombre, descripción,
  precio y un botón para añadirlo. Las 17 fotos son cuadradas y, si alguna falta o no
  carga, la tarjeta vuelve al glifo de su categoría.
- **Fotos con atribución**: las imágenes provienen de bancos libres (Wikimedia Commons
  y Rawpixel). Sus autores, licencias y enlaces están en `creditos.html`, enlazada
  desde el pie del sitio.
- **Carrito de pedido**: añadir, cambiar cantidades y quitar productos. El contenido
  se guarda en `localStorage`, así que sobrevive a una recarga o a cerrar el navegador.
  Si está vacío, un botón lleva directo a la carta.
- **Pedido por WhatsApp**: el carrito genera un resumen con nombre, teléfono, forma de
  entrega, nota para la cocina y el total, y lo envía por WhatsApp al número del negocio.
  Si el navegador bloquea la ventana, el texto se puede copiar con un botón.
- **Barra flotante**: reúne el menú, el cambio de tema y el carrito en un solo sitio.
  Acompaña la página mientras se desplaza; en el teléfono se convierte en una píldora
  inferior.
- **Paneles laterales**: el menú, la información del negocio y el pedido se abren en
  paneles que no recargan la página. En el teléfono ocupan todo el ancho.
- **Información reunida**: horario con el día actual resaltado, dirección con enlace al
  mapa, teléfono, WhatsApp y forma de pago, todo en un mismo panel.
- **Tema claro y oscuro**: el cambio se dibuja con una onda circular que nace en el
  botón, usando la API de transiciones de vista, con vuelta atrás instantánea en los
  navegadores que no la soportan. La preferencia se guarda.
- **Horario inteligente**: la cabecera indica si está abierto o cerrado y a qué hora
  abre o cierra; el panel de información da el detalle de la semana.
- **Diseño adaptable**: una columna en teléfonos, rejilla de dos columnas en
  computadoras, con la barra flotante adaptada a cada tamaño.
- **Accesibilidad**: enlace para saltar al contenido, etiquetas asociadas a los campos,
  avisos con `aria-live`, cierre de los paneles con la tecla Escape, foco atrapado
  dentro del panel y devuelto al botón de origen.

![Carta con filtros y tarjetas de producto](docs/capturas/carta.png)

## Estructura

```
portal-cafeteria/
├── index.html          estructura y contenido
├── style.css           estilos, temas claro/oscuro y diseño adaptable
├── datos.js            negocio, categorías y productos  ← se edita para cada cliente
├── script.js           carta interactiva, carrito y pedido
├── creditos.html       autoría y licencias de las fotos de la carta
├── .nojekyll           evita que GitHub Pages procese el sitio con Jekyll
├── app/                aplicación con servidor (Flask + SQLite)
└── docs/
    ├── capturas/       imágenes usadas en este README
    └── productos/      fotos de la carta y sus fuentes
```

## Cómo ejecutarlo

La forma más cómoda, con recarga automática al guardar:

1. Abre la carpeta en VS Code.
2. Clic derecho sobre `index.html` y elige **Open with Live Server**.

También se puede abrir `index.html` con doble clic, pero algunos navegadores guardan
en caché la hoja de estilos y los scripts y no muestran los cambios. Si eso pasa, carga
la página con `Ctrl + Shift + R`.

## Cómo adaptarlo a otro negocio

Todo el contenido editable está en `datos.js`:

- `negocio`: nombre, teléfono, número de WhatsApp, dirección y `urlPedidos`
  (dirección de la aplicación; vacía para pedir por WhatsApp).
- `categorias`: las secciones de la carta.
- `productos`: nombre, categoría, descripción, precio, etiqueta opcional y una ruta de
  imagen opcional. Las fotos van en `docs/productos/`, deben ser cuadradas y de al menos
  200 × 200 píxeles. Al cambiar una, conviene actualizar `docs/productos/fuentes.json` y
  `creditos.html` con su autoría y licencia.

El precio se escribe como número (`300`) y el sitio lo muestra formateado en pesos
cubanos. Para cambiar los textos de la portada, los servicios o el horario se edita
`index.html`.

## Cómo se envía el pedido

El sitio tiene dos modos, según `negocio.urlPedidos` en `datos.js`:

- **Con la aplicación publicada** (`urlPedidos` con una dirección): el carrito muestra
  «Continuar en la aplicación» y lleva los productos elegidos al pedido en línea. Allí
  se confirman los datos y el total, y el pedido queda guardado en SQLite. El enlace
  «Pedir por WhatsApp» sigue disponible como alternativa.
- **Sin aplicación** (`urlPedidos` vacío): el sitio funciona solo, como hasta ahora.
  Al confirmar, arma un mensaje de texto y abre `https://wa.me/<número>?text=<mensaje>`.
  El cliente termina la conversación en WhatsApp.

El puente pasa solo los identificadores y las cantidades (`?items=espresso:2,...`); la
aplicación vuelve a consultar nombres y precios en su base y descarta lo que ya no esté
disponible. Así el total que se guarda no depende de lo que diga el navegador.

WhatsApp sigue siendo la opción más sencilla para un negocio pequeño: no necesita
pasarela de pagos ni servicio de correo, dos cosas difíciles de contratar desde Cuba.

## Próximas mejoras

- Mantener sincronizadas las dos cartas (`datos.js` y la base de la aplicación)
  cuando cambien precios o productos; hoy son copias separadas a propósito.
- Pasarela de pago, cuando el cliente tenga una cuenta que funcione desde su país.

## Autor

Darío Verdecia, estudiante de Ingeniería en Ciencias Informáticas en la UCI.
Contacto: verdecialopezdario@gmail.com
