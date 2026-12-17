"use strict";

(() => {
    // Elementos principales usados para buscar y mostrar la información.
    const formulario = document.querySelector("#busquedaPokemonGestor");
    const entrada = document.querySelector("#entradaBusqueda");
    const mostrador = document.querySelector("#mostradorPokemon");
    const listaEquiposGuardados = document.querySelector("#listaEquiposGuardados");

    if (!formulario || !entrada || !mostrador || !listaEquiposGuardados) return;

    // Traducción de los nombres de tipos para las etiquetas de la interfaz.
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

    let solicitudActual = 0;
    let graficoEstadisticasActual = null;
    let graficoEstadisticasComparacion = null;
    let pokemonComparacionActual = null;
    let comparacionActiva = false;
    const cachePokemon = new Map();

    // Estado actual del Pokémon y de los equipos.
    let pokemonActual = null;
    const totalEquipos = 4;
    const claveUsuarios = "pokeweb_usuarios";
    const claveEquipos = "pokeweb_equipos";
    const claveEquipoAnterior = "pokeweb_equipo";
    const claveUsuarioActivo = "pokeweb_usuarioActivo";
    let equiposGuardados = Array.from({ length: totalEquipos }, () => []);
    let equiposPokemon = equiposGuardados.map(equipo => equipo.slice());
    let equipoActivo = 0;
    let equipoPokemon = equiposPokemon[equipoActivo];
    let sesionActiva = haySesionActiva();

    // Referencias a los botones y modales de la interfaz.
    const botonesSlots = Array.from(document.querySelectorAll(".pokemon-miembro-equipo"));
    const botonSeleccionarPokemon = document.querySelector("#seleccionarPokemon");
    const botonBorrarPokemon = document.querySelector("#borrarPokemon");
    const botonGuardarEquipo = document.querySelector("#guardarEquipo");
    const botonBorrarEquipoGuardado = document.querySelector("#borrarEquipoGuardado");
    const modalGuardarEquipo = document.querySelector("#modalGuardarEquipo");
    const tituloModalGuardarEquipo = document.querySelector("#tituloModalGuardarEquipo");
    const mensajeModalGuardarEquipo = document.querySelector("#mensajeModalGuardarEquipo");
    const botonCancelarModalGuardarEquipo = document.querySelector("#cancelarModalGuardarEquipo");
    const botonConfirmarModalGuardarEquipo = document.querySelector("#confirmarModalGuardarEquipo");
    const botonCerrarModalGuardarEquipo = document.querySelector("#cerrarModalGuardarEquipo");
    const botonIniciarSesionDesdeGuardarEquipo = document.querySelector("#iniciarSesionDesdeGuardarEquipo");
    const modalBorrarEquipo = document.querySelector("#modalBorrarEquipo");
    const tituloModalBorrarEquipo = document.querySelector("#tituloModalBorrarEquipo");
    const mensajeModalBorrarEquipo = document.querySelector("#mensajeModalBorrarEquipo");
    const botonCancelarBorrarEquipo = document.querySelector("#cancelarBorrarEquipo");
    const botonConfirmarBorrarEquipo = document.querySelector("#confirmarBorrarEquipo");
    const botonCerrarModalBorrarEquipo = document.querySelector("#cerrarModalBorrarEquipo");

    // Actualiza qué acciones están disponibles según el Pokémon y el equipo actuales.
    function actualizarAccionesEquipo() {
        const pokemonEnEquipo = pokemonActual
            && equipoPokemon.includes(pokemonActual.name);
        botonSeleccionarPokemon.disabled = !pokemonActual
            || pokemonEnEquipo
            || equipoPokemon.length >= 6;
        botonBorrarPokemon.disabled = !pokemonEnEquipo;
        botonBorrarEquipoGuardado.disabled = !sesionActiva
            || (equipoPokemon.length === 0 && equiposGuardados[equipoActivo].length === 0);
    }

    // Obtiene el sprite frontal disponible para un Pokémon.
    function spriteEquipo(pokemon) {
        return pokemon.sprites?.front_default || "assets/img/placeholder.png";
    }

    // Dibuja los seis espacios del equipo activo con sus Pokémon o con Poké Balls.
    function mostrarEquipo() {
        botonesSlots.forEach((slot, indice) => {
            const nombre = equipoPokemon[indice];
            if (!nombre) {
                slot.className = "pokemon-miembro-equipo d-flex justify-content-center";
                slot.removeAttribute("role");
                slot.removeAttribute("aria-label");
                slot.tabIndex = -1;
                slot.replaceChildren();
                const pokebola = document.createElement("img");
                pokebola.src = "assets/img/Poké_Ball_icon.svg.webp";
                pokebola.alt = "Slot vacío";
                slot.appendChild(pokebola);
                return;
            }

            slot.className = "pokemon-miembro-equipo ocupado d-flex align-items-center justify-content-center";
            slot.setAttribute("role", "button");
            slot.setAttribute("aria-label", `Mostrar información de ${nombre}`);
            slot.tabIndex = 0;
            obtenerPokemon(nombre).then(pokemon => {
                if (equipoPokemon[indice] !== nombre) return;
                const sprite = document.createElement("img");
                sprite.src = spriteEquipo(pokemon);
                sprite.alt = pokemon.name;
                sprite.addEventListener("error", () => {
                    sprite.src = "assets/img/placeholder.png";
                }, { once: true });
                slot.replaceChildren(sprite);
            }).catch(() => {
                if (equipoPokemon[indice] !== nombre) return;
                const placeholder = document.createElement("img");
                placeholder.src = "assets/img/placeholder.png";
                placeholder.alt = nombre;
                slot.replaceChildren(placeholder);
            });
        });
    }

    // Limpia y limita un equipo a nombres válidos y a seis miembros como máximo.
    function normalizarEquipo(equipo) {
        return Array.isArray(equipo)
            ? equipo.filter(nombre => typeof nombre === "string" && nombre.length > 0).slice(0, 6)
            : [];
    }

    // Convierte datos guardados en una lista normalizada de cuatro equipos.
    function copiarListaEquipos(equipos) {
        const lista = Array.isArray(equipos) && equipos.some(Array.isArray)
            ? equipos
            : [equipos];
        return Array.from(
            { length: totalEquipos },
            (_, indice) => normalizarEquipo(lista[indice])
        );
    }

    // Recupera la sesión activa y los datos del usuario que iniciará sesión.
    function obtenerDatosUsuarioActivo() {
        const sesion = JSON.parse(localStorage.getItem(claveUsuarioActivo));
        const usuarios = JSON.parse(localStorage.getItem(claveUsuarios) || "[]");
        if (!sesion || !sesion.id || !Array.isArray(usuarios)) {
            throw new Error("No se encontró un usuario válido para acceder a sus equipos.");
        }

        const indiceUsuario = usuarios.findIndex(usuario => usuario.id === sesion.id);
        if (indiceUsuario === -1) {
            throw new Error("El usuario activo ya no existe en la lista de usuarios.");
        }
        return { sesion, usuarios, indiceUsuario };
    }

    // Guarda los cuatro equipos dentro del usuario activo.
    function guardarEquiposUsuario(equipos) {
        const { sesion, usuarios, indiceUsuario } = obtenerDatosUsuarioActivo();
        const equiposUsuario = copiarListaEquipos(equipos);
        const usuarioActualizado = {
            ...usuarios[indiceUsuario],
            equiposPokemon: equiposUsuario
        };
        usuarios[indiceUsuario] = usuarioActualizado;
        localStorage.setItem(claveUsuarios, JSON.stringify(usuarios));
        localStorage.setItem(claveUsuarioActivo, JSON.stringify(usuarioActualizado));
        return equiposUsuario;
    }

    // Comprueba si existe una sesión activa válida en el navegador.
    function haySesionActiva() {
        try {
            const usuario = JSON.parse(localStorage.getItem(claveUsuarioActivo));
            return Boolean(usuario && usuario.id && usuario.nombre);
        } catch (error) {
            console.error("No se pudo leer la sesión del usuario.", error);
            return false;
        }
    }

    // Genera la lista de equipos disponibles y señala cambios sin guardar.
    function mostrarEquiposGuardados() {
        listaEquiposGuardados.replaceChildren();
        equiposPokemon.forEach((equipo, indice) => {
            const boton = crearElemento("button", "equipo-guardado");
            boton.type = "button";
            boton.setAttribute("aria-pressed", String(indice === equipoActivo));
            const tieneCambios = JSON.stringify(equipo) !== JSON.stringify(equiposGuardados[indice]);
            const nombrePrimerPokemon = equipo[0];
            const etiquetaEquipo = nombrePrimerPokemon
                ? `, primer Pokémon ${nombrePrimerPokemon}`
                : ", vacío";
            boton.setAttribute(
                "aria-label",
                `Equipo ${indice + 1}${etiquetaEquipo}${tieneCambios ? ", cambios sin guardar" : ""}`
            );
            boton.appendChild(crearElemento("strong", "", `Equipo ${indice + 1}`));
            if (nombrePrimerPokemon) {
                const imagen = document.createElement("img");
                imagen.className = "equipo-guardado-imagen";
                imagen.alt = nombrePrimerPokemon;
                imagen.src = "assets/img/placeholder.png";
                boton.appendChild(imagen);
                obtenerPokemon(nombrePrimerPokemon).then(pokemon => {
                    if (imagen.isConnected) imagen.src = spriteEquipo(pokemon);
                }).catch(error => {
                    if (!imagen.isConnected) return;
                    console.error(`No se pudo cargar el sprite de ${nombrePrimerPokemon}.`, error);
                });
            } else {
                boton.appendChild(crearElemento("span", "equipo-guardado-vacio", "Vacío"));
            }
            if (tieneCambios) {
                boton.appendChild(crearElemento("small", "equipo-guardado-estado", "Cambios sin guardar"));
            }
            boton.addEventListener("click", () => {
                equipoActivo = indice;
                equipoPokemon = equiposPokemon[equipoActivo];
                mostrarEquipo();
                actualizarAccionesEquipo();
                mostrarEquiposGuardados();
            });
            listaEquiposGuardados.appendChild(boton);
        });
    }

    // Carga los equipos de la cuenta activa o migra equipos antiguos.
    function cargarEquiposGuardados() {
        try {
            const { usuarios, indiceUsuario } = obtenerDatosUsuarioActivo();
            const usuario = usuarios[indiceUsuario];
            const datosGlobales = localStorage.getItem(claveEquipos);
            const datosAnteriores = localStorage.getItem(claveEquipoAnterior);
            if (datosGlobales !== null || datosAnteriores !== null) {
                // La lista global anterior se asigna a la cuenta activa y se elimina tras migrarla.
                let equiposMigrados;
                if (datosGlobales !== null) {
                    equiposMigrados = copiarListaEquipos(JSON.parse(datosGlobales));
                } else {
                    equiposMigrados = copiarListaEquipos(JSON.parse(datosAnteriores));
                }
                equiposGuardados = guardarEquiposUsuario(equiposMigrados);
                localStorage.removeItem(claveEquipos);
                localStorage.removeItem(claveEquipoAnterior);
            } else {
                equiposGuardados = copiarListaEquipos(usuario.equiposPokemon);
            }
        } catch (error) {
            console.error("No se pudieron cargar los equipos guardados.", error);
            equiposGuardados = Array.from({ length: totalEquipos }, () => []);
        }
        equiposPokemon = equiposGuardados.map(equipo => equipo.slice());
        equipoActivo = equiposPokemon.findIndex(equipo => equipo.length > 0);
        if (equipoActivo === -1) equipoActivo = 0;
        equipoPokemon = equiposPokemon[equipoActivo];
        mostrarEquipo();
        mostrarEquiposGuardados();
    }

    // Vacía todos los equipos al cerrar la sesión.
    function limpiarEquipos() {
        equiposGuardados = Array.from({ length: totalEquipos }, () => []);
        equiposPokemon = equiposGuardados.map(equipo => equipo.slice());
        equipoActivo = 0;
        equipoPokemon = equiposPokemon[equipoActivo];
        mostrarEquipo();
        mostrarEquiposGuardados();
        actualizarAccionesEquipo();
    }

    // Permite cargar el Pokémon seleccionado al hacer clic o presionar una tecla en su slot.
    botonesSlots.forEach((slot, indice) => {
        const seleccionarPokemonDelSlot = () => {
            const nombre = equipoPokemon[indice];
            if (nombre) cargarPokemon(nombre);
        };

        slot.addEventListener("click", seleccionarPokemonDelSlot);
        slot.addEventListener("keydown", evento => {
            if (evento.key !== "Enter" && evento.key !== " ") return;
            evento.preventDefault();
            seleccionarPokemonDelSlot();
        });
    });

    // Añade el Pokémon mostrado al equipo activo.
    botonSeleccionarPokemon.addEventListener("click", () => {
        if (!pokemonActual || equipoPokemon.includes(pokemonActual.name)) return;
        if (equipoPokemon.length >= 6) {
            alert("El equipo ya tiene los 6 Pokémon.");
            return;
        }

        equipoPokemon.push(pokemonActual.name);
        mostrarEquipo();
        actualizarAccionesEquipo();
        mostrarEquiposGuardados();
    });

    // Elimina del equipo activo el Pokémon mostrado.
    botonBorrarPokemon.addEventListener("click", () => {
        if (!pokemonActual) return;
        const indice = equipoPokemon.indexOf(pokemonActual.name);
        if (indice === -1) return;

        equipoPokemon.splice(indice, 1);
        mostrarEquipo();
        actualizarAccionesEquipo();
        mostrarEquiposGuardados();
    });

    // Solicita iniciar sesión o confirma el guardado del equipo activo.
    botonGuardarEquipo.addEventListener("click", () => {
        if (!sesionActiva) {
            tituloModalGuardarEquipo.textContent = "Inicia sesión";
            mensajeModalGuardarEquipo.textContent = "Primero inicia sesión para guardar tu equipo.";
            botonCancelarModalGuardarEquipo.classList.add("d-none");
            botonConfirmarModalGuardarEquipo.classList.add("d-none");
            botonCerrarModalGuardarEquipo.classList.remove("d-none");
            botonIniciarSesionDesdeGuardarEquipo.classList.remove("d-none");
            bootstrap.Modal.getOrCreateInstance(modalGuardarEquipo).show();
            return;
        }

        const equipoVacio = equipoPokemon.length === 0;
        const numeroEquipo = equipoActivo + 1;
        const equipoYaGuardado = equiposGuardados[equipoActivo].length > 0;
        tituloModalGuardarEquipo.textContent = equipoVacio
            ? "Equipo vacío"
            : "Confirmar guardado";
        mensajeModalGuardarEquipo.textContent = equipoVacio
            ? "Selecciona un Pokémon primero."
            : equipoYaGuardado
                ? `¿Guardar los cambios y reemplazar el Equipo ${numeroEquipo}?`
                : `¿Guardar este equipo en el espacio Equipo ${numeroEquipo}?`;
        botonCancelarModalGuardarEquipo.classList.toggle("d-none", equipoVacio);
        botonConfirmarModalGuardarEquipo.classList.toggle("d-none", equipoVacio);
        botonCerrarModalGuardarEquipo.classList.toggle("d-none", !equipoVacio);
        botonIniciarSesionDesdeGuardarEquipo.classList.add("d-none");
        bootstrap.Modal.getOrCreateInstance(modalGuardarEquipo).show();
    });

    // Abre el modal para confirmar la eliminación o el descarte del equipo.
    botonBorrarEquipoGuardado.addEventListener("click", () => {
        if (botonBorrarEquipoGuardado.disabled) return;

        const numeroEquipo = equipoActivo + 1;
        const equipoYaGuardado = equiposGuardados[equipoActivo].length > 0;
        tituloModalBorrarEquipo.textContent = "Confirmar eliminación";
        mensajeModalBorrarEquipo.textContent = equipoYaGuardado
            ? `¿Seguro que quieres borrar el Equipo ${numeroEquipo}? Esta acción no se puede deshacer.`
            : `¿Quieres descartar el borrador del Equipo ${numeroEquipo}?`;
        botonCancelarBorrarEquipo.classList.remove("d-none");
        botonConfirmarBorrarEquipo.classList.remove("d-none");
        botonCerrarModalBorrarEquipo.classList.add("d-none");
        bootstrap.Modal.getOrCreateInstance(modalBorrarEquipo).show();
    });

    // Elimina el equipo activo y actualiza los datos del usuario.
    botonConfirmarBorrarEquipo.addEventListener("click", () => {
        if (!sesionActiva) return;

        const indiceEquipo = equipoActivo;
        const nuevosEquiposGuardados = equiposGuardados.map(equipo => equipo.slice());
        nuevosEquiposGuardados[indiceEquipo] = [];
        try {
            equiposGuardados = guardarEquiposUsuario(nuevosEquiposGuardados);
            equiposPokemon[indiceEquipo] = [];
            equipoPokemon = equiposPokemon[indiceEquipo];
            mostrarEquipo();
            mostrarEquiposGuardados();
            actualizarAccionesEquipo();
            tituloModalBorrarEquipo.textContent = "Equipo borrado";
            mensajeModalBorrarEquipo.textContent = `El Equipo ${indiceEquipo + 1} se eliminó correctamente.`;
        } catch (error) {
            console.error("No se pudo borrar el equipo.", error);
            tituloModalBorrarEquipo.textContent = "No se pudo borrar";
            mensajeModalBorrarEquipo.textContent = "No fue posible borrar el equipo en este navegador.";
        }
        botonCancelarBorrarEquipo.classList.add("d-none");
        botonConfirmarBorrarEquipo.classList.add("d-none");
        botonCerrarModalBorrarEquipo.classList.remove("d-none");
    });

    // Cierra el modal de guardado y abre el formulario de inicio de sesión.
    botonIniciarSesionDesdeGuardarEquipo.addEventListener("click", () => {
        const modalInicioSesion = document.querySelector("#formulario-login");
        if (!modalInicioSesion) {
            console.error("No se encontró el modal de inicio de sesión.");
            return;
        }

        modalGuardarEquipo.addEventListener("hidden.bs.modal", () => {
            bootstrap.Modal.getOrCreateInstance(modalInicioSesion).show();
        }, { once: true });
        bootstrap.Modal.getOrCreateInstance(modalGuardarEquipo).hide();
    });

    // Guarda una copia del equipo activo en la cuenta del usuario.
    botonConfirmarModalGuardarEquipo.addEventListener("click", () => {
        if (equipoPokemon.length === 0) {
            return;
        }

        const nuevosEquiposGuardados = equiposGuardados.map(equipo => equipo.slice());
        nuevosEquiposGuardados[equipoActivo] = equipoPokemon.slice();
        try {
            equiposGuardados = guardarEquiposUsuario(nuevosEquiposGuardados);
            mostrarEquiposGuardados();
            tituloModalGuardarEquipo.textContent = "Equipo guardado";
            mensajeModalGuardarEquipo.textContent = `El Equipo ${equipoActivo + 1} se guardó correctamente.`;
        } catch (error) {
            console.error("No se pudo guardar el equipo.", error);
            tituloModalGuardarEquipo.textContent = "No se pudo guardar";
            mensajeModalGuardarEquipo.textContent = "No fue posible guardar el equipo en este navegador.";
        }
        botonCancelarModalGuardarEquipo.classList.add("d-none");
        botonConfirmarModalGuardarEquipo.classList.add("d-none");
        botonCerrarModalGuardarEquipo.classList.remove("d-none");
    });

    // Consulta o carga los equipos guardados al iniciar la página.
    if (sesionActiva) {
        cargarEquiposGuardados();
    } else {
        mostrarEquipo();
        mostrarEquiposGuardados();
    }
    actualizarAccionesEquipo();

    // Actualiza los equipos cuando cambia el estado de inicio de sesión.
    window.addEventListener("pokeweb:session-changed", evento => {
        const sesionNuevaActiva = Boolean(evento.detail && evento.detail.active);
        if (sesionNuevaActiva === sesionActiva) return;

        const equipoInvitado = sesionNuevaActiva ? equipoPokemon.slice() : [];
        sesionActiva = sesionNuevaActiva;
        if (!sesionActiva) {
            limpiarEquipos();
            return;
        }

        cargarEquiposGuardados();
        actualizarAccionesEquipo();
        if (equipoInvitado.length > 0) {
            let indiceDestino = equiposPokemon.findIndex(
                (equipo, indice) => equipo.length === 0 && equiposGuardados[indice].length === 0
            );
            if (indiceDestino === -1) indiceDestino = equipoActivo;
            equiposPokemon[indiceDestino] = equipoInvitado;
            equipoActivo = indiceDestino;
            equipoPokemon = equiposPokemon[equipoActivo];
            mostrarEquipo();
            mostrarEquiposGuardados();
            actualizarAccionesEquipo();
        }
    });

    // Crea elementos HTML con una clase y texto opcionales.
    function crearElemento(tag, className, texto) {
        const elemento = document.createElement(tag);
        if (className) elemento.className = className;
        if (texto !== undefined) elemento.textContent = texto;
        return elemento;
    }

    // Realiza solicitudes a una URL y valida la respuesta de PokéAPI.
    async function consultarApi(url) {
        const respuesta = await fetch(url);
        if (!respuesta.ok) {
            throw new Error("No se pudo obtener la información desde PokéAPI.");
        }
        return respuesta.json();
    }

    // Obtiene un Pokémon y reutiliza su resultado desde caché.
    function obtenerPokemon(nombre) {
        const clave = String(nombre).toLowerCase();
        if (!cachePokemon.has(clave)) {
            cachePokemon.set(
                clave,
                consultarApi(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(clave)}`)
            );
        }
        return cachePokemon.get(clave);
    }

    // Obtiene la descripción de una especie en español o en otro idioma.
    function obtenerTextoEspecie(especie, campo, idiomaAlternativo) {
        const traducciones = especie[campo] || [];
        const entrada = traducciones.find(item => item.language.name === "es")
            || traducciones.find(item => item.language.name === idiomaAlternativo);
        return entrada ? (entrada.flavor_text || "").replace(/[\f\n]/g, " ") : "";
    }

    // Convierte la tasa de género de PokéAPI en texto legible.
    function obtenerGenero(rate) {
        if (rate === -1) return "Sin género";
        const porcentajeHembra = rate * 12.5;
        const porcentajeMacho = 100 - porcentajeHembra;
        if (porcentajeMacho === 0) return "Hembra";
        if (porcentajeHembra === 0) return "Macho";
        return `Macho ${porcentajeMacho}% / Hembra ${porcentajeHembra}%`;
    }

    // Crea una etiqueta visual con el nombre traducido de un tipo.
    function crearEtiquetaTipo(nombre) {
        return crearElemento(
            "span",
            `etiqueta-tipo text-center text-capitalize tipo-${nombre}`,
            nombresTipos[nombre] || nombre
        );
    }

    // Calcula las debilidades de un Pokémon usando sus tipos.
    async function obtenerDebilidades(tipos) {
        const respuestas = await Promise.all(
            tipos.map(({ type }) => consultarApi(type.url))
        );
        const multiplicadores = new Map();

        // Suma los multiplicadores de daño para cada tipo.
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

    // Convierte la cadena evolutiva en todas sus rutas posibles.
    function obtenerRutasEvolutivas(raiz) {
        // Recorre recursivamente una rama y construye su ruta.
        function recorrer(nodo, ruta) {
            const rutaActual = ruta.concat(nodo.species.name);
            if (nodo.evolves_to.length === 0) return [rutaActual];
            return nodo.evolves_to.flatMap(siguiente => recorrer(siguiente, rutaActual));
        }
        return recorrer(raiz, []);
    }

    // Obtiene el artwork oficial normal o shiny de un Pokémon.
    function imagenOficial(pokemon, shiny) {
        const artwork = pokemon.sprites.other?.["official-artwork"];
        return (shiny ? artwork?.front_shiny : artwork?.front_default)
            || (shiny ? pokemon.sprites.front_shiny : pokemon.sprites.front_default)
            || "assets/img/placeholder.png";
    }

    // Construye el bloque visual con la cadena de evoluciones.
    async function crearEvoluciones(cadena, numeroSolicitud) {
        const seccion = crearElemento("section", "evoluciones-pokemon");
        seccion.appendChild(crearElemento("h4", "titulo-evoluciones m-0", "Evoluciones"));

        const rutas = obtenerRutasEvolutivas(cadena);
        const pokemonPorNombre = new Map();

        const nombres = [...new Set(rutas.flat())];

        await Promise.all(nombres.map(async nombre => {
            pokemonPorNombre.set(nombre, await obtenerPokemon(nombre));
        }));

        if (numeroSolicitud !== solicitudActual) return seccion;

        // Crea una tarjeta navegable para una evolución.
        function crearTarjeta(nombre) {
            const pokemon = pokemonPorNombre.get(nombre);
            const tarjeta = crearElemento(
                "button",
                "tarjeta-evolucion d-flex flex-column align-items-center gap-1 text-center"
            );
            tarjeta.type = "button";
            tarjeta.setAttribute("aria-label", `Mostrar información de ${nombre}`);

            const imagen = document.createElement("img");
            imagen.className = "imagen-evolucion object-fit-contain";
            imagen.src = imagenOficial(pokemon, false);
            imagen.alt = nombre;
            tarjeta.append(
                imagen,
                crearElemento("strong", "text-capitalize", nombre),
                crearElemento("small", "", `N.º ${String(pokemon.id).padStart(4, "0")}`)
            );
            tarjeta.addEventListener("click", () => cargarPokemon(nombre));
            return tarjeta;
        }

        // Crea recursivamente los nodos y ramas de la evolución.
        function crearNodo(nodo) {
            const cantidadHijos = nodo.evolves_to.length;
            const claseNodo = cantidadHijos === 1
                ? "nodo-evolutivo tiene-siguiente"
                : cantidadHijos > 1
                    ? "nodo-evolutivo tiene-ramas"
                    : "nodo-evolutivo";
            const elemento = crearElemento("div", claseNodo);
            elemento.appendChild(crearTarjeta(nodo.species.name));

            if (cantidadHijos === 1) {
                elemento.append(
                    crearElemento("span", "flecha-evolucion", "›"),
                    crearNodo(nodo.evolves_to[0])
                );
            } else if (cantidadHijos > 1) {
                const ramas = crearElemento("div", "ramas-evolutivas");
                nodo.evolves_to.forEach(siguiente => {
                    const rama = crearElemento("div", "rama-evolutiva");
                    rama.append(
                        crearElemento("span", "flecha-evolucion", "↓"),
                        crearNodo(siguiente)
                    );
                    ramas.appendChild(rama);
                });
                elemento.appendChild(ramas);
            }

            return elemento;
        }

        seccion.appendChild(crearNodo(cadena));
        return seccion;
    }

    // Busca un Pokémon y crea su ficha completa en la página.
    async function cargarPokemon(consulta) {
        const termino = String(consulta).trim().toLowerCase();
        if (!termino) {
            entrada.setCustomValidity("Escribe el nombre o número de un Pokémon.");
            entrada.reportValidity();
            entrada.setCustomValidity("");
            return;
        }

        const numeroSolicitud = ++solicitudActual;
        pokemonActual = null;
        actualizarAccionesEquipo();

        mostrador.replaceChildren(crearElemento(
            "p",
            "estado-detalle-pokemon d-flex align-items-center justify-content-center text-center m-0",
            "Cargando Pokémon..."
        ));

        try {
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

            pokemonActual = pokemon;
            actualizarAccionesEquipo();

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

            // Muestra los puntos de base encima del árbol de evoluciones.
            const inferior = crearElemento("div", "d-grid gap-3");
            const estadisticas = crearEstadisticas(pokemon);
            estadisticas.classList.add("w-100");
            evoluciones.classList.add("w-100");
            inferior.append(estadisticas, evoluciones);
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
            if (graficoEstadisticasComparacion) {
                graficoEstadisticasComparacion.destroy();
                graficoEstadisticasComparacion = null;
            }
        }
    }

    // Envía búsquedas cuando se pulsa el botón o Enter en el formulario.
    formulario.addEventListener("submit", evento => {
        evento.preventDefault();
        cargarPokemon(entrada.value);
    });

    cargarPokemon(localStorage.getItem("pokemonSeleccionado") || "bulbasaur");

    // Crea el gráfico de los puntos de base del Pokémon y su comparación con otros.
    function crearEstadisticas(pokemon) {
        if (graficoEstadisticasComparacion) {
            graficoEstadisticasComparacion.destroy();
            graficoEstadisticasComparacion = null;
        }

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
            "Atq. Especial",
            "Def. Especial",
            "Velocidad"
        ];
        const maximoEscala = 255;

        const subdivisionesBarra = {
            id: "segmentosPuntosBase",
            // Dibuja líneas horizontales para dividir visualmente las barras.
            afterDatasetsDraw(chart) {
                const {ctx, chartArea} = chart;
                if (!chartArea) return;

                const {left, right, top, bottom} = chartArea;
                const nSegmentos = 15;
                const alturaSegmento = (bottom - top) / nSegmentos;

                ctx.save();
                ctx.strokeStyle = "#a4a4a4";
                ctx.lineWidth = 3;

                for (let i = 1; i < nSegmentos; i++) {
                    const y = top + i * alturaSegmento;
                    ctx.beginPath();
                    ctx.moveTo(left, y);
                    ctx.lineTo(right, y);
                    ctx.stroke();
                }
                ctx.restore();
            }
        };

        function construirGraficoBarras(canvas, pokemonObj, colorBase) {
            const mapaStats = new Map(pokemonObj.stats.map(item => [item.stat.name, item.base_stat]));
            const valores = ordenStats.map(clave => mapaStats.get(clave) ?? 0);
            const restante = valores.map(valor => Math.max(0, maximoEscala - valor));

            return new Chart(canvas, {
                type: "bar",
                data: {
                    labels: etiquetasCortas,
                    datasets: [
                        {
                            label: "Base",
                            data: valores,
                            backgroundColor: colorBase,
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
                    animation: 350,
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
                                maxRotation: 0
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
                plugins: [subdivisionesBarra]
            });
        }
        function crearAvatar(pokemonObjeto) {
            const avatar = document.createElement("img");
            avatar.className = "avatar-pokemon-stat";
            avatar.src = imagenOficial(pokemonObjeto, false);
            avatar.alt = pokemonObjeto.name;
            avatar.addEventListener("error", () => {
                avatar.src = "assets/img/placeholder.png";
            }, { once: true });
            return avatar;
        }
        const seccionStats = crearElemento("div", "row gx-3 gy-2 mx-0 align-items-stretch");

        const colIzquierda = crearElemento("section", comparacionActiva ? "col-12 col-md-6" : "col-12");
        const tarjetaIzquierda = crearElemento("div", "estadisticas-pokemon cuadro-estadisticas-comparacion h-100 p-3 d-flex flex-column justify-content-between");

        const labelColIzquierda = crearElemento("div", "d-flex flex-column gap-2");
        labelColIzquierda.appendChild(crearElemento("h4", "m-0", "Puntos de base"));

        const informacionPokemonIzquierda = crearElemento("div", "d-flex align-items-center justify-content-end gap-2 mt-3");
        const nombreIzquierda = crearElemento("span", "fw-semibold text-capitalize", pokemon.name);
        const avatarIzquierda = crearAvatar(pokemon);
        informacionPokemonIzquierda.append(nombreIzquierda, avatarIzquierda);
        labelColIzquierda.appendChild(informacionPokemonIzquierda);

        const contenedorCanvas = crearElemento("div", "contenedor-grafico-estadisticas mt-2");
        const canvas = document.createElement("canvas");
        canvas.id = "graficoPuntosBase";
        canvas.setAttribute("aria-label", `Puntos de base de ${pokemon.name}`);
        contenedorCanvas.appendChild(canvas);

        tarjetaIzquierda.append(labelColIzquierda, contenedorCanvas);
        colIzquierda.appendChild(tarjetaIzquierda);

        if (graficoEstadisticasActual) {
            graficoEstadisticasActual.destroy();
        }
        graficoEstadisticasActual = construirGraficoBarras(canvas, pokemon, "#30a7d7");

        const colDerecha = crearElemento("aside", comparacionActiva ? "col-12 col-md-6" : "col-12 col-md-6 d-none");
        colDerecha.hidden = !comparacionActiva;

        const tarjetaDerecha = crearElemento("div", "cuadro-estadisticas-comparacion h-100 p-3 d-flex flex-column justify-content-between");

        const contenedorSuperiorDerecha = crearElemento("div", "d-flex flex-column gap-2");

        const formComparacion = crearElemento("form", "d-flex align-items-center gap-1");
        const inputComparacion = document.createElement("input");
        inputComparacion.type = "search";
        inputComparacion.className = "form-control form-control-sm";
        inputComparacion.placeholder = "Nombre o N.º";
        inputComparacion.setAttribute("aria-label", "Buscar Pokémon para comparar");

        const botonBuscarComparacion = crearElemento("button", "btn btn-sm btn-secondary", "←");
        botonBuscarComparacion.type = "submit";
        formComparacion.append(inputComparacion, botonBuscarComparacion);

        const mensajeComparacion = crearElemento("small", "text-danger d-none");

        const informacionPokemonDerecha = crearElemento("div", "d-flex align-items-center gap-2");
        const contenedorAvatarDerecha = crearElemento("span", "d-inline-flex");
        const nombreDerecha = crearElemento("span", "fw-semibold text-capitalize", "Elige un Pokémon para comparar.");
        informacionPokemonDerecha.append(contenedorAvatarDerecha, nombreDerecha);

        contenedorSuperiorDerecha.append(formComparacion, mensajeComparacion, informacionPokemonDerecha);

        const contenedorCanvasComparacion = crearElemento("div", "contenedor-grafico-estadisticas mt-2");
        const canvasComparacion = document.createElement("canvas");
        canvasComparacion.setAttribute("aria-label", "Puntos de base del Pokémon comparado");
        contenedorCanvasComparacion.appendChild(canvasComparacion);

        tarjetaDerecha.append(contenedorSuperiorDerecha, contenedorCanvasComparacion);
        colDerecha.appendChild(tarjetaDerecha);

        function mostrarPokemonComparado(pokemonRival) {
            pokemonComparacionActual = pokemonRival;
            nombreDerecha.textContent = pokemonRival.name;
            contenedorAvatarDerecha.replaceChildren(crearAvatar(pokemonRival));
            mensajeComparacion.classList.add("d-none");
            mensajeComparacion.textContent = "";

            if (graficoEstadisticasComparacion) {
                graficoEstadisticasComparacion.destroy();
            }
            graficoEstadisticasComparacion = construirGraficoBarras(canvasComparacion, pokemonRival, "#f97316");
        }
        if (comparacionActiva && pokemonComparacionActual) {
            mostrarPokemonComparado(pokemonComparacionActual);
        }

        formComparacion.addEventListener("submit", async evento => {
            evento.preventDefault();
            const busquedaPokemon = inputComparacion.value.trim().toLowerCase();
            if (!busquedaPokemon) return;

            mensajeComparacion.classList.remove("d-none");
            mensajeComparacion.classList.replace("text-danger", "text-muted");
            mensajeComparacion.textContent = "Buscando...";

            try {
                const pokemonRival = await obtenerPokemon(busquedaPokemon);
                mostrarPokemonComparado(pokemonRival);
            } catch {
                mensajeComparacion.classList.replace("text-muted", "text-danger");
                mensajeComparacion.textContent = "No se encontró el Pokémon.";
            }
        });

        const filaBotonDeMenuComparacion = crearElemento("div", "col-12 d-flex justify-content-center mt-2");
        const botonComparar = crearElemento("button", "btn btn-sm btn-outline-secondary", comparacionActiva ? "→" : "←");
        botonComparar.type = "button";
        filaBotonDeMenuComparacion.appendChild(botonComparar);

        seccionStats.append(colIzquierda, colDerecha, filaBotonDeMenuComparacion);

        botonComparar.addEventListener("click", () => {
            comparacionActiva = !comparacionActiva;
            colIzquierda.className = comparacionActiva ? "col-12 col-md-6" : "col-12";

            colDerecha.hidden = !comparacionActiva;
            colDerecha.className = comparacionActiva ? "col-12 col-md-6" : "col-12 col-md-6 d-none";
            botonComparar.textContent = comparacionActiva ? "→" : "←";

            if (!comparacionActiva && graficoEstadisticasComparacion) {
                graficoEstadisticasComparacion.destroy();
                graficoEstadisticasComparacion = null;
            } else if (comparacionActiva && pokemonComparacionActual) {
                mostrarPokemonComparado(pokemonComparacionActual);
            }
            if (graficoEstadisticasActual) {
                graficoEstadisticasActual.resize();
            }
        });
        return seccionStats;
    }
})();