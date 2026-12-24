// Este archivo no contiene frases ni sabe nada de un idioma concreto:
// solo lee un archivo de «contenido/» y muestra sus tarjetas.
const ARCHIVO_DE_CONTENIDO = "contenido/de.json";

const $ = (id) => document.getElementById(id);

let tarjetas = [];
let actual = 0;

function girar(mostrarDetras) {
  $("tarjeta").classList.toggle("girada", mostrarDetras);
  // La cara que no se ve tampoco debe leerla un lector de pantalla.
  $("delante").setAttribute("aria-hidden", mostrarDetras);
  $("detras").setAttribute("aria-hidden", !mostrarDetras);
}

function mostrar(posicion) {
  actual = posicion;
  const { tema, es, frase, palabra, nota } = tarjetas[actual];

  // Al cambiar de tarjeta se vuelve a la cara delantera sin animación.
  // Con ella, la respuesta nueva se vería un instante durante el giro.
  $("tarjeta").classList.add("sin-animacion");
  girar(false);

  $("tema").textContent = tema;
  $("frase-es").textContent = es;
  $("frase").textContent = frase;
  $("sustantivo").textContent = `${palabra.articulo} ${palabra.texto}`;
  $("significado").textContent = palabra.es;
  $("plural").textContent = `Plural: ${palabra.plural}`;
  $("nota").textContent = nota ?? "";
  $("nota").hidden = !nota;

  $("posicion").textContent = `${actual + 1} de ${tarjetas.length}`;
  $("anterior").disabled = actual === 0;
  $("siguiente").disabled = actual === tarjetas.length - 1;

  $("tarjeta").offsetWidth; // Obliga al navegador a aplicar el cambio ya.
  $("tarjeta").classList.remove("sin-animacion");
}

function mover(pasos) {
  const destino = actual + pasos;
  if (destino >= 0 && destino < tarjetas.length) mostrar(destino);
}

async function iniciar() {
  try {
    const respuesta = await fetch(ARCHIVO_DE_CONTENIDO);
    if (!respuesta.ok) throw new Error(`Respuesta ${respuesta.status}`);
    const contenido = await respuesta.json();

    tarjetas = contenido.tarjetas;
    $("idioma").textContent = contenido.nombre;
    // Indica el idioma de la frase para que se pronuncie y divida bien.
    $("frase").lang = contenido.idioma;
    $("sustantivo").lang = contenido.idioma;

    mostrar(0);
    $("aviso").hidden = true;
    $("tarjeta").hidden = false;
    $("controles").hidden = false;
  } catch (error) {
    console.error(error);
    $("aviso").textContent = "No se han podido cargar las tarjetas. Recarga la página para intentarlo de nuevo.";
    return;
  }

  $("tarjeta").addEventListener("click", () => {
    girar(!$("tarjeta").classList.contains("girada"));
  });
  $("anterior").addEventListener("click", () => mover(-1));
  $("siguiente").addEventListener("click", () => mover(1));
  document.addEventListener("keydown", (evento) => {
    if (evento.key === "ArrowLeft") mover(-1);
    if (evento.key === "ArrowRight") mover(1);
  });
}

iniciar();
