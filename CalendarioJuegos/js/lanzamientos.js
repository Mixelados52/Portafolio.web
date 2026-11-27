const KEY_LANZAMIENTOS_ADMIN = "lanzamientos_admin_custom";
const KEY_VOTOS_ESPERADOS = "lanzamientos_esperados_votos";
const GENEROS_DISPONIBLES = ["Terror", "Acción", "RPG", "Aventura", "Estrategia"];

function obtenerLanzamientosAdmin() {
    return JSON.parse(localStorage.getItem(KEY_LANZAMIENTOS_ADMIN)) || [];
}

function guardarLanzamientosAdmin(lista) {
    localStorage.setItem(KEY_LANZAMIENTOS_ADMIN, JSON.stringify(lista));
}

function obtenerVotosEsperados() {
    const guardados = JSON.parse(localStorage.getItem(KEY_VOTOS_ESPERADOS)) || {};
    const normalizados = {};

    Object.keys(guardados).forEach((juegoId) => {
        if (Array.isArray(guardados[juegoId])) {
            normalizados[juegoId] = [...new Set(guardados[juegoId].filter(Boolean))];
        } else {
            normalizados[juegoId] = [];
        }
    });

    return normalizados;
}

function guardarVotosEsperados(votos) {
    localStorage.setItem(KEY_VOTOS_ESPERADOS, JSON.stringify(votos));
}

function limpiarTituloJuego(titulo) {
    return (titulo || "Juego sin nombre")
        .replace(/\s*-\s*(Digital\s+)?Deluxe\s+Edition.*$/i, "")
        .replace(/\s*:\s*Ultimate\s+Edition.*$/i, "")
        .trim();
}

function asignarGenerosBase(indice) {
    const primero = GENEROS_DISPONIBLES[indice % GENEROS_DISPONIBLES.length];
    const segundo = GENEROS_DISPONIBLES[(indice + 1) % GENEROS_DISPONIBLES.length];
    return [primero, segundo];
}

async function obtenerLanzamientosAPI() {
    try {
        const resp = await fetch("https://www.cheapshark.com/api/1.0/deals?pageSize=30");
        if (!resp.ok) throw new Error("Error al consultar CheapShark");
        const data = await resp.json();

        const vistos = new Set();
        const unicos = [];

        for (let i = 0; i < data.length; i++) {
            const item = data[i];
            const nombreLimpio = limpiarTituloJuego(item.title);
            const claveUnica = (item.gameID || nombreLimpio).toString().toLowerCase();

            if (vistos.has(claveUnica)) {
                continue;
            }
            vistos.add(claveUnica);

            unicos.push({
                id: "api_" + (item.gameID || item.dealID || i),
                nombre: nombreLimpio,
                fecha: "Próximo estreno (2026-2027)",
                autor: "Estudio por confirmar",
                precio: item.normalPrice ? `$${item.normalPrice} USD` : "Por confirmar",
                generos: asignarGenerosBase(unicos.length),
                imagen: item.thumb || "",
                origen: "API"
            });

            if (unicos.length >= 12) break;
        }

        return unicos;
    } catch (error) {
        console.error(error);
        return [];
    }
}

async function obtenerTodosLosLanzamientos() {
    const deApi = await obtenerLanzamientosAPI();
    const deAdmin = obtenerLanzamientosAdmin().map((item, idx) => {
        const listaGeneros = Array.isArray(item.generos)
            ? item.generos
            : (item.genero ? [item.genero] : ["General"]);

        return {
            id: item.id || ("admin_" + idx),
            nombre: item.nombre,
            fecha: item.fecha,
            autor: item.autor,
            precio: item.precio,
            generos: listaGeneros,
            imagen: item.imagen || "",
            origen: "Admin"
        };
    });

    return [...deAdmin, ...deApi];
}

function alternarMarcaEsperado(juegoId, usuarioActual) {
    if (!usuarioActual) return;

    const votos = obtenerVotosEsperados();
    const usuariosSet = new Set(votos[juegoId] || []);

    if (usuariosSet.has(usuarioActual)) {
        usuariosSet.delete(usuarioActual);
    } else {
        usuariosSet.add(usuarioActual);
    }

    votos[juegoId] = [...usuariosSet];
    guardarVotosEsperados(votos);
}

function obtenerJuegoMasEsperado(listaJuegos) {
    const votos = obtenerVotosEsperados();
    let mejorJuego = null;
    let maxVotos = 0;

    listaJuegos.forEach((juego) => {
        const cantidad = (votos[juego.id] || []).length;
        if (cantidad > maxVotos) {
            maxVotos = cantidad;
            mejorJuego = { ...juego, votos: cantidad };
        }
    });

    return mejorJuego;
}

function renderImagen(urlImagen, titulo) {
    if (!urlImagen) {
        return `<div class="dato"><em>Sin imagen disponible</em></div>`;
    }
    return `<img src="${urlImagen}" alt="${titulo}" style="width: 100%; height: 110px; object-fit: cover; border-radius: 5px; margin-bottom: 8px;" onerror="this.style.display='none'">`;
}

// --- VISTA USUARIO ---
async function iniciarVistaUsuario(usuarioActual) {
    const estado = document.getElementById("estado");
    const contenedor = document.getElementById("lista-juegos");
    const selectGenero = document.getElementById("filtro-genero");

    const sesionActual = JSON.parse(sessionStorage.getItem("sesionActiva"));
    const usuarioActivo = usuarioActual || (sesionActual && sesionActual.user) || "invitado";

    estado.textContent = "Cargando lanzamientos...";
    const todos = await obtenerTodosLosLanzamientos();
    estado.textContent = todos.length ? "" : "No se pudieron cargar lanzamientos.";

    function pintar() {
        const generoElegido = selectGenero.value;
        const votos = obtenerVotosEsperados();
        contenedor.innerHTML = "";

        const filtrados = generoElegido === "todos"
            ? todos
            : todos.filter((j) => Array.isArray(j.generos) && j.generos.includes(generoElegido));

        if (filtrados.length === 0) {
            contenedor.innerHTML = `<p class="dato">No hay lanzamientos en el género "${generoElegido}".</p>`;
            return;
        }

        filtrados.forEach((juego) => {
            const usuariosQueMarcaron = votos[juego.id] || [];
            const totalMarcas = usuariosQueMarcaron.length;
            const yaLoMarco = usuariosQueMarcaron.includes(usuarioActivo);
            const textoGeneros = juego.generos.join(", ");

            const tarjeta = document.createElement("div");
            tarjeta.className = "tarjeta";
            tarjeta.innerHTML = `
                <div>
                    ${renderImagen(juego.imagen, juego.nombre)}
                    <h3>${juego.nombre}</h3>
                    <div class="dato"><strong>Fecha:</strong> ${juego.fecha}</div>
                    <div class="dato"><strong>Autor:</strong> ${juego.autor}</div>
                    <div class="dato"><strong>Precio:</strong> ${juego.precio}</div>
                    <div class="dato"><strong>Géneros:</strong> ${textoGeneros}</div>
                    <div class="dato"><strong>Marcado como más esperado:</strong> ${totalMarcas}</div>
                </div>
                <button type="button" class="${yaLoMarco ? "marcado" : ""}" data-id="${juego.id}">
                    ${yaLoMarco ? "Marcado por ti (quitar)" : "Marcar como más esperado"}
                </button>
            `;

            tarjeta.querySelector("button").addEventListener("click", () => {
                alternarMarcaEsperado(juego.id, usuarioActivo);
                pintar();
            });

            contenedor.appendChild(tarjeta);
        });
    }

    selectGenero.addEventListener("change", pintar);
    pintar();
}

// --- VISTA ADMIN ---
async function iniciarVistaAdmin() {
    const form = document.getElementById("form-nuevo-lanzamiento");
    const contenedor = document.getElementById("lista-admin");
    const destacadoBox = document.getElementById("mas-esperado-box");

    async function refrescarAdmin() {
        if (destacadoBox) {
            destacadoBox.innerHTML = `<p class="dato">Consultando el lanzamiento más esperado...</p>`;
        }

        const todos = await obtenerTodosLosLanzamientos();
        const masEsperado = obtenerJuegoMasEsperado(todos);

        if (destacadoBox) {
            if (masEsperado && masEsperado.votos > 0) {
                destacadoBox.innerHTML = `
                    ${renderImagen(masEsperado.imagen, masEsperado.nombre)}
                    <p class="dato"><strong>Título:</strong> ${masEsperado.nombre}</p>
                    <p class="dato"><strong>Géneros:</strong> ${masEsperado.generos.join(", ")} | <strong>Fecha:</strong> ${masEsperado.fecha}</p>
                    <p class="dato"><strong>Autor:</strong> ${masEsperado.autor} | <strong>Precio:</strong> ${masEsperado.precio}</p>
                    <p class="dato"><strong>Selecciones de usuarios:</strong> ${masEsperado.votos}</p>
                `;
            } else {
                destacadoBox.innerHTML = `<p class="dato">Aún no hay ningún lanzamiento marcado como el más esperado por los usuarios.</p>`;
            }
        }

        contenedor.innerHTML = "";
        todos.forEach((juego) => {
            const esDeAdmin = juego.origen === "Admin";
            const tarjeta = document.createElement("div");
            tarjeta.className = "tarjeta";
            tarjeta.innerHTML = `
                <div>
                    ${renderImagen(juego.imagen, juego.nombre)}
                    <h3>${juego.nombre} (${juego.origen})</h3>
                    <div class="dato"><strong>Fecha:</strong> ${juego.fecha}</div>
                    <div class="dato"><strong>Autor:</strong> ${juego.autor}</div>
                    <div class="dato"><strong>Precio:</strong> ${juego.precio}</div>
                    <div class="dato"><strong>Géneros:</strong> ${juego.generos.join(", ")}</div>
                </div>
                ${esDeAdmin ? `<button type="button" class="marcado btn-borrar" data-id="${juego.id}">Eliminar</button>` : ""}
            `;

            if (esDeAdmin) {
                tarjeta.querySelector(".btn-borrar").addEventListener("click", async () => {
                    const confirmar = confirm(`¿Seguro que quieres eliminar "${juego.nombre}"?`);
                    if (!confirmar) return;
                    eliminarLanzamientoAdmin(juego.id);
                    await refrescarAdmin();
                });
            }

            contenedor.appendChild(tarjeta);
        });
    }

    if (form) {
        form.addEventListener("submit", async (e) => {
            e.preventDefault();
            const generoSeleccionado = document.getElementById("genero").value;
            const inputArchivo = document.getElementById("imagenArchivo");
            const archivo = inputArchivo && inputArchivo.files ? inputArchivo.files[0] : null;

            let imagenDataUrl = "";
            if (archivo) {
                if (archivo.size > 1.5 * 1024 * 1024) {
                    alert("Elige una imagen más ligera (menos de 1.5 MB) para guardarla sin problemas.");
                    return;
                }
                imagenDataUrl = await leerArchivoComoDataURL(archivo);
            }

            const nuevo = {
                id: "admin_" + Date.now(),
                nombre: document.getElementById("nombre").value.trim(),
                fecha: document.getElementById("fecha").value.trim(),
                autor: document.getElementById("autor").value.trim(),
                precio: document.getElementById("precio").value.trim(),
                generos: [generoSeleccionado],
                imagen: imagenDataUrl
            };

            try {
                const actuales = obtenerLanzamientosAdmin();
                actuales.unshift(nuevo);
                guardarLanzamientosAdmin(actuales);
                form.reset();
                await refrescarAdmin();
            } catch (err) {
                console.error(err);
                alert("No se pudo guardar el lanzamiento (posiblemente localStorage está lleno).");
            }
        });
    }

    // Se ejecuta de inmediato al cargar la vista del admin
    await refrescarAdmin();
}

function leerArchivoComoDataURL(archivo) {
    return new Promise((resolve, reject) => {
        if (!archivo) {
            resolve("");
            return;
        }
        const lector = new FileReader();
        lector.onload = () => resolve(lector.result);
        lector.onerror = () => reject(new Error("No se pudo leer la imagen."));
        lector.readAsDataURL(archivo);
    });
}

function eliminarLanzamientoAdmin(juegoId) {
    const actuales = obtenerLanzamientosAdmin();
    const filtrados = actuales.filter((item) => item.id !== juegoId);
    guardarLanzamientosAdmin(filtrados);

    // Opcional: limpiar votos asociados a ese lanzamiento borrado
    const votos = obtenerVotosEsperados();
    if (votos[juegoId]) {
        delete votos[juegoId];
        guardarVotosEsperados(votos);
    }
}