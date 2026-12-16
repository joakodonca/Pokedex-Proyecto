"use strict";

// Encapsula la lógica para no mezclar variables con los otros scripts del sitio.
(() => {
    const formulario = document.querySelector("#busquedaPokemonGestor");
    const entrada = document.querySelector("#entradaBusqueda");
    const mostrador = document.querySelector("#mostradorPokemon");

    // Este script solo se ejecuta en la página del gestor de equipos.
    if (!formulario || !entrada || !mostrador) return;

    // Convierte los nombres y estadísticas que devuelve la API a etiquetas en español.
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

    // Evita solicitudes repetidas y descarta resultados de búsquedas anteriores.
    let solicitudActual = 0;
    let graficoEstadisticasActual = null;
    const cachePokemon = new Map();

    // Crea elementos HTML y, si se indica, agrega texto sin interpretarlo como HTML.
    function crearElemento(tag, className, texto) {
        const elemento = document.createElement(tag);
        if (className) elemento.className = className;
        if (texto !== undefined) elemento.textContent = texto;
        return elemento;
    }

    // Consulta un endpoint de PokéAPI y convierte errores HTTP en errores visibles.
    async function consultarApi(url) {
        const respuesta = await fetch(url);
        if (!respuesta.ok) {
            throw new Error("No se pudo obtener la información desde PokéAPI.");
        }
        return respuesta.json();
    }

    // Recupera un Pokémon por nombre o número y conserva la respuesta en caché.
    async function obtenerPokemon(nombre) {
        const clave = String(nombre).toLowerCase();
        if (!cachePokemon.has(clave)) {
            cachePokemon.set(
                clave,
                consultarApi(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(clave)}`)
            );
        }
        return cachePokemon.get(clave);
    }

    // Busca una descripción o categoría en español y usa inglés como alternativa.
    function obtenerTextoEspecie(especie, campo, idiomaAlternativo) {
        const traducciones = especie[campo] || [];
        const entrada = traducciones.find(item => item.language.name === "es")
            || traducciones.find(item => item.language.name === idiomaAlternativo);
        return entrada ? (entrada.flavor_text || entrada.genus || "").replace(/[\f\n]/g, " ") : "";
    }

    // Traduce el valor de género de PokéAPI a porcentajes legibles.
    function obtenerGenero(rate) {
        if (rate === -1) return "Sin género";
        const porcentajeHembra = rate * 12.5;
        const porcentajeMacho = 100 - porcentajeHembra;
        if (porcentajeMacho === 0) return "Hembra";
        if (porcentajeHembra === 0) return "Macho";
        return `Macho ${porcentajeMacho}% / Hembra ${porcentajeHembra}%`;
    }

    // Construye una etiqueta visual para un tipo, con su traducción y clase CSS.
    function crearEtiquetaTipo(nombre) {
        return crearElemento(
            "span",
            `etiqueta-tipo text-center text-capitalize tipo-${nombre}`,
            nombresTipos[nombre] || nombre
        );
    }

    // Calcula las debilidades combinando las relaciones de todos los tipos del Pokémon.
    async function obtenerDebilidades(tipos) {
        const respuestas = await Promise.all(
            tipos.map(({ type }) => consultarApi(type.url))
        );
        const multiplicadores = new Map();

        // Acumula el daño que recibe un tipo de ataque contra cada tipo defensor.
        const acumularMultiplicador = (nombreTipo, factor) => {
            const valorActual = multiplicadores.has(nombreTipo)
                ? multiplicadores.get(nombreTipo)
                : 1;
            multiplicadores.set(nombreTipo, valorActual * factor);
        };

        respuestas.forEach(({ damage_relations }) => {
            damage_relations.double_damage_from.forEach(({ name }) => {
                acumularMultiplicador(name, 2);
            });
            damage_relations.half_damage_from.forEach(({ name }) => {
                acumularMultiplicador(name, 0.5);
            });
            damage_relations.no_damage_from.forEach(({ name }) => {
                acumularMultiplicador(name, 0);
            });
        });

        return Array.from(multiplicadores.entries())
            .filter(([, multiplicador]) => multiplicador > 1)
            .sort((a, b) => b[1] - a[1]);
    }

    // Convierte una cadena de evolución ramificada en rutas completas.
    function obtenerRutasEvolutivas(raiz) {
        function recorrer(nodo, ruta) {
            const rutaActual = ruta.concat(nodo.species.name);
            if (nodo.evolves_to.length === 0) return [rutaActual];
            return nodo.evolves_to.flatMap(siguiente => recorrer(siguiente, rutaActual));
        }
        return recorrer(raiz, []);
    }

    // Selecciona la ilustración oficial normal o shiny, con sprites alternativos.
    function imagenOficial(pokemon, shiny) {
        const artwork = pokemon.sprites.other?.["official-artwork"];
        return (shiny ? artwork?.front_shiny : artwork?.front_default)
            || (shiny ? pokemon.sprites.front_shiny : pokemon.sprites.front_default)
            || "assets/img/placeholder.png";
    }

    // Carga los Pokémon de cada ruta y crea tarjetas que permiten abrir su ficha.
    async function crearEvoluciones(cadena, numeroSolicitud) {
        const seccion = crearElemento("section", "evoluciones-pokemon text-white");
        seccion.appendChild(crearElemento("h4", "m-0", "Evoluciones"));

        const rutas = obtenerRutasEvolutivas(cadena);
        const pokemonPorNombre = new Map();
        const nombres = [...new Set(rutas.flat())];

        await Promise.all(nombres.map(async nombre => {
            pokemonPorNombre.set(nombre, await obtenerPokemon(nombre));
        }));

        if (numeroSolicitud !== solicitudActual) return seccion;

        const lista = crearElemento(
            "div",
            "lista-evoluciones d-flex align-items-center justify-content-center flex-wrap"
        );
        rutas.forEach(ruta => {
            const camino = crearElemento(
                "div",
                "ruta-evolutiva d-flex align-items-center justify-content-center flex-wrap w-100"
            );
            ruta.forEach((nombre, indice) => {
                const pokemon = pokemonPorNombre.get(nombre);
                if (indice > 0) {
                    camino.appendChild(crearElemento("span", "flecha-evolucion", "›"));
                }

                const tarjeta = crearElemento(
                    "button",
                    "tarjeta-evolucion d-flex flex-column align-items-center gap-1 p-1 border-0 rounded-3 bg-transparent text-white text-center"
                );
                tarjeta.type = "button";
                tarjeta.dataset.pokemon = nombre;
                tarjeta.setAttribute("aria-label", `Mostrar ${nombre}`);

                const imagen = document.createElement("img");
                imagen.className = "border border-3 border-white rounded-circle object-fit-contain";
                imagen.src = imagenOficial(pokemon, false);
                imagen.alt = nombre;
                tarjeta.append(
                    imagen,
                    crearElemento("strong", "text-capitalize", nombre),
                    crearElemento("small", "", `N.º ${String(pokemon.id).padStart(4, "0")}`)
                );
                tarjeta.addEventListener("click", () => cargarPokemon(nombre));
                camino.appendChild(tarjeta);
            });
            lista.appendChild(camino);
        });
        seccion.appendChild(lista);
        return seccion;
    }

    // Carga y presenta toda la información correspondiente al Pokémon buscado.
    async function cargarPokemon(consulta) {
        const termino = String(consulta).trim().toLowerCase();
        if (!termino) {
            entrada.setCustomValidity("Escribe el nombre o número de un Pokémon.");
            entrada.reportValidity();
            entrada.setCustomValidity("");
            return;
        }

        const numeroSolicitud = ++solicitudActual;
        mostrador.replaceChildren(crearElemento(
            "p",
            "estado-detalle-pokemon d-flex align-items-center justify-content-center text-center m-0",
            "Cargando Pokémon..."
        ));

        try {
            // Los datos de especie y cadena evolutiva están en endpoints relacionados.
            const pokemon = await obtenerPokemon(termino);
            const especie = await consultarApi(pokemon.species.url);
            const cadena = await consultarApi(especie.evolution_chain.url);
            const genero = especie.genera.find(item => item.language.name === "es")
                || especie.genera.find(item => item.language.name === "en");
            const [debilidades, evoluciones] = await Promise.all([
                obtenerDebilidades(pokemon.types),
                crearEvoluciones(cadena.chain, numeroSolicitud)
            ]);

            if (numeroSolicitud !== solicitudActual) return;

            // Encabezado e imagen principal de la ficha.
            const ficha = crearElemento("article", "detalle-pokemon d-grid");
            const titulo = crearElemento(
                "h3",
                "detalle-pokemon-titulo d-flex align-items-baseline justify-content-center flex-wrap text-center text-capitalize m-0",
                pokemon.name
            );
            titulo.appendChild(crearElemento(
                "span",
                "detalle-pokemon-numero",
                `N.º ${String(pokemon.id).padStart(4, "0")}`
            ));

            const principal = crearElemento("div", "detalle-pokemon-principal d-grid");
            const panelImagen = crearElemento(
                "div",
                "detalle-pokemon-imagen d-flex align-items-center justify-content-center overflow-hidden"
            );
            const imagen = document.createElement("img");
            imagen.className = "img-fluid object-fit-contain";
            let shiny = false;
            imagen.src = imagenOficial(pokemon, shiny);
            imagen.alt = pokemon.name;
            panelImagen.appendChild(imagen);

            // Descripción, selector normal/shiny y datos generales.
            const contenido = crearElemento("div", "detalle-pokemon-contenido d-flex flex-column");
            const descripcion = obtenerTextoEspecie(especie, "flavor_text_entries", "en")
                || "Descripción no disponible.";
            contenido.appendChild(crearElemento(
                "p",
                "detalle-pokemon-descripcion mb-0 lh-base",
                descripcion
            ));

            const controlesVersion = crearElemento(
                "div",
                "detalle-pokemon-versiones d-flex flex-wrap align-items-center gap-2"
            );
            controlesVersion.appendChild(crearElemento("span", "", "Versión:"));
            const botonNormal = crearElemento("button", "", "Normal");
            const botonShiny = crearElemento("button", "", "Shiny");
            botonNormal.type = "button";
            botonShiny.type = "button";
            botonNormal.setAttribute("aria-pressed", "true");
            botonShiny.setAttribute("aria-pressed", "false");
            botonShiny.disabled = !pokemon.sprites.other?.["official-artwork"]?.front_shiny
                && !pokemon.sprites.front_shiny;
            botonNormal.addEventListener("click", () => {
                shiny = false;
                imagen.src = imagenOficial(pokemon, shiny);
                botonNormal.setAttribute("aria-pressed", "true");
                botonShiny.setAttribute("aria-pressed", "false");
            });
            botonShiny.addEventListener("click", () => {
                shiny = true;
                imagen.src = imagenOficial(pokemon, shiny);
                botonNormal.setAttribute("aria-pressed", "false");
                botonShiny.setAttribute("aria-pressed", "true");
            });
            controlesVersion.append(botonNormal, botonShiny);
            contenido.appendChild(controlesVersion);

            const datos = crearElemento("div", "detalle-pokemon-datos d-grid text-white");
            [
                ["Altura", `${pokemon.height / 10} m`],
                ["Peso", `${pokemon.weight / 10} kg`],
                ["Categoría", genero ? genero.genus : "Desconocida"],
                ["Género", obtenerGenero(especie.gender_rate)],
                ["Habilidades", pokemon.abilities.map(({ ability }) => ability.name.replaceAll("-", " ")).join(", ")]
            ].forEach(([etiqueta, valor]) => {
                const dato = crearElemento("div", "detalle-pokemon-dato d-grid");
                dato.append(
                    crearElemento("small", "", etiqueta),
                    crearElemento("strong", "text-capitalize", valor)
                );
                datos.appendChild(dato);
            });
            contenido.appendChild(datos);

            // Tipos y debilidades calculadas según las relaciones de combate.
            const seccionTipos = crearElemento("section", "d-grid gap-2");
            seccionTipos.appendChild(crearElemento("h4", "m-0", "Tipo"));
            const etiquetasTipos = crearElemento("div", "etiquetas-pokemon d-flex flex-wrap");
            pokemon.types.forEach(({ type }) => etiquetasTipos.appendChild(crearEtiquetaTipo(type.name)));
            seccionTipos.appendChild(etiquetasTipos);
            contenido.appendChild(seccionTipos);

            const seccionDebilidades = crearElemento("section", "d-grid gap-2");
            seccionDebilidades.appendChild(crearElemento("h4", "m-0", "Debilidades"));
            const etiquetasDebilidades = crearElemento("div", "etiquetas-pokemon d-flex flex-wrap");
            debilidades.forEach(([tipo, multiplicador]) => {
                const etiqueta = crearEtiquetaTipo(tipo);
                etiqueta.title = `${multiplicador}× de daño`;
                etiquetasDebilidades.appendChild(etiqueta);
            });
            if (debilidades.length === 0) {
                etiquetasDebilidades.appendChild(crearElemento("span", "", "Sin debilidades"));
            }
            seccionDebilidades.appendChild(etiquetasDebilidades);
            contenido.appendChild(seccionDebilidades);

            principal.append(panelImagen, contenido);

            // Coloca el árbol de evoluciones bajo la ficha principal.
            const inferior = crearElemento("div", "row g-3 align-items-stretch");
            const colEstadisticas = crearElemento("div", "col-12 col-md-6 d-flex");
            const estadisticas = crearEstadisticas(pokemon);
            estadisticas.classList.add("w-100");
            colEstadisticas.appendChild(estadisticas);

            const colEvoluciones = crearElemento("div", "col-12 col-md-6 d-flex");
            evoluciones.classList.add("w-100");
            colEvoluciones.appendChild(evoluciones);

            inferior.append(colEstadisticas, colEvoluciones);
            ficha.append(titulo, principal, inferior);
            mostrador.replaceChildren(ficha);

            entrada.value = pokemon.name;
            localStorage.setItem("pokemonSeleccionado", pokemon.name);
        } catch (error) {
            if (numeroSolicitud !== solicitudActual) return;
            console.error(error);
            mostrador.replaceChildren(
                crearElemento(
                    "p",
                    "estado-detalle-pokemon error-detalle-pokemon d-flex align-items-center justify-content-center text-center m-0",
                    "No se encontró el Pokémon o no fue posible cargar sus datos. Intenta nuevamente."
                )
            );
            if (graficoEstadisticasActual) {
                graficoEstadisticasActual.destroy();
                graficoEstadisticasActual = null;
            }
        }
    }

    // Evita que el formulario recargue la página y realiza la búsqueda solicitada.
    formulario.addEventListener("submit", evento => {
        evento.preventDefault();
        cargarPokemon(entrada.value);
    });

    // Al abrir el gestor, restaura el último Pokémon o muestra Bulbasaur por defecto.
    cargarPokemon(localStorage.getItem("pokemonSeleccionado") || "bulbasaur");

    function crearEstadisticas(pokemon) {
        const seccion = crearElemento("section", "estadisticas-pokemon d-flex flex-column justify-content-between");
        seccion.appendChild(crearElemento("h4", "m-0", "Puntos de base"));

        const contenedorCanvas = crearElemento("div", "contenedor-grafico-estadisticas mt-2");
        const canvas = document.createElement("canvas");
        canvas.id = "graficoPuntosBase";
        canvas.setAttribute("aria-label", `Puntos de base de ${pokemon.name}`);
        contenedorCanvas.appendChild(canvas);
        seccion.appendChild(contenedorCanvas);

        const ordenStats = [
            "hp",
            "attack",
            "defense",
            "special-attack",
            "special-defense",
            "speed"
        ];
        const etiquetasCortas = [
            "PS",
            "Ataque",
            "Defensa",
            ["Ataque", "Especial"],
            ["Defensa", "Especial"],
            "Velocidad"
        ];

        const mapaStats = new Map(pokemon.stats.map(item => [item.stat.name, item.base_stat]));
        const valores = ordenStats.map(clave => mapaStats.get(clave) ?? 0);
        const maximoEscala = 255;
        const restante = valores.map(valor => Math.max(0, maximoEscala - valor));

        if (graficoEstadisticasActual) {
            graficoEstadisticasActual.destroy();
        }

        const pluginSegmentos = {
            id: "segmentosPuntosBase",
            afterDatasetsDraw(chart) {
                const { ctx, chartArea } = chart;
                if (!chartArea) return;

                const {left, right, top, bottom} = chartArea;
                const segmentos = 15;
                const alturaSegmento = (bottom - top) / segmentos;

                ctx.save();
                ctx.strokeStyle = "#a4a4a4";
                ctx.lineWidth = 3;

                for (let i = 1; i < segmentos; i++) {
                    const y = top + i * alturaSegmento;
                    ctx.beginPath();
                    ctx.moveTo(left, y);
                    ctx.lineTo(right, y);
                    ctx.stroke();
                }
                ctx.restore();
            }
        };

        graficoEstadisticasActual = new Chart(canvas, {
            type: "bar",
            data: {
                labels: etiquetasCortas,
                datasets: [
                    {
                        label: "Base",
                        data: valores,
                        backgroundColor: "#30a7d7",
                        barPercentage: 0.78,
                        categoryPercentage: 0.92
                    },
                    {
                        label: "Restante",
                        data: restante,
                        backgroundColor: "#ffffff",
                        barPercentage: 0.78,
                        categoryPercentage: 0.92
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                animation: {duration: 350},
                plugins: {
                    legend: {display: false},
                    tooltip: {
                        filter: item => item.datasetIndex === 0,
                        callbacks: {
                            label: ctx => `${ctx.parsed.y} pts`
                        }
                    }
                },
                scales: {
                    x: {
                        stacked: true,
                        grid: {display: false},
                        border: {display: false},
                        ticks: {
                            color: "#17212b",
                            font: {size: 10, weight: "bold"},
                            maxRotation: 0,
                            autoSkip: false
                        }
                    },
                    y: {
                        stacked: true,
                        min: 0,
                        max: maximoEscala,
                        display: false
                    }
                }
            },
            plugins: [pluginSegmentos]
        })
        return seccion;
    }
})();
