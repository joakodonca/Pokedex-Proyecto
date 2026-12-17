"use strict";

const nombresTipos = {
    normal: "Normal",
    fire: "Fuego",
    water: "Agua",
    electric: "Eléctrico",
    grass: "Planta",
    ice: "Hielo",
    fighting: "Lucha",
    poison: "Veneno",
    ground: "Tierra",
    flying: "Volador",
    psychic: "Psíquico",
    bug: "Bicho",
    rock: "Roca",
    ghost: "Fantasma",
    dragon: "Dragón",
    dark: "Siniestro",
    steel: "Acero",
    fairy: "Hada"
};

const clasesTipos = {
    normal: "normal",
    fire: "fuego",
    water: "agua",
    electric: "electrico",
    grass: "planta",
    ice: "hielo",
    fighting: "lucha",
    poison: "veneno",
    ground: "tierra",
    flying: "volador",
    psychic: "psiquico",
    bug: "bicho",
    rock: "roca",
    ghost: "fantasma",
    dragon: "dragon",
    dark: "siniestro",
    steel: "acero",
    fairy: "hada"
};

const formularioBusqueda = document.querySelector("#pokemonSearchForm");
const entradaBusqueda = document.querySelector("#pokemonSearchInput");
const selectorTipo = document.querySelector("#pokemonTypeSelect");
const botonEnfocarBusqueda = document.querySelector("#focusSearch");
const resultadosPokemon = document.querySelector("#pokemonResults");
const alertaPokemon = document.querySelector("#pokemonErrorMessage");

function formatearNumeroPokemon(valor) {
    return `N.º ${String(valor).padStart(4, "0")}`;
}

async function obtenerDatosPokemon(url) {
    const respuesta = await fetch(url);
    if (!respuesta.ok) throw new Error("No se pudieron cargar los datos del Pokémon.");
    return respuesta.json();
}

async function obtenerVariosPokemones(urls) {
    const pokemones = [];
    const tamanoGrupo = 10;

    for (let inicio = 0; inicio < urls.length; inicio += tamanoGrupo) {
        const urlsGrupo = urls.slice(inicio, inicio + tamanoGrupo);
        const pokemonesGrupo = await Promise.all(urlsGrupo.map((url) => obtenerDatosPokemon(url)));
        pokemones.push(...pokemonesGrupo);
    }

    return pokemones;
}

function crearTarjetaPokemon(pokemon) {
    const tarjeta = document.createElement("article");
    tarjeta.className = "card tarjeta-pokemon border-0";

    const contenedorImagen = document.createElement("div");
    contenedorImagen.className = "imagen-tarjeta-pokemon mx-auto mt-3";

    const imagen = document.createElement("img");
    imagen.className = "img-fluid";
    imagen.alt = pokemon.name;
    const urlImagen = pokemon.sprites.other?.["official-artwork"]?.front_default
        || pokemon.sprites.front_default;
    if (urlImagen) imagen.src = urlImagen;
    contenedorImagen.appendChild(imagen);
    tarjeta.appendChild(contenedorImagen);

    const informacion = document.createElement("div");
    informacion.className = "card-body informacion-tarjeta-pokemon";

    const numero = document.createElement("p");
    numero.className = "numero-pokemon mb-1";
    numero.textContent = formatearNumeroPokemon(pokemon.id);
    informacion.appendChild(numero);

    const nombre = document.createElement("h3");
    nombre.className = "nombre-pokemon card-title";
    nombre.textContent = pokemon.name.charAt(0).toUpperCase() + pokemon.name.slice(1);
    informacion.appendChild(nombre);

    const tipos = document.createElement("div");
    tipos.className = "d-flex gap-2 tipos-pokemon";
    pokemon.types.forEach(({ type: tipo }) => {
        const etiqueta = document.createElement("span");
        etiqueta.className = `tipo-pokemon ${clasesTipos[tipo.name] || "otro"}`;
        etiqueta.textContent = nombresTipos[tipo.name] || tipo.name;
        tipos.appendChild(etiqueta);
    });
    informacion.appendChild(tipos);
    tarjeta.appendChild(informacion);

    const btnFavorito = document.createElement("button");
    btnFavorito.type = "button";
    btnFavorito.className = "btn boton-favorito position-absolute top-0 end-0 m-2 p-2 d-inline-flex align-items-center justify-content-center";
    btnFavorito.setAttribute("aria-label", "Agregar a favoritos");
    btnFavorito.innerHTML = `<img src="assets/icons/star-fill.svg" alt="estrella de favoritos (vacia)" aria-hidden="true">`;
    tarjeta.appendChild(btnFavorito);

    return tarjeta;
}

function mostrarPokemones(pokemones) {
    alertaPokemon.classList.add("d-none");
    resultadosPokemon.replaceChildren(...pokemones.map(crearTarjetaPokemon));
}

function mostrarAlertaPokemonNoEncontrado() {
    alertaPokemon.textContent = "Pokémon no encontrado. Refresca la página o busca otra vez.";
    alertaPokemon.classList.remove("d-none");
    resultadosPokemon.replaceChildren();
}

function actualizarEtiquetaTipoPokemon(pokemon) {
    const opcionInicial = selectorTipo?.options[0];
    if (!opcionInicial) return;

    opcionInicial.textContent = pokemon.types
        .map(({ type: tipo }) => nombresTipos[tipo.name] || tipo.name)
        .join(" / ");
    selectorTipo.selectedIndex = 0;
}

async function cargarPokemonesIniciales() {
    try {
        const datos = await obtenerDatosPokemon("https://pokeapi.co/api/v2/pokemon?limit=20");
        if (!datos.results?.length) throw new Error("La API no devolvió Pokémon.");
        const urls = datos.results.map(({ url }) => url);
        const pokemones = await obtenerVariosPokemones(urls);
        mostrarPokemones(pokemones);
    } catch (error) {
        console.error(error);
        mostrarAlertaPokemonNoEncontrado();
    }
}

async function cargarPokemon(consulta) {
    const consultaNormalizada = String(consulta).trim().toLowerCase();
    if (!consultaNormalizada) return;

    try {
        const pokemon = await obtenerDatosPokemon(
            `https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(consultaNormalizada)}`
        );
        actualizarEtiquetaTipoPokemon(pokemon);
        mostrarPokemones([pokemon]);
    } catch (error) {
        console.error(error);
        mostrarAlertaPokemonNoEncontrado();
    }
}

async function filtrarPorTipo(tipo) {
    if (!tipo) return;

    try {
        const datos = await obtenerDatosPokemon(`https://pokeapi.co/api/v2/type/${encodeURIComponent(tipo)}`);
        const urls = datos.pokemon
            .map(({ pokemon }) => pokemon.url);
        const pokemones = await obtenerVariosPokemones(urls);
        if (!pokemones.length) throw new Error("La API no devolvió Pokémon para este tipo.");
        mostrarPokemones(pokemones);
    } catch (error) {
        console.error(error);
        mostrarAlertaPokemonNoEncontrado();
    }
}

formularioBusqueda?.addEventListener("submit", (evento) => {
    evento.preventDefault();
    cargarPokemon(entradaBusqueda.value);
});

selectorTipo?.addEventListener("change", () => {
    if (selectorTipo.value) {
        filtrarPorTipo(selectorTipo.value);
    } else {
        selectorTipo.options[0].textContent = "Busca por tipos";
        selectorTipo.selectedIndex = 0;
        cargarPokemonesIniciales();
    }
});

botonEnfocarBusqueda?.addEventListener("click", () => entradaBusqueda?.focus());

if (formularioBusqueda && resultadosPokemon) cargarPokemonesIniciales();

/* manejo de pokemons favoritos*/
resultadosPokemon?.addEventListener("click", (evento) => {
    const btn = evento.target.closest(".boton-favorito");
    if (!btn) return;

    const tarjeta = btn.closest(".tarjeta-pokemon");
    const textoNumero = tarjeta?.querySelector(".numero-pokemon")?.textContent ?? "";
    const idPokemon = Number(textoNumero.replace(/\D/g, ""));
    if (!idPokemon) return;

    // evaluar si hay un usuario activo
    const usuarioActivo = JSON.parse(localStorage.getItem("pokeweb_usuarioActivo"));
    if (!usuarioActivo) {
        alert("Debes iniciar sesión para guardar Pokémon en favoritos.");
        return;
    }
    else {
        // cambio estetico
        const estaActivo = btn.classList.toggle("boton-favorito-activo");
        btn.setAttribute("aria-label", estaActivo ? "Quitar de favoritos" : "Agregar a favoritos");
        
        // evalua si el botón está activo (osea que indica si se agregó a favoritos), esto para que el flujo de datos coincida con el cambio de la clase
        if (estaActivo) {
            if (!usuarioActivo.pokemonFavoritos.includes(idPokemon)) {
                usuarioActivo.pokemonFavoritos.push(idPokemon);
                alert("Pokémon agregado a favoritos con éxito.");
            }
        }
        else {
            usuarioActivo.pokemonFavoritos = usuarioActivo.pokemonFavoritos.filter((id) => id !== idPokemon);
            alert("Pokémon eliminado de favoritos con éxito.");
        }
        localStorage.setItem("pokeweb_usuarioActivo", JSON.stringify(usuarioActivo));     
    }
});
