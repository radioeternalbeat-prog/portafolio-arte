# Artist Studio — Portafolio Pro 🎨

Aplicación web (PWA) de gestión de portafolio artístico. Administra tu inventario de obras, cámara de estudio con filtros, dashboard financiero, galería pública compartible y generación de catálogos PDF.

## 🔗 Demo en vivo
[https://porfolio-pro-app.netlify.app](https://porfolio-pro-app.netlify.app)

## ✨ Funcionalidades
- **Inventario de obras:** agrega, edita y organiza tus obras con fotos, técnica, materiales, dimensiones, precio, estado y etiquetas.
- **Dashboard financiero:** ingresos totales, obras vendidas, precio promedio, valor de inventario y distribución por estado/técnica/año.
- **Cámara de estudio:** cámara con filtros (blanco y negro, espejo) y selector de color con complementario.
- **Galería pública:** comparte tu portafolio con clientes mediante un enlace.
- **Exportación PDF:** genera catálogos profesionales con jsPDF.
- **Respaldo de datos:** exporta e importa tu base de datos en formato JSON.

## 🚀 Tecnologías
- **HTML5 / CSS3 / JavaScript vanilla** (sin framework ni paso de build)
- **localStorage** — persistencia local de tus datos privados (obras, perfil, avatar)
- **Firebase Firestore + Auth anónimo** — publicación de la galería pública (`portfolio/public_data`)
- **jsPDF** — generación de catálogos PDF (vía CDN)
- **PWA** — `manifest.json` con iconos SVG embebidos

## 📁 Estructura
```
.
├── index.html        # Estructura de todas las vistas y modales
├── styles.css        # Estilos (tema oscuro)
├── scripts.js        # Lógica: estado, localStorage, Firebase, inventario, dashboard, cámara, PDF
├── manifest.json     # Configuración PWA
├── logo.png          # Logo principal
└── logo_premium.png  # Logo de la pantalla de licencia (placeholder, reemplazable)
```

## 💻 Ejecutar en local
Al ser un sitio estático, basta con servir la carpeta con cualquier servidor HTTP:

```bash
# Con Python
python3 -m http.server 8000

# Con Node
npx serve .
```

Luego abre `http://localhost:8000`.

## ☁️ Despliegue
### Netlify (recomendado, vía Git)
Conecta este repositorio en Netlify. No requiere comando de build; el directorio de publicación es la raíz (`.`). Ver `netlify.toml`.

### GitHub Pages
Activa Pages sobre la rama `main`, carpeta raíz.

## 🔥 Configuración de Firebase
La configuración de Firebase (`firebaseConfig`) está embebida al inicio de `scripts.js`. La API key de Firebase **no es un secreto**: está diseñada para ser pública. La seguridad real depende de las **reglas de seguridad de Firestore**, no de ocultar la clave.

Si continúas el desarrollo con tu propio proyecto de Firebase, reemplaza el bloque `firebaseConfig` y configura reglas de Firestore adecuadas.

## 💾 Cómo restaurar datos
Si tienes un archivo de respaldo (`hub_arte_backup.json` u otro JSON exportado):
1. Abre la app en tu navegador.
2. Ve a **Perfil → Importar Datos (JSON)**.
3. Selecciona tu archivo de respaldo.

## 👤 Autor
Danilo González — beathappycl@gmail.com
