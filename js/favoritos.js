(() => { 
    const usuarioActivo = JSON.parse(localStorage.getItem(CLAVE_USUARIO_ACTIVO));

    const titularSeccionFavoritos = document.querySelector(".titular-favoritos");
    titularSeccionFavoritos.innerHTML = `POKÉMONS FAVORITOS DE ${usuarioActivo.nombre}`;

    const contenedorFavoritos = document.querySelector("#pokemonResults");

    async function renderizarFavoritos() {
        const favoritos = usuarioActivo.pokemonFavoritos;
        if (favoritos.length === 0) {
            contenedorFavoritos.replaceChildren();
            return;
        }

        const urls = [];
        favoritos.forEach((id) => {
            urls.push(`https://pokeapi.co/api/v2/pokemon/${id}`);
        });

        const pokemones = await obtenerVariosPokemones(urls);
        mostrarPokemones(pokemones);

        // sobreescribir botón
        contenedorFavoritos.querySelectorAll(".boton-favorito").forEach((btn) => {
        btn.classList.remove("boton-favorito-activo");
        btn.setAttribute("aria-label", "Eliminar de favoritos");
        btn.innerHTML = `<img src="assets/icons/trash.svg" alt="" aria-hidden="true">`;
        });
    }

    contenedorFavoritos.addEventListener("click", (evento) => {
        const btn = evento.target.closest(".boton-favorito");
        if (!btn) return;

        const tarjeta = btn.closest(".tarjeta-pokemon");
        const textoNumero = tarjeta.querySelector(".numero-pokemon").textContent;
        const idPokemon = Number(textoNumero.replace(/\D/g, ""));
        if (!idPokemon) return;

        usuarioActivo.pokemonFavoritos = usuarioActivo.pokemonFavoritos.filter((id) => id !== idPokemon);
        localStorage.setItem(CLAVE_USUARIO_ACTIVO, JSON.stringify(usuarioActivo));
        alert("Pokémon eliminado de favoritos con éxito.");
        tarjeta?.remove();
    });

    renderizarFavoritos();
 })();