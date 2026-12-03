# tienda-carrito

Utilidades del carrito de la tienda.

- `slugify(name)`: genera el slug de un producto para la URL. Los slugs van siempre en minúsculas
  y con guiones en lugar de espacios ("Mi Producto" -> "mi-producto").
- `parseQuantity(raw)`: convierte la cantidad que llega del formulario. Solo se aceptan unidades
  enteras mayores que cero; cualquier otra cosa ("2.5", "3abc", "", "-1") devuelve `null` y el
  formulario muestra un error.
