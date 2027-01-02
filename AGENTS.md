# Tintamate
- PWA local en español con voseo. Sin cuentas, telemetría ni backend.
- React, TypeScript estricto, Tailwind, Vite. Fuentes locales.
- public contiene marca y recursos sin conexión. scripts genera los íconos.
- npm ci / npm run dev / npm run build / npm run preview
- Conservar datos en IndexedDB y confirmar eliminaciones.
- Actualizar este archivo y crear un commit por bloque.
## Estado
1. Marca e íconos listos.
2. Biblioteca y EPUB en src/books.ts, main.tsx y Reader.tsx. Foliate extrae texto, la posición cuenta caracteres.
3. src/pdf.tsx usa PDF.js, Vite copia recursos locales. src/txt.ts admite UTF-8 y Windows-1252.
4. Notes.tsx guarda notas, subrayados y marcadores en cada libro.
5. Backup.tsx exporta ZIP v1 y restaura en una transacción tras confirmar.
6. Versión compilada y probada en Edge de escritorio con npm test.
- cache.mjs genera dist/sw.js para la raíz del sitio. Usar HTTPS o localhost.
- scripts/test.mjs usa perfil temporal, desconexión simulada y ancho móvil.
- Índice EPUB derivado de encabezados. Sin maquetación fija ni imágenes interiores.
- Pendiente verificación en iOS/Android físicos e instalación desde el sistema.
- README.md documenta ejecución, alcance y fuentes de los cinco clásicos.
- Colección Yoga con dos EPUB históricos en inglés y portadas propias.
- init migra yoga-v1 de manera atómica sin reemplazar libros existentes.
- Compilación y npm test verificados con la colección Yoga.
- PDF de Yogananda recibido, muestra de 26 páginas. Importación privada pendiente.
- PDF.js usa compilaciones legacy en lector y worker para Chrome sin Uint8Array.toHex.
