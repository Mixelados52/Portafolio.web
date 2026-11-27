const usuariosBase = [
    { user: "usuario1", pass: "1234", rol: "Usuario", url: "usuario.html" },
    { user: "usuario2", pass: "1234", rol: "Usuario", url: "usuario.html" },
    { user: "usuario3", pass: "1234", rol: "Usuario", url: "usuario.html" },
    { user: "admin", pass: "1234", rol: "Administrador", url: "admin.html" }
];

function iniciarSesion(e) {
    e.preventDefault();
    const userInput = document.getElementById("inputUser").value.trim();
    const passInput = document.getElementById("inputPass").value.trim();
    const errorMsg = document.getElementById("errorMsg");

    const encontrado = usuariosBase.find(
        (u) => u.user === userInput && u.pass === passInput
    );

    if (encontrado) {
        sessionStorage.setItem("sesionActiva", JSON.stringify(encontrado));
        window.location.href = encontrado.url;
    } else {
        errorMsg.textContent = "Usuario o contraseña incorrectos.";
    }
}

function exigirRol(rolRequerido) {
    const sesion = JSON.parse(sessionStorage.getItem("sesionActiva"));
    if (!sesion || sesion.rol !== rolRequerido) {
        window.location.href = "login.html";
        return null;
    }
    return sesion;
}

function cerrarSesion() {
    sessionStorage.removeItem("sesionActiva");
    window.location.href = "login.html";
}