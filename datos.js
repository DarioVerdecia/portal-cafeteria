// Datos del negocio y de la carta.
// Para adaptar el sitio a otro cliente se cambia solo este archivo.
//
// Cada producto admite una foto opcional con la clave "imagen", por ejemplo:
//   imagen: "docs/productos/espresso.jpg"
// Si no se indica, la tarjeta muestra el glifo de su categoría. Las imágenes
// deben ser cuadradas y de al menos 200 × 200 píxeles.

window.DATOS = {
  negocio: {
    nombre: "Cafetería",
    telefono: "+53 5 000 0000",
    whatsapp: "5350000000",
    direccion: "22.714272, -83.054655, San Cristóbal, Artemisa",
    coordenadas: { lat: 22.714271977125037, lng: -83.05465482177375 },

    // Dirección de la aplicación de pedidos. Si está vacía, el carrito usa
    // WhatsApp. En local: "http://127.0.0.1:5000/". En producción:
    // "https://darioverdecia.pythonanywhere.com/".
    urlPedidos: "https://darioverdecia.pythonanywhere.com/",
  },

  categorias: [
    { id: "cafes", nombre: "Cafés" },
    { id: "desayunos", nombre: "Desayunos" },
    { id: "meriendas", nombre: "Meriendas" },
    { id: "frias", nombre: "Bebidas frías" },
  ],

  productos: [
    {
      id: "espresso",
      nombre: "Café espresso",
      categoria: "cafes",
      descripcion: "Tiro corto e intenso, de tueste oscuro.",
      precio: 150,
      imagen: "docs/productos/espresso.jpg?v=2",
    },
    {
      id: "cafe-con-leche",
      nombre: "Café con leche",
      categoria: "cafes",
      descripcion: "Espresso con leche vaporizada, en taza de 180 ml.",
      precio: 200,
      etiqueta: "El más pedido",
      imagen: "docs/productos/cafe-con-leche.jpg?v=2",
    },
    {
      id: "capuchino",
      nombre: "Capuchino",
      categoria: "cafes",
      descripcion: "Doble espresso, leche vaporizada y espuma cremosa.",
      precio: 300,
      imagen: "docs/productos/capuchino.jpg?v=2",
    },
    {
      id: "americano",
      nombre: "Americano",
      categoria: "cafes",
      descripcion: "Espresso alargado con agua caliente. Suave y largo.",
      precio: 180,
      imagen: "docs/productos/americano.jpg?v=2",
    },
    {
      id: "chocolate",
      nombre: "Chocolate caliente",
      categoria: "cafes",
      descripcion: "Cacao cubano con leche y un toque de canela.",
      precio: 250,
      imagen: "docs/productos/chocolate.jpg?v=2",
    },
    {
      id: "pan-tortilla",
      nombre: "Pan con tortilla",
      categoria: "desayunos",
      descripcion: "Pan de flauta con tortilla de huevo y queso fundido.",
      precio: 300,
      etiqueta: "El más pedido",
      imagen: "docs/productos/pan-tortilla.jpg?v=2",
    },
    {
      id: "sandwich-mixto",
      nombre: "Sándwich mixto",
      categoria: "desayunos",
      descripcion: "Jamón y queso a la plancha, pan tostado por fuera.",
      precio: 350,
      imagen: "docs/productos/sandwich-mixto.jpg?v=2",
    },
    {
      id: "tostada",
      nombre: "Tostada con mantequilla y mermelada",
      categoria: "desayunos",
      descripcion: "Dos rebanadas de pan del día, mermelada de guayaba.",
      precio: 200,
      imagen: "docs/productos/tostada.jpg?v=2",
    },
    {
      id: "huevos-fritos",
      nombre: "Huevos fritos con pan",
      categoria: "desayunos",
      descripcion: "Dos huevos, pan de flauta y café pequeño incluido.",
      precio: 280,
      imagen: "docs/productos/huevos-fritos.jpg?v=2",
    },
    {
      id: "bocadito",
      nombre: "Bocadito de jamón y queso",
      categoria: "meriendas",
      descripcion: "Pequeño, para acompañar el café de la tarde.",
      precio: 120,
      imagen: "docs/productos/bocadito.jpg?v=2",
    },
    {
      id: "dulce-dia",
      nombre: "Dulce del día",
      categoria: "meriendas",
      descripcion: "Cambia cada día. Pregunta en la barra cuál hay hoy.",
      precio: 200,
      etiqueta: "Recién hecho",
      imagen: "docs/productos/dulce-dia.jpg?v=2",
    },
    {
      id: "tarta-queso",
      nombre: "Tarta de queso",
      categoria: "meriendas",
      descripcion: "Porción individual, con base de galleta.",
      precio: 280,
      imagen: "docs/productos/tarta-queso.jpg?v=2",
    },
    {
      id: "flan-coco",
      nombre: "Flan de coco",
      categoria: "meriendas",
      descripcion: "Receta de la casa, con caramelo oscuro.",
      precio: 250,
      imagen: "docs/productos/flan-coco.jpg?v=2",
    },
    {
      id: "jugo-natural",
      nombre: "Jugo natural",
      categoria: "frias",
      descripcion: "Naranja, mango o guayaba, según la temporada.",
      precio: 250,
      imagen: "docs/productos/jugo-natural.jpg?v=2",
    },
    {
      id: "limonada",
      nombre: "Limonada con hierbabuena",
      categoria: "frias",
      descripcion: "Fría, con hielo y hierbabuena fresca.",
      precio: 200,
      imagen: "docs/productos/limonada.jpg?v=2",
    },
    {
      id: "refresco",
      nombre: "Refresco en lata",
      categoria: "frias",
      descripcion: "Cola, naranja o limón. Siempre bien frío.",
      precio: 350,
      imagen: "docs/productos/refresco.jpg?v=2",
    },
    {
      id: "malta",
      nombre: "Malta fría",
      categoria: "frias",
      descripcion: "Botella de 330 ml.",
      precio: 180,
      imagen: "docs/productos/malta.jpg?v=2",
    },
  ],
};
