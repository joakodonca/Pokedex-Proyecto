"use strict";
/* gestion de usuarios */
const CLAVE_USUARIOS = "pokeweb_usuarios";
const CLAVE_USUARIO_ACTIVO = "pokeweb_usuarioActivo";
const TOTAL_EQUIPOS_USUARIO = 4;

function crearIdUsuario() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
        return window.crypto.randomUUID();
    }
    return `usuario-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function normalizarEquipoUsuario(equipo) {
    return Array.isArray(equipo)
        ? equipo.filter(nombre => typeof nombre === "string" && nombre.length > 0).slice(0, 6)
        : [];
}

function normalizarEquiposUsuario(equipos) {
    if (Array.isArray(equipos) && equipos.some(Array.isArray)) {
        return Array.from(
            { length: TOTAL_EQUIPOS_USUARIO },
            (_, indice) => normalizarEquipoUsuario(equipos[indice])
        );
    }
    return [
        normalizarEquipoUsuario(equipos),
        ...Array.from({ length: TOTAL_EQUIPOS_USUARIO - 1 }, () => [])
    ];
}

function normalizarUsuario(usuario) {
    if (!usuario || typeof usuario !== "object") {
        throw new TypeError("El formato de un usuario guardado no es válido.");
    }

    const { equipoPokemon, ...datosUsuario } = usuario;
    return {
        ...datosUsuario,
        id: typeof usuario.id === "string" && usuario.id ? usuario.id : crearIdUsuario(),
        equiposPokemon: normalizarEquiposUsuario(
            Array.isArray(usuario.equiposPokemon) ? usuario.equiposPokemon : equipoPokemon
        ),
        pokemonFavoritos: Array.isArray(usuario.pokemonFavoritos) ? usuario.pokemonFavoritos : []
    };
}

function leerUsuarios() {
    const datosGuardados = localStorage.getItem(CLAVE_USUARIOS);
    const usuariosGuardados = datosGuardados ? JSON.parse(datosGuardados) : [];
    if (!Array.isArray(usuariosGuardados)) {
        throw new TypeError("El formato de la lista de usuarios guardados no es válido.");
    }

    const usuarios = usuariosGuardados.map(normalizarUsuario);
    if (JSON.stringify(usuarios) !== JSON.stringify(usuariosGuardados)) {
        localStorage.setItem(CLAVE_USUARIOS, JSON.stringify(usuarios));
    }
    return usuarios;
}

function obtenerUsuarioActivo() {
    const datosSesion = localStorage.getItem(CLAVE_USUARIO_ACTIVO);
    if (!datosSesion) return null;

    const sesion = JSON.parse(datosSesion);
    if (!sesion) return null;

    const usuarios = leerUsuarios();
    const usuarioActivo = usuarios.find(usuario =>
        (sesion.id && usuario.id === sesion.id) || usuario.nombre === sesion.nombre
    );
    if (!usuarioActivo) {
        console.error("La sesión activa no corresponde a un usuario registrado.");
        localStorage.removeItem(CLAVE_USUARIO_ACTIVO);
        return null;
    }

    if (JSON.stringify(sesion) !== JSON.stringify(usuarioActivo)) {
        localStorage.setItem(CLAVE_USUARIO_ACTIVO, JSON.stringify(usuarioActivo));
    }
    return usuarioActivo;
}

// guardado automatico del usuario
function guardarUsuarioActivo(usuarioActualizado) {
    if (!usuarioActualizado) return;

    const usuarioNormalizado = normalizarUsuario(usuarioActualizado);
    const usuarios = leerUsuarios();
    const indice = usuarios.findIndex(
        (usuario) =>
            (usuarioNormalizado.id && usuario.id === usuarioNormalizado.id) ||
            usuario.nombre === usuarioNormalizado.nombre
    );

    if (indice !== -1) {
        usuarios[indice] = usuarioNormalizado;
        localStorage.setItem(CLAVE_USUARIOS, JSON.stringify(usuarios));
    }

    localStorage.setItem(CLAVE_USUARIO_ACTIVO, JSON.stringify(usuarioNormalizado));
}

/* modificacion de modal en tiempo real según estado de la sesión */
const MODAL_SESION_CERRADA = `
<div class="modal-header align-items-center gap-2">
    <ul class="nav nav-tabs flex-grow-1" id="tabLoginCrearCuenta" role="tablist">
        <li class="nav-item" role="presentation">
            <button class="nav-link active menu-inicio-sesion" id="home-tab" data-bs-toggle="tab" data-bs-target="#home-tab-pane" type="button" role="tab" aria-controls="home-tab-pane" aria-selected="true">Iniciar Sesión</button>
        </li>
        <li class="nav-item menu-registro" role="presentation">
            <button class="nav-link" id="profile-tab" data-bs-toggle="tab" data-bs-target="#profile-tab-pane" type="button" role="tab" aria-controls="profile-tab-pane" aria-selected="false">Crear Cuenta</button>
        </li>
    </ul>
    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
</div>

<!-- formularios de login e inicio de sesion -->
<div class="modal-body p-3 p-sm-4">
    <div class="tab-content" id="tabContent">

        <!-- tab iniciar sesion -->
        <div class="tab-pane fade show active" id="home-tab-pane" role="tabpanel" aria-labelledby="home-tab" tabindex="0">
            <form id="formLogin" action="#" method="post">
                <h4>Ingresa tus datos</h4>
                <div class="row align-items-sm-center g-2 mt-3 mb-3">
                    <label for="nombre_usuario" class="col-12 col-sm-4 col-md-3 col-form-label mb-0">Nombre de Usuario:</label>
                    <div class="col-12 col-sm-8 col-md-9">
                        <div class="input-group w-100">
                            <span class="input-group-text">@</span>
                            <input type="text" class="form-control shadow-none" id="nombre_usuario" required>
                        </div>
                    </div>
                </div>
                <div class="row align-items-sm-center g-2 mb-3">
                    <label for="contrasena" class="col-12 col-sm-4 col-md-3 col-form-label mb-0">Contraseña:</label>
                    <div class="col-12 col-sm-8 col-md-9">
                        <div class="input-group w-100">
                            <span class="input-group-text">
                                <img src="assets/icons/key.svg" alt="llave de contraseña">
                            </span>
                            <input type="password" class="form-control shadow-none" id="contrasena" required>
                        </div>
                    </div>
                </div>
                <div class="d-flex flex-wrap justify-content-center justify-content-md-end gap-2 w-100 w-md-auto">
                    <button type="button" class="btn btn-outline-light flex-grow-1 flex-sm-grow-0 boton-cancelar" data-bs-dismiss="modal">Cancelar</button>
                    <button type="submit" form="formLogin" id="botonIniciarSesion" class="btn boton-enviar-datos-usuario flex-grow-1 flex-sm-grow-0">Iniciar Sesión</button>
                </div>
            </form>
        </div>

        <!-- tab crear cuenta -->
        <div class="tab-pane fade" id="profile-tab-pane" role="tabpanel" aria-labelledby="profile-tab" tabindex="0">
            <form id="formRegistro" action="#" method="post">
                <h4>Regístrate</h4>
                <div class="row align-items-sm-center g-2 mt-3 mb-3">
                    <label for="registro_nombre_usuario" class="col-12 col-sm-4 col-md-3 col-form-label mb-0">Nombre de Usuario:</label>
                    <div class="col-12 col-sm-8 col-md-9">
                        <div class="input-group w-100">
                            <span class="input-group-text">@</span>
                            <input type="text" class="form-control shadow-none" id="registro_nombre_usuario" required>
                        </div>
                    </div>
                </div>
                <div class="row align-items-sm-center g-2 mb-3">
                    <label for="registro_contrasena" class="col-12 col-sm-4 col-md-3 col-form-label mb-0">Contraseña:</label>
                    <div class="col-12 col-sm-8 col-md-9">
                        <div class="input-group w-100">
                            <span class="input-group-text">
                                <img src="assets/icons/key.svg" alt="llave de contraseña">
                            </span>
                            <input type="password" class="form-control shadow-none" id="registro_contrasena" required>
                        </div>
                    </div>
                </div>
                <div class="d-flex flex-wrap justify-content-center justify-content-md-end gap-2 w-100 w-md-auto">
                    <button type="button" class="btn btn-outline-light flex-grow-1 flex-sm-grow-0 boton-cancelar" data-bs-dismiss="modal">Cancelar</button>
                    <button type="submit" form="formRegistro" id="botonRegistrarse" class="btn boton-enviar-datos-usuario flex-grow-1 flex-sm-grow-0">Registrarse</button>
                </div>
            </form>
        </div>
    </div>
</div>

<div class="modal-footer d-flex flex-column flex-md-row align-items-center justify-content-between gap-2 gap-md-3 px-3 px-sm-4 py-3">
    <div class="d-flex align-items-center gap-2 gap-sm-3 text-center text-md-start">
        <img src="assets/img/Poké_Ball_icon.svg.webp" alt="Pokébola">
        <h5 class="mb-0">Accede para guardar y visitar tus equipos</h5>
    </div>
</div>`;

const MODAL_SESION_ACTIVA = `
    <div class="modal-header align-items-center gap-2">
        <h3>Mi cuenta</h3>
        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
    </div> 
    <div class="modal-body p-3 p-sm-4">
        <h2 class="titular-nombre-usuario text-center mb-4"></h2>

        <div class="row justify-content-center g-3 g-md-4 mb-4">
            <div class="col-12 col-sm-6 col-md-5">
                <div class="columna-menu-usuario d-flex flex-column align-items-center text-center gap-2 h-100">
                    <img src="assets/img/estrella.png" alt="Estrella de favoritos">
                    <a href="favoritos.html" class="btn boton-enviar-datos-usuario w-100">Pokémon Favoritos</a>
                </div>
            </div>
            <div class="col-12 col-sm-6 col-md-5">
                <div class="columna-menu-usuario d-flex flex-column align-items-center text-center gap-2 h-100">
                    <img src="assets/img/icon-pokedex.webp" alt="Pokédex">
                    <a href="gestor-equipos.html" class="btn boton-enviar-datos-usuario w-100">Mis equipos</a>
                </div>
            </div>
        </div>

        <div class="row justify-content-center">
            <div class="col-12 col-sm-10 col-md-8">
                <button type="button" class="btn boton-cerrar-sesion w-100">Cerrar Sesión</button>
            </div>
        </div>
    </div>`;

const contenedorModal = document.querySelector(".modal-content");
function renderizarModal() {
    const usuarioActivo = obtenerUsuarioActivo();

    if (usuarioActivo) {
        contenedorModal.innerHTML = MODAL_SESION_ACTIVA;
        const titular = contenedorModal.querySelector(".titular-nombre-usuario");
        if (titular) {
            titular.textContent = `@${usuarioActivo.nombre}`;
        }
    } 
    else {
        contenedorModal.innerHTML = MODAL_SESION_CERRADA;
    }
}
renderizarModal();

/* gestión de sesion del usuario */
contenedorModal.addEventListener("submit", (evento) => {
    
    /* registrarse */
    if (evento.target.id === "formRegistro") {
        evento.preventDefault();

        const entradaNombre = contenedorModal.querySelector("#registro_nombre_usuario");
        const entradaContrasena = contenedorModal.querySelector("#registro_contrasena");
        const nombreUsuario = entradaNombre.value.trim().toLowerCase();
        const contrasena = entradaContrasena.value;

        /* filtro 1: todos los campos llenos */
        if (!nombreUsuario || !contrasena) {
            alert("Debe llenar todos los campos.");
            console.warn("AVERTENCIA: Ambos campos deben estar llenos.");
            return;
        }

        const baseUsuarios = leerUsuarios();
        const usuarioYaExiste = baseUsuarios.some((usuario) => usuario.nombre === nombreUsuario);

        /* filtro 2: verificar si el usuario a registrar ya existe */
        if (usuarioYaExiste) {
            alert("Este usuario ya existe. Para acceder, inicie sesión.");
            console.warn("ADVERTENCIA: Este usuario ya existe.");
            return;
        }

        const nuevoUsuario = {
            id: crearIdUsuario(),
            nombre: nombreUsuario,
            pass: contrasena,
            equiposPokemon: normalizarEquiposUsuario([]),
            pokemonFavoritos: []
        };

        baseUsuarios.push(nuevoUsuario);
        localStorage.setItem(CLAVE_USUARIOS, JSON.stringify(baseUsuarios));
        alert("Te has registrado con éxito.");
        console.log("Usuario Registrado.");

        entradaNombre.value = "";
        entradaContrasena.value = "";
    }

    /* iniciar sesión */
    if (evento.target.id === "formLogin") {
        evento.preventDefault();

        const entradaNombre = contenedorModal.querySelector("#nombre_usuario");
        const entradaContrasena = contenedorModal.querySelector("#contrasena");
        const nombreUsuario = entradaNombre.value.trim().toLowerCase();
        const contrasena = entradaContrasena.value;

        /* filtro 1: todos los campos llenos */
        if (!nombreUsuario || !contrasena) {
            alert("Debe llenar todos los campos.");
            console.warn("AVERTENCIA: Ambos campos deben estar llenos.");
            return;
        }

        const baseUsuarios = leerUsuarios();
        const usuarioEncontrado = baseUsuarios.find((usuario) => usuario.nombre === nombreUsuario);

        /* filtro 2: verificar si el usuario existe */
        if (!usuarioEncontrado) {
            alert("Este usuario no existe. Debe registrarse antes de iniciar sesión.");
            console.warn("ADVERTENCIA: Este usuario no está registrado.");
            return;
        }

        /* filtro 3: verificar que la contraseña esté correcta */
        if (usuarioEncontrado.pass !== contrasena) {
            alert("La contraseña es incorrecta.");
            console.warn("ADVERTENCIA: Contraseña Incorrecta.");
            return;
        }

        alert(`¡Bienvenido/a, ${usuarioEncontrado.nombre}!`);
        localStorage.setItem(CLAVE_USUARIO_ACTIVO, JSON.stringify(usuarioEncontrado));
        entradaNombre.value = "";
        entradaContrasena.value = "";
        renderizarModal();
        window.dispatchEvent(new CustomEvent("pokeweb:session-changed", {
            detail: { active: true }
        }));
    }
});

contenedorModal.addEventListener("click", (evento) => {
    /* 
    nota: evento.target: elemento más bajo del dom donde ocurrió el evento 
    evento.target.closest(), recibe un selector y sube por el dom hasta encontrar el elemento que tenga ese selector*/
    if (evento.target.closest(".menu-inicio-sesion")) {
        const entradaNombre = contenedorModal.querySelector("#nombre_usuario");
        const entradaContrasena = contenedorModal.querySelector("#contrasena");
        if (entradaNombre) entradaNombre.value = "";
        if (entradaContrasena) entradaContrasena.value = "";
    }

    if (evento.target.closest(".menu-registro")) {
        const entradaNombre = contenedorModal.querySelector("#registro_nombre_usuario");
        const entradaContrasena = contenedorModal.querySelector("#registro_contrasena");
        if (entradaNombre) entradaNombre.value = "";
        if (entradaContrasena) entradaContrasena.value = "";
    }

    if (evento.target.closest(".boton-cerrar-sesion")) {
        localStorage.removeItem(CLAVE_USUARIO_ACTIVO);
        renderizarModal();
        window.dispatchEvent(new CustomEvent("pokeweb:session-changed", {
            detail: { active: false }
        }));
        window.location.href = "index.html";
    }
});