"use strict";
/* gestion de registro y login */

/* datos usuario */
const CLAVE_USUARIOS = "pokeweb_usuarios";

const botonEnviarRegistro = document.querySelector("#botonRegistrarse");
const botonEnviarInicioSesion = document.querySelector("#botonIniciarSesion");

const loginNombreUsuario = document.querySelector("#nombre_usuario");
const loginContrasena = document.querySelector("#contrasena");

const registroNombreUsuario = document.querySelector("#registro_nombre_usuario");
const registroContrasena = document.querySelector("#registro_contrasena");

/* limpieza automatica al cambiar de tab */
const tabIniciarSesion = document.querySelector(".menu-inicio-sesion");
const tabRegistrarse = document.querySelector(".menu-registro");

tabIniciarSesion.addEventListener("click", () => {
    loginNombreUsuario.value = "";
    loginContrasena.value = "";
});

tabRegistrarse.addEventListener("click", () => {
    registroNombreUsuario.value = "";
    registroContrasena.value = "";
});

/* registro del usuario en localStorage */
botonEnviarRegistro.addEventListener("click", (evento) => {
    evento.preventDefault();

    const nombreUsuario = registroNombreUsuario.value.trim().toLowerCase();
    const contrasena = registroContrasena.value;

    /* filtro 1: todos los campos llenos */
    if (!nombreUsuario || !contrasena) {
        alert("Debe llenar todos los campos.");
        console.warn("AVERTENCIA: Ambos campos deben estar llenos.");
        return;
    }

    const baseUsuarios = JSON.parse(localStorage.getItem(CLAVE_USUARIOS)) || [];
    const usuarioYaExiste = baseUsuarios.some((usuario) => usuario.nombre === nombreUsuario);

    /* filtro 2: verificar si el usuario a registrar ya existe */
    if (usuarioYaExiste) {
        alert("Este usuario ya existe. Para acceder, inicie sesión.");
        console.warn("ADVERTENCIA: Este usuario ya existe.");
        return;
    }

    const nuevoUsuario = {
        nombre : nombreUsuario,
        pass : contrasena,
        equipoPokemon : []
    };

    baseUsuarios.push(nuevoUsuario);
    localStorage.setItem(CLAVE_USUARIOS, JSON.stringify(baseUsuarios));
    alert("Te has registrado con éxito.");
    console.log("Usuario Registrado.");

    registroNombreUsuario.value = "";
    registroContrasena.value = "";
});

/* inicio de sesion del usuario en localStorage */
botonEnviarInicioSesion.addEventListener("click", (evento) => {
    evento.preventDefault();

    const nombreUsuario = loginNombreUsuario.value.trim().toLowerCase();
    const contrasena = loginContrasena.value;

    /* filtro 1: todos los campos llenos */
    if (!nombreUsuario || !contrasena) {
        alert("Debe llenar todos los campos.");
        console.warn("AVERTENCIA: Ambos campos deben estar llenos.");
        return;
    }

    const baseUsuarios = JSON.parse(localStorage.getItem(CLAVE_USUARIOS)) || [];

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
    loginNombreUsuario.value = "";
    loginContrasena.value = "";

});