(() => { 
    const usuarioActivo = JSON.parse(localStorage.getItem(CLAVE_USUARIO_ACTIVO));
    pokemonesFavoritos = usuarioActivo.pokemonesFavoritos;

    const titularSeccionFavoritos = document.querySelector(".titular-favoritos");
    titularSeccionFavoritos.innerHTML = `POKÉMONS FAVORITOS DE ${usuarioActivo.nombre}`;

 })();