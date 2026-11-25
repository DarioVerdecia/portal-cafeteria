"""Datos del negocio y catálogo inicial de la carta.

Este catálogo solo se usa la primera vez, para llenar la base de datos.
Después, la fuente de verdad es `cafeteria.db` y se edita desde el panel.
El catálogo del sitio estático (`../datos.js`) se mantiene aparte a propósito:
son dos versiones del mismo negocio, no un archivo compartido.
"""

NEGOCIO = {
    "nombre": "Cafetería",
    "telefono": "+53 5 000 0000",
    "whatsapp": "5350000000",
    "direccion": "22.714272, -83.054655, San Cristóbal, Artemisa",
}

CATEGORIAS = [
    {"id": "cafes", "nombre": "Cafés"},
    {"id": "desayunos", "nombre": "Desayunos"},
    {"id": "meriendas", "nombre": "Meriendas"},
    {"id": "frias", "nombre": "Bebidas frías"},
]

PRODUCTOS_INICIALES = [
    {
        "id": "espresso",
        "nombre": "Café espresso",
        "categoria": "cafes",
        "descripcion": "Tiro corto e intenso, de tueste oscuro.",
        "precio": 150,
    },
    {
        "id": "cafe-con-leche",
        "nombre": "Café con leche",
        "categoria": "cafes",
        "descripcion": "Espresso con leche vaporizada, en taza de 180 ml.",
        "precio": 200,
    },
    {
        "id": "capuchino",
        "nombre": "Capuchino",
        "categoria": "cafes",
        "descripcion": "Doble espresso, leche vaporizada y espuma cremosa.",
        "precio": 300,
    },
    {
        "id": "americano",
        "nombre": "Americano",
        "categoria": "cafes",
        "descripcion": "Espresso alargado con agua caliente. Suave y largo.",
        "precio": 180,
    },
    {
        "id": "chocolate",
        "nombre": "Chocolate caliente",
        "categoria": "cafes",
        "descripcion": "Cacao cubano con leche y un toque de canela.",
        "precio": 250,
    },
    {
        "id": "pan-tortilla",
        "nombre": "Pan con tortilla",
        "categoria": "desayunos",
        "descripcion": "Pan de flauta con tortilla de huevo y queso fundido.",
        "precio": 300,
    },
    {
        "id": "sandwich-mixto",
        "nombre": "Sándwich mixto",
        "categoria": "desayunos",
        "descripcion": "Jamón y queso a la plancha, pan tostado por fuera.",
        "precio": 350,
    },
    {
        "id": "tostada",
        "nombre": "Tostada con mantequilla y mermelada",
        "categoria": "desayunos",
        "descripcion": "Dos rebanadas de pan del día, mermelada de guayaba.",
        "precio": 200,
    },
    {
        "id": "huevos-fritos",
        "nombre": "Huevos fritos con pan",
        "categoria": "desayunos",
        "descripcion": "Dos huevos, pan de flauta y café pequeño incluido.",
        "precio": 280,
    },
    {
        "id": "bocadito",
        "nombre": "Bocadito de jamón y queso",
        "categoria": "meriendas",
        "descripcion": "Pequeño, para acompañar el café de la tarde.",
        "precio": 120,
    },
    {
        "id": "dulce-dia",
        "nombre": "Dulce del día",
        "categoria": "meriendas",
        "descripcion": "Cambia cada día. Pregunta en la barra cuál hay hoy.",
        "precio": 200,
    },
    {
        "id": "tarta-queso",
        "nombre": "Tarta de queso",
        "categoria": "meriendas",
        "descripcion": "Porción individual, con base de galleta.",
        "precio": 280,
    },
    {
        "id": "flan-coco",
        "nombre": "Flan de coco",
        "categoria": "meriendas",
        "descripcion": "Receta de la casa, con caramelo oscuro.",
        "precio": 250,
    },
    {
        "id": "jugo-natural",
        "nombre": "Jugo natural",
        "categoria": "frias",
        "descripcion": "Naranja, mango o guayaba, según la temporada.",
        "precio": 250,
    },
    {
        "id": "limonada",
        "nombre": "Limonada con hierbabuena",
        "categoria": "frias",
        "descripcion": "Fría, con hielo y hierbabuena fresca.",
        "precio": 200,
    },
    {
        "id": "refresco",
        "nombre": "Refresco en lata",
        "categoria": "frias",
        "descripcion": "Cola, naranja o limón. Siempre bien frío.",
        "precio": 350,
    },
    {
        "id": "malta",
        "nombre": "Malta fría",
        "categoria": "frias",
        "descripcion": "Botella de 330 ml.",
        "precio": 180,
    },
]

# Orden de aparición en la carta. Se guarda en la base como columna `orden`.
PRODUCTOS_INICIALES = [
    dict(producto, orden=indice)
    for indice, producto in enumerate(PRODUCTOS_INICIALES)
]
