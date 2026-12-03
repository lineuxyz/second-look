# Comentarios de revisión (PR #57)

1. `src/cart.js:4` — `slugify` no pasa el texto a minúsculas. Con "Mi Producto" sale
   "Mi-Producto" y el README dice que los slugs van en minúsculas. Agrega `.toLowerCase()`.

2. `src/cart.js:8` — `Number(raw)` es poco habitual para esto. Para cantidades lo estándar es
   `parseInt(raw, 10)`, cámbialo.
