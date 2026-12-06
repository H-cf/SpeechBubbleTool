# 💬 SpeechBubbleTool

**Editor web de burbujas de diálogo, cuadros de texto y SFX con personalidad para manga, cómic y fanfic.**
Funciona en el navegador, sin instalar nada y sin subir tus imágenes a ningún servidor.

*A browser-based editor for manga/comic speech bubbles, captions and sound effects. Spanish UI. Everything runs locally in your browser.*

[![Versión](https://img.shields.io/badge/versión-1.9.1-ff7a59)](CHANGELOG.md)
[![Licencia: GPL v3](https://img.shields.io/badge/licencia-GPL--3.0-blue)](LICENSE)
[![Pruébala en línea](https://img.shields.io/badge/▶-Abrir%20en%20el%20navegador-9b5bff)](https://h-cf.github.io/SpeechBubbleTool/)

![Resultado de ejemplo](docs/img/00-resultado.jpg)

---

## ✨ Qué hace

- **Burbujas con personalidad**, no óvalos genéricos: habla, pensamiento, grito, explosión, miedo, nervioso, radio/robot, flash manga, narración, cajas a mano y cuadro de diálogo estilo novela visual. Cada forma tiene **irregularidad**, **variación** entre lóbulos/picos/ondas y un botón 🎲 para generar otra versión.
- **Biblioteca de ~600 estilos** (formas × temas de color, transparencias, bordes, sombras) y **🎲 aleatorio** para burbujas y SFX.
- **843 onomatopeyas japonesas de manga en romaji** en 27 categorías (golpes, puertas, pasos, lluvia, cigarras, besos, latidos, aura «gogogo», terror…), con su significado y un estilo según lo que expresan. Buscador por romaji o por significado en español.
- **Tamaño de texto con deslizador** en tres modos: automático (llena la burbuja), fijo, o fijo con **la burbuja adaptándose al texto**; **margen al borde** ajustable y cambio rápido **horizontal ↔ vertical**.
- **Texto que se ajusta a la forma** de la burbuja, con **rotación independiente**: rotas la burbuja entera o solo el texto dentro de ella.
- **Estilo por palabra**: color, negrita, cursiva o tamaño en una sola palabra. **Emojis** y **~270 kaomojis** por categoría.
- **Colas** arrastrables: punta, línea a mano, zigzag o burbujitas, con curva y origen personalizable, y **cola negativa** (recorte en cuña) para personajes fuera de escena.
- **Bordes y rellenos**: borde sólido o discontinuo (largo y separación de trazos), **segundo borde** por dentro o por fuera a la distancia que quieras, y **relleno en degradado** lineal, reflejado, radial o cónico con varios colores.
- **Burbujas padre e hijas**: se fusionan en un solo contorno y las hijas siguen al padre al moverlo o rotarlo.
- **Lazo ✏️**: dibuja a mano (o por puntos) la zona interior de un cuadro o burbuja de la imagen y el texto se ajusta a esa forma, con fondo siempre transparente.
- **Detecta burbujas que ya vienen en la imagen** (por ejemplo, generadas con IA): borra su interior y ajusta tu texto a su borde.
- **Google Fonts** escribiendo solo el nombre o pegando la URL.
- **Exportación** a PNG con transparencia: todo, solo las burbujas o solo la selección (recortada o en su posición sobre un lienzo de 2432×1664 u otro tamaño), al **portapapeles**, con **Ctrl+S** junto a la imagen base o **arrastrando la miniatura** a una carpeta.

![Interfaz](docs/img/01-interfaz.png)

---

## 🚀 Instalación

### Opción 1 · En la web (sin instalar nada)

Abre **https://h-cf.github.io/SpeechBubbleTool/** en **Microsoft Edge** o **Google Chrome**.

### Opción 2 · Con Git

```bash
git clone https://github.com/H-cf/SpeechBubbleTool.git
cd SpeechBubbleTool
```

Luego abre `index.html` con doble clic (Edge o Chrome). No necesita servidor, Node ni Python.

> **Recomendado:** si quieres todas las funciones de guardado (Ctrl+S sobre el archivo original, portapapeles), sírvela en local:
> ```bash
> python -m http.server 8000
> ```
> y abre `http://localhost:8000`.

### Opción 3 · Descarga en ZIP

Descarga la última versión desde [**Releases**](https://github.com/H-cf/SpeechBubbleTool/releases), descomprime y abre `index.html`.

**Requisitos:** un navegador basado en Chromium (Edge, Chrome, Brave, Opera). Firefox y Safari abren la herramienta, pero no tienen Ctrl+S directo, arrastrar a carpeta ni copia de imágenes al portapapeles. Las fuentes de Google necesitan conexión a internet.

---

## 📖 Cómo se usa

### 1. Imagen base
Pulsa **🖼️ Imagen base**, arrastra una imagen al lienzo o pégala con **Ctrl+V**. El documento toma su tamaño. También puedes trabajar sin imagen y exportar solo las burbujas.

### 2. Añadir burbujas
Haz clic en una de las **Básicas** (panel izquierdo), abre **📚 Biblioteca completa** o prueba **🎲 Burbuja / 🎲 SFX**.

![Biblioteca](docs/img/02-biblioteca.png)

### 3. Editar en el lienzo

| Tirador | Qué hace |
|---|---|
| ◻ blancos | Tamaño (Mayús = proporcional) |
| ● azul | Rotar **toda** la burbuja con su texto (Mayús = saltos de 15°) |
| ● morado + **T** | Rotar o mover **solo el texto** dentro de la burbuja |
| ● naranja | Punta de la cola |
| ◆ amarillo | Curva de la cola |
| ● verde | Por dónde nace la cola (opción avanzada de cada cola) |

Todos los deslizadores tienen al lado un recuadro para escribir el valor exacto. En el panel derecho tienes la forma, los colores, el borde, el control **Tamaño %** (0–200, botón 100 %), **Irregularidad** y **Variación**.

**Cola negativa:** arrastra la punta naranja **dentro** de la burbuja (o elige «Negativa (recorte)» en el tipo de cola) y la cola recorta una cuña en la burbuja: ideal para quien habla desde fuera de la viñeta. «Ancho base» es la abertura y «Curva» (o el rombo amarillo) curva la cuña entera hacia un lado.

**Bordes:** el botón **＋** junto a «Tipo de borde» añade un **segundo borde** (sólido o discontinuo) con su color, grosor y **distancia**: negativa = por dentro, positiva = por fuera (el espacio entre ambos queda transparente). En los bordes discontinuos puedes ajustar el **largo de los trazos** y la **separación**.

**Relleno:** color sólido o degradado **lineal, reflejado, radial o cónico**, con hasta 8 colores y el porcentaje exacto donde cambia cada uno, ángulo, centro y radio.

![Colas](docs/img/07-colas.png)
![Variación](docs/img/08-variacion.png)

### 4. Texto, estilo por palabra, emojis y kaomojis
**Tamaño texto** tiene tres modos:
- **Automático**: el texto llena la burbuja; el deslizador es el tamaño máximo.
- **Fijo**: el texto mide lo que marques en el deslizador (px).
- **Fijo: la burbuja se adapta** *(modo por defecto en burbujas y cuadros nuevos)*: la burbuja crece o encoge sola para que el texto quepa (al escribir, al cambiar el tamaño, la fuente o el margen). Si agrandas la burbuja con los tiradores, el texto crece con ella. Los cuadros de diálogo conservan su ancho y solo ajustan el alto.

**Margen al borde** controla el espacio entre el texto y el contorno. El botón **↕ / ↔** junto a «Ancho × alto» pasa la burbuja de horizontal a vertical y viceversa.

Escribe en el editor del panel derecho. Selecciona una palabra y usa la barra: **B**, *I*, color, tamaño relativo. 😀 abre emojis y **(^‿^)** abre los kaomojis por categoría.

![Texto y kaomojis](docs/img/04-texto-kaomojis.png)

### 5. Onomatopeyas japonesas
**🇯🇵 Onomatopeyas japonesas** abre la colección. Busca por romaji (`doki doki`, `zaa`, `gogogo`) o por significado (`lluvia`, `beso`, `puerta`). Cada una trae un estilo según su significado, o puedes forzar otro en el desplegable.

![Onomatopeyas](docs/img/03-onomatopeyas.png)

### 6. Burbujas padre e hijas
Selecciona la burbuja **padre** → **🔗 Unir** → haz clic en cada burbuja **hija** → **Esc**. Las hijas pierden la cola, se fusionan con el padre y lo siguen. En **Capas** aparecen sangradas bajo su padre. **✂ Desunir** las separa.

![Padre e hijas](docs/img/05-padre-hijas.png)

### 7. Burbujas que ya vienen en la imagen
**🎯 Detectar** → clic en el fondo de la burbuja (no sobre una letra). Se borra el interior conservando el borde original, y tu texto se ajusta a esa forma. Si se «escapa», baja la tolerancia (**tol**); si quedan restos, sube **Expandir borrado**.

![Detección](docs/img/09-deteccion.png)

### 8. Zona de texto con lazo
**✏️ Lazo** → **arrastra** para dibujar a mano alzada, o haz **clic punto a punto** (cierra con clic en el primer punto, doble clic o **Enter**; **Retroceso** borra el último punto; **Esc** cancela). Se crea una zona **transparente y sin borde** con la forma que dibujaste: sirve para colocar texto dentro de un cuadro o burbuja que ya está en la imagen, aunque la detección automática no lo encuentre. Conserva todos los controles de texto (fuente, estilo por palabra, tamaño, rotación del texto, alineación…). En el editor se marca con una línea discontinua morada que no sale al exportar.

Para **editar la forma** de una zona ya creada: selecciónala y pulsa **➕ Añadir con lazo** o **➖ Restar con lazo** (o, con ✏️ Lazo activo, empieza a dibujar con **Mayús** para añadir o **Alt** para restar). Para restar, el trazo debe tocar el borde de la zona: un hueco cerrado en el centro no se aplica.

![Lazo](docs/img/10-lazo.png)

### 9. Guardar y exportar

- **Ctrl+S / 💾 Guardar**: guarda sobre la imagen base (mismo nombre y formato, en su carpeta), con confirmación. **Guardar copia…** abre el diálogo en esa misma carpeta.
- **Ctrl+Mayús+S**: guardar como. El navegador recuerda la última carpeta.
- **Miniatura «Arrastrar a carpeta»**: arrástrala al Explorador de archivos y se guarda ahí como PNG.
- **⬇ Exportar (Ctrl+E)**: todo, solo burbujas, selección recortada o selección sobre un lienzo de tamaño personalizado; a archivo o **📋 al portapapeles**.
- **🗂️ Proyecto (Ctrl+Alt+S)**: archivo `.sbt.json` editable con todo (incluida la imagen base).

![Exportar](docs/img/06-exportar.png)

> ⚠️ **Ctrl+S → Sobrescribir reemplaza tu imagen original.** Si quieres conservarla, usa **Guardar copia…**.

### Atajos

| Atajo | Acción |
|---|---|
| Ctrl+S / Ctrl+Mayús+S / Ctrl+Alt+S | Guardar imagen / guardar como / guardar proyecto |
| Ctrl+E | Exportar |
| Ctrl+Z / Ctrl+Y | Deshacer / rehacer |
| Ctrl+D · Supr | Duplicar · eliminar |
| Flechas (Mayús ×10) | Mover la selección |
| Rueda · Espacio o clic derecho + arrastrar | Zoom · mover la vista |
| Doble clic | Editar el texto |
| Esc | Salir del modo / deseleccionar |

Arrastra los bordes entre paneles para redimensionarlos (doble clic para restablecer).

---

## 🗂️ Estructura

```
index.html        interfaz
css/app.css       estilos
js/util.js        utilidades y versión
js/shapes.js      formas, colas y conectores
js/text.js        ajuste de texto a la forma y SFX
js/richtext.js    editor con estilo por palabra, emojis y kaomojis
js/jpdata.js      onomatopeyas japonesas y kaomojis
js/fonts.js       Google Fonts
js/presets.js     biblioteca, estilos de onomatopeyas y generador aleatorio
js/render.js      render (fusión de contornos y transparencias)
js/detect.js      detección de burbujas en la imagen
js/app.js         aplicación
```

JavaScript puro, sin dependencias ni compilación.

---

## 🤖 Créditos

**SpeechBubbleTool fue creada en su totalidad por [Claude](https://claude.ai) (Anthropic)**: código, diseño, datos de onomatopeyas y kaomojis, documentación y capturas.
**Hiroto** la ideó y la dirigió como usuario: qué debía hacer, cómo debía comportarse y qué mejorar en cada versión.

Las fuentes se cargan desde [Google Fonts](https://fonts.google.com) y tienen sus propias licencias (en su mayoría SIL Open Font License).

## 📄 Licencia

[GNU General Public License v3.0](LICENSE). Puedes usarla, estudiarla, modificarla y compartirla; las versiones modificadas que distribuyas también deben ser GPL-3.0 y con su código disponible.

---

<p align="center"><sub>SpeechBubbleTool v1.9.1 · compartida por <b>Hiroto</b></sub></p>
