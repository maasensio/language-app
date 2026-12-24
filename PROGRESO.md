# Progreso

## Estado

Etapa 1 (tarjetas) terminada, con frases de contextos generales. Etapa 2 (publicación) en curso.

## Siguiente paso

Etapa 2: publicar en GitHub Pages y probar en el iPhone.

## Etapas

- [x] 0. Base: Git y registro de progreso
- [x] 1. Tarjetas: 20 frases que se giran
- [ ] 2. Publicación en GitHub Pages
- [ ] 3. Audio con la voz del navegador
- [ ] 4. Repaso espaciado y progreso guardado
- [ ] 5. Copia manual: exportar e importar el progreso
- [ ] 6. Instalación y uso sin conexión
- [ ] 7. Más contenido por temas

El segundo idioma vendrá después de la etapa 7.

## Decisiones

| Decisión | Motivo |
|---|---|
| HTML, CSS y JavaScript sin librerías | Nada que instalar ni pagar, y el código se puede leer entero |
| Un archivo de contenido por idioma | Añadir un idioma no debe exigir cambiar el código |
| Tarjetas del español al alemán | Producir el idioma exige más que reconocerlo |
| Cada tarjeta destaca un sustantivo con su artículo | Aprender el género dentro de una frase real |
| Intervalos de 1, 3, 7, 14, 30, 60 y 120 días | Método fácil de entender y comprobar |
| Acertar avanza, dudar repite intervalo, fallar vuelve al principio | Tres respuestas claras |
| 5 tarjetas nuevas al día | Sesiones de 5 a 10 minutos |
| Contenido general de nivel B1-B2 y contextos variados; el trabajo es un tema más, en minoría | Aprender el idioma para cualquier situación |
| Temas mezclados en el orden de las tarjetas | Cada sesión de 5 toca contextos distintos |
| Alemán estándar, con notas sobre diferencias suizas | Sirve en cualquier región de habla alemana |
| Progreso en cada dispositivo, con copia manual | Evita cuentas y servidores |
| Importar una copia sustituye el progreso, no lo mezcla | Comportamiento sencillo y previsible |
| Publicar antes de añadir el audio | El audio y la instalación deben probarse en un iPhone real |
| Contenido en JSON (`contenido/de.json`) | Solo guarda datos y es fácil de leer y ampliar |
| Cada tarjeta tiene un identificador fijo (`de-001`) que no se cambia ni se reutiliza | El progreso guardado dependerá de él |
| Artículos y plurales contrastados con el Wikcionario alemán | Evitar enseñar un género equivocado |

## Abrir la app en el PC

Desde la carpeta del proyecto, ejecutar `python -m http.server 8000 --bind 127.0.0.1`
y abrir <http://localhost:8000>. No funciona con doble clic en `index.html`: el navegador
no permite leer así el archivo de contenido.
