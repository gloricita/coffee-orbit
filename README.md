# Coffee Orbit — Guía rápida para editar y publicar gratis

> **Idea creativa y desarrollo:** Lozano en conjunto con Devin.

Esta carpeta contiene toda tu página 3D lista para usar. No necesitas instalar programas ni saber programar para cambiar los videos, los logos o publicarla gratis en internet.

---

## 1. Cambiar los 3 videos (MP4)

1. Abre la carpeta `assets/videos/`.
2. Verás 3 archivos de prueba:
   - `video1.mp4`
   - `video2.mp4`
   - `video3.mp4`
3. **Reemplázalos por tus 3 videos reales usando exactamente esos mismos nombres** (`video1.mp4`, `video2.mp4`, `video3.mp4`).

**Recomendación para que carguen rápido y se vean nítidos:**
- Formato vertical **9:16** (tipo TikTok / Reels), 10 a 15 segundos.
- Resolución **720×1280** o **1080×1920** en formato `.mp4` (H.264).
- Peso ideal: menos de **8 MB** por video.

---

## 2. Cambiar los 2 logos (esquina superior izquierda)

1. Abre la carpeta `assets/logos/`.
2. Guarda tus 2 logos ahí (pueden ser `.png` con fondo transparente o `.svg`).
3. Si los guardas como `logo1.png` y `logo2.png`, abre el archivo `config.json` con el Bloc de notas y cambia las líneas:
   ```json
   "src": "assets/logos/logo1.png"
   "src": "assets/logos/logo2.png"
   ```
   *(Si solo quieres mostrar 1 logo o ninguno, cambia `"visible": true` por `"visible": false`.)*

---

## 3. Cambiar títulos, colores o música (opcional)

Abre el archivo `config.json` con el Bloc de notas (o cualquier editor de texto):

- **Títulos de cada video:** cambia `"title"` y `"subtitle"` en la sección `"videos"`.
- **Color de fondo:** cambia `"backgroundColor"` y `"glowColor"` por cualquier color en código hexadecimal (por ejemplo `"#140b07"`).
- **Estilo del efecto 3D:** `"theme"` viene en `"coffee-steam"` (humo sutil de café caliente). También puedes cambiarlo a `"coffee-liquid"` si quieres probar la versión de café líquido.
- **Música propia (opcional):** la página ya incluye música ambiental suave tipo café lounge sin derechos de autor. Si prefieres una canción `.mp3` tuya, guárdala como `assets/audio/coffee-ambient.mp3` y se reproducirá automáticamente.

---

## 4. Publicarla gratis en internet (2 opciones muy fáciles)

### Opción A — Netlify Drop (la más rápida, en 30 segundos)
1. Entra a [https://app.netlify.com/drop](https://app.netlify.com/drop) (crea una cuenta gratuita si aún no tienes).
2. Arrastra la carpeta `coffee-orbit` (ya descomprimida y con tus 3 videos adentro) al recuadro de la pantalla.
3. En segundos te dará un enlace público (`https://....netlify.app`) listo para abrir en cualquier navegador o proyector.
4. Para actualizar los videos después, solo vuelves a arrastrar la carpeta actualizada en la pestaña **Deploys**.

### Opción B — GitHub Pages (gratis desde tu repositorio)
1. Entra a tu repositorio en GitHub.
2. Para cambiar un video, entra a la carpeta `assets/videos/`, haz clic en **Add file → Upload files**, sube el archivo con el mismo nombre (`video1.mp4`, `video2.mp4` o `video3.mp4`) y pulsa **Commit changes**.
3. Para activar la página web pública: ve a **Settings → Pages → Source: Deploy from a branch**, elige la rama `main` y carpeta `/ (root)`, y pulsa **Save**.
4. En 1 minuto GitHub te dará tu enlace permanente (`https://tu-usuario.github.io/coffee-orbit/`).

---

## Atajos útiles durante tu presentación

- **Clic en un teléfono:** lo trae al centro y reproduce el video con audio.
- **Clic fuera / botón Volver / tecla `ESC`:** regresa el teléfono a la órbita.
- **Tecla `F` o botón Pantalla completa:** activa o sale de pantalla completa.
- **Tecla `M` o botón Sonido:** activa o silencia la música ambiental.

> **Nota:** Por seguridad de los navegadores, si abres `index.html` con doble clic directo en tu PC, los videos 3D pueden verse en negro. Para probarlo siempre usa el enlace publicado (Netlify o GitHub Pages).
