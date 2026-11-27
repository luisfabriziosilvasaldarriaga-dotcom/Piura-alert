// ============================================================
// PIURA ALERT - app.js (versión con datos en vivo)
// ============================================================

// ---------- 1. MAPA ----------
const mapa = L.map("mapa").setView([-4.7, -80.4], 8);

L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "© OpenStreetMap"
}).addTo(mapa);

const leyenda = L.control({ position: "bottomright" });
leyenda.onAdd = function () {
  const div = L.DomUtil.create("div", "leyenda");
  div.innerHTML = "<b>Exposición</b><br>" +
    Object.keys(COLORES).map(function (nivel) {
      return '<i style="background:' + COLORES[nivel] + '"></i>' + nivel;
    }).join("<br>");
  return div;
};
leyenda.addTo(mapa);

// ---------- 2. DATOS DE TRABAJO ----------
const lluvia = {};   // mm/día de cada sector
const temp = {};     // temperatura de cada sector
const marcadores = {};
const manchas = {};
let grafLluvia = null;
let grafNiveles = null;

// Estado de los datos en vivo
const MINUTOS_ACTUALIZACION = 10;       // cada cuántos minutos se actualiza solo
let ultimaActualizacion = null;         // hora del último dato en vivo recibido
let hayDatosVivos = false;              // true si ya llegó al menos un dato en vivo
let fallaConexion = false;              // true si el último intento en vivo falló
let modoActual = "vivo";

// Tamaño (metros) y opacidad base de cada mancha según el nivel
const TAM_MANCHA = { "Bajo": 4500, "Medio": 7000, "Alto": 10000, "Muy alto": 14000 };
const OPAC_MANCHA = { "Bajo": 0.22, "Medio": 0.32, "Alto": 0.42, "Muy alto": 0.55 };

// Desde este zoom el punto desaparece y queda solo el sombreado
const ZOOM_OCULTAR_PUNTO = 11;

// Mancha (sombreado) + punto para cada sector
SECTORES.forEach(function (s) {
  const mancha = L.circle([s.lat, s.lon], {
    radius: 8000,
    stroke: false,
    fillColor: "#64748b",
    fillOpacity: 0.3,
    className: "mancha"
  }).addTo(mapa);
  mancha.bindTooltip(s.nombre, { sticky: true });
  mancha.on("click", function () { mostrarDetalle(s); });
  manchas[s.id] = mancha;

  const punto = L.circleMarker([s.lat, s.lon], {
    radius: 6,
    weight: 2,
    color: "#ffffff",
    fillColor: "#64748b",
    fillOpacity: 0.95
  }).addTo(mapa);
  punto.bindTooltip(s.nombre);
  punto.on("click", function () { mostrarDetalle(s); });
  marcadores[s.id] = punto;
});

// ---------- 3. MOTOR DE EXPLICACIÓN ----------
function puntosLluvia(mm) {
  if (mm >= 10) return 3;
  if (mm >= 5) return 2;
  if (mm >= 2) return 1;
  return 0;
}

function nivelDe(total) {
  if (total >= 10) return "Muy alto";
  if (total >= 7) return "Alto";
  if (total >= 4) return "Medio";
  return "Bajo";
}

function evaluar(s) {
  const mm = lluvia[s.id] || 0;
  const pl = puntosLluvia(mm);
  const total = pl + s.terreno + s.rio + s.hist;

  const motivos = [];
  if (pl >= 2) motivos.push("Lluvia prevista de " + mm.toFixed(1) + " mm/día, relevante para la zona.");
  if (s.terreno >= 2) motivos.push("Terreno bajo o de poca pendiente: el agua tiende a acumularse.");
  if (s.rio >= 2) motivos.push("Cercanía a un río o quebrada.");
  if (s.hist >= 2) motivos.push("Antecedentes de inundaciones en la zona.");
  if (motivos.length === 0) motivos.push("Pocos factores de exposición con los datos actuales.");

  return { mm: mm, pl: pl, total: total, nivel: nivelDe(total), motivos: motivos };
}

// ---------- 4. PINTAR EL MAPA ----------
function factorZoom() {
  const z = mapa.getZoom();
  if (z <= 9) return 1;
  if (z >= 14) return 0.2;
  return 1 - ((z - 9) / 5) * 0.8;
}

function pintarMapa() {
  const f = factorZoom();
  const verPunto = mapa.getZoom() < ZOOM_OCULTAR_PUNTO;

  SECTORES.forEach(function (s) {
    const e = evaluar(s);

    manchas[s.id].setStyle({
      fillColor: COLORES[e.nivel],
      fillOpacity: OPAC_MANCHA[e.nivel] * f
    });
    manchas[s.id].setRadius(TAM_MANCHA[e.nivel]);

    marcadores[s.id].setStyle({
      fillColor: COLORES[e.nivel],
      fillOpacity: verPunto ? 0.95 : 0,
      opacity: verPunto ? 1 : 0
    });

    const texto = s.nombre + ": " + e.nivel + " (" + e.mm.toFixed(1) + " mm)";
    marcadores[s.id].setTooltipContent(texto);
    manchas[s.id].setTooltipContent(texto);
  });
}

mapa.on("zoomend", pintarMapa);

// ---------- 5. PANEL DE DETALLE Y RANKING ----------
function mostrarDetalle(s) {
  const e = evaluar(s);

  function barra(texto, valor) {
    return "<small>" + texto + ": " + valor + "/3</small>" +
           '<div class="barra"><div style="width:' + (valor / 3 * 100) + '%"></div></div>';
  }

  let lista = "";
  e.motivos.forEach(function (m) { lista += "<li>" + m + "</li>"; });

  const textoTemp = (temp[s.id] !== undefined)
    ? "<p>🌡️ Temperatura actual: <b>" + temp[s.id] + " °C</b></p>" : "";

  document.getElementById("detalle").innerHTML =
    "<h3>" + s.nombre + "</h3>" +
    '<p>Exposición: <span class="tag" style="background:' + COLORES[e.nivel] + '">' + e.nivel + "</span> (" + e.total + "/12 puntos)</p>" +
    textoTemp +
    barra("Lluvia prevista", e.pl) +
    barra("Terreno bajo", s.terreno) +
    barra("Cercanía a río o quebrada", s.rio) +
    barra("Antecedentes de inundación", s.hist) +
    "<p><b>¿Por qué?</b></p>" +
    "<ul>" + lista + "</ul>" +
    "<small>Limitación: es una estimación informativa; no predice cuándo ni dónde ocurrirá una inundación.</small>";
}

function pintarRanking() {
  const lista = SECTORES.map(function (s) { return { s: s, e: evaluar(s) }; });
  lista.sort(function (a, b) { return b.e.total - a.e.total; });

  const ul = document.getElementById("ranking");
  ul.innerHTML = "";

  lista.forEach(function (item) {
    const li = document.createElement("li");
    li.innerHTML = "<span>" + item.s.nombre + "</span>" +
      '<span class="tag" style="background:' + COLORES[item.e.nivel] + '">' + item.e.nivel + "</span>";
    li.onclick = function () {
      mostrarDetalle(item.s);
      mapa.flyTo([item.s.lat, item.s.lon], 10);
    };
    ul.appendChild(li);
  });
}

// ---------- 6. INDICADORES Y BANNER ----------
function pintarIndicadores() {
  const resultados = SECTORES.map(function (s) { return { s: s, e: evaluar(s) }; });

  const nAlto = resultados.filter(function (r) {
    return r.e.nivel === "Alto" || r.e.nivel === "Muy alto";
  }).length;

  const maxLluvia = Math.max.apply(null, resultados.map(function (r) { return r.e.mm; }));

  const temps = Object.values(temp);
  let textoTemp = "N/D";
  if (temps.length > 0 && modoActual === "vivo") {
    const suma = temps.reduce(function (a, b) { return a + b; }, 0);
    textoTemp = (suma / temps.length).toFixed(1) + " °C";
  }

  document.getElementById("kSect").textContent = SECTORES.length;
  document.getElementById("kAlto").textContent = nAlto;
  document.getElementById("kLluvia").textContent = maxLluvia.toFixed(1) + " mm";
  document.getElementById("kTemp").textContent = textoTemp;

  const peor = ["Muy alto", "Alto", "Medio", "Bajo"].find(function (n) {
    return resultados.some(function (r) { return r.e.nivel === n; });
  });

  const mensajes = {
    "Muy alto": "Atención: hay sectores con exposición MUY ALTA. Sigue las indicaciones de las autoridades.",
    "Alto": "Precaución: hay sectores con exposición ALTA. Mantente informado.",
    "Medio": "Hay sectores con exposición MEDIA. Mantente informado.",
    "Bajo": "Exposición BAJA en todos los sectores con los datos actuales."
  };

  const banner = document.getElementById("estado");
  banner.style.background = COLORES[peor];
  banner.style.color = (peor === "Medio") ? "#222222" : "#ffffff";
  banner.textContent = "● " + mensajes[peor];
}

// ---------- 7. GRÁFICOS ----------
function pintarGraficos() {
  if (typeof Chart === "undefined") return;
  const resultados = SECTORES.map(function (s) { return { s: s, e: evaluar(s) }; });

  const datasets = [{
    label: (modoActual === "vivo") ? "Lluvia de hoy, en vivo (mm/día)" : "Lluvia usada (mm/día)",
    data: resultados.map(function (r) { return r.e.mm; }),
    backgroundColor: "#1b6ca8"
  }];

  // La comparación con el aviso N°220 solo tiene sentido en el modo "caso de estudio"
  if (modoActual === "oficial") {
    datasets.push({
      label: "Aviso SENAMHI N°220 (mm/día)",
      data: resultados.map(function (r) { return r.s.oficial; }),
      backgroundColor: "#f28c00"
    });
  }

  if (grafLluvia) grafLluvia.destroy();
  grafLluvia = new Chart(document.getElementById("grafLluvia"), {
    type: "bar",
    data: { labels: resultados.map(function (r) { return r.s.nombre; }), datasets: datasets },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } } }
  });

  const cuenta = { "Bajo": 0, "Medio": 0, "Alto": 0, "Muy alto": 0 };
  resultados.forEach(function (r) { cuenta[r.e.nivel]++; });

  if (grafNiveles) grafNiveles.destroy();
  grafNiveles = new Chart(document.getElementById("grafNiveles"), {
    type: "doughnut",
    data: {
      labels: Object.keys(cuenta),
      datasets: [{
        data: Object.values(cuenta),
        backgroundColor: Object.keys(cuenta).map(function (n) { return COLORES[n]; })
      }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: "bottom" } } }
  });
}

// ---------- 8. ESTADO "EN VIVO" ----------
function actualizarEstadoVivo() {
  const chip = document.getElementById("estadoVivo");
  if (!chip) return;

  if (modoActual === "sim") {
    chip.textContent = "🟡 Simulador: valor elegido por ti, no es en vivo";
    chip.className = "chip chip-amarillo";
    return;
  }
  if (modoActual === "oficial") {
    chip.textContent = "🟡 Caso de estudio (aviso N°220, jun-2026): no es en vivo";
    chip.className = "chip chip-amarillo";
    return;
  }
  if (fallaConexion && !hayDatosVivos) {
    chip.textContent = "🔴 Sin conexión con Open-Meteo: se muestran datos de ejemplo, NO en vivo";
    chip.className = "chip chip-rojo";
    return;
  }
  if (ultimaActualizacion) {
    const min = Math.floor((Date.now() - ultimaActualizacion) / 60000);
    const hace = (min < 1) ? "hace menos de 1 min" : "hace " + min + " min";
    if (fallaConexion) {
      chip.textContent = "🟠 Sin conexión: se muestran los últimos datos en vivo (" + hace + ")";
      chip.className = "chip chip-amarillo";
    } else {
      chip.textContent = "🟢 En vivo · actualizado " + hace;
      chip.className = "chip chip-verde";
    }
  } else {
    chip.textContent = "⏳ Cargando datos en vivo…";
    chip.className = "chip";
  }
}

// ---------- 9. FUENTE DE LLUVIA ----------
async function cargarLluvia() {
  const modo = document.getElementById("modo").value;
  modoActual = modo;
  document.getElementById("simBox").hidden = (modo !== "sim");
  let fuente = "";

  if (modo === "sim") {
    const valor = Number(document.getElementById("sim").value);
    SECTORES.forEach(function (s) { lluvia[s.id] = valor; });
    fuente = "Fuente de lluvia: simulador (valor elegido por el usuario). No es información en vivo.";

  } else if (modo === "oficial") {
    SECTORES.forEach(function (s) { lluvia[s.id] = s.oficial; });
    fuente = "Fuente de lluvia: Aviso Meteorológico N°220 de SENAMHI, vía CENEPRED (7-8 de junio de 2026). Es un caso de estudio, no el pronóstico de hoy.";

  } else {
    try {
      const lats = SECTORES.map(function (s) { return s.lat; }).join(",");
      const lons = SECTORES.map(function (s) { return s.lon; }).join(",");
      const url = "https://api.open-meteo.com/v1/forecast?latitude=" + lats +
                  "&longitude=" + lons +
                  "&daily=precipitation_sum&current=temperature_2m" +
                  "&timezone=America%2FLima&forecast_days=3";

      const respuesta = await fetch(url, { cache: "no-store" });
      if (!respuesta.ok) throw new Error("Error " + respuesta.status);
      const datos = await respuesta.json();
      const lista = Array.isArray(datos) ? datos : [datos];

      lista.forEach(function (d, i) {
        lluvia[SECTORES[i].id] = d.daily.precipitation_sum[0] || 0;
        temp[SECTORES[i].id] = d.current.temperature_2m;
      });
      ultimaActualizacion = Date.now();
      hayDatosVivos = true;
      fallaConexion = false;
      fuente = "Fuente de lluvia: Open-Meteo (pronóstico de hoy, en vivo). Se actualiza solo cada " +
               MINUTOS_ACTUALIZACION + " minutos.";

    } catch (error) {
      console.error(error);
      fallaConexion = true;
      if (hayDatosVivos) {
        // Se conservan los últimos datos en vivo recibidos
        fuente = "No se pudo actualizar con Open-Meteo. Se muestran los últimos datos en vivo recibidos.";
      } else {
        // Primera carga fallida: datos de ejemplo, avisando claramente
        SECTORES.forEach(function (s) { lluvia[s.id] = s.oficial; });
        fuente = "No se pudo conectar con Open-Meteo. Se muestran datos de EJEMPLO (aviso N°220, jun-2026), no en vivo.";
      }
    }
  }

  document.getElementById("fuente").textContent = fuente;
  document.getElementById("actualizado").textContent =
    "Última revisión: " + new Date().toLocaleString("es-PE");

  pintarMapa();
  pintarRanking();
  pintarIndicadores();
  pintarGraficos();
  actualizarEstadoVivo();
}

// ---------- 10. MI UBICACIÓN ----------
document.getElementById("btnUbic").onclick = function () {
  if (!navigator.geolocation) {
    alert("Tu navegador no permite geolocalización.");
    return;
  }
  navigator.geolocation.getCurrentPosition(function (pos) {
    const miLat = pos.coords.latitude;
    const miLon = pos.coords.longitude;

    let mejor = SECTORES[0];
    let distMin = Infinity;
    SECTORES.forEach(function (s) {
      const d = Math.pow(s.lat - miLat, 2) + Math.pow(s.lon - miLon, 2);
      if (d < distMin) { distMin = d; mejor = s; }
    });

    L.marker([miLat, miLon]).addTo(mapa).bindPopup("Estás aquí").openPopup();
    mapa.flyTo([mejor.lat, mejor.lon], 10);
    mostrarDetalle(mejor);
  }, function () {
    alert("No se pudo obtener tu ubicación. Revisa los permisos del navegador.");
  });
};

// ---------- 11. ACTUALIZACIÓN AUTOMÁTICA ----------
// Estado en vivo y botón "Actualizar ahora" dentro de la tarjeta de controles
document.querySelector(".controles").insertAdjacentHTML("beforeend",
  '<button id="btnActualizar">🔄 Actualizar ahora</button>' +
  '<span id="estadoVivo" class="chip">⏳ Cargando datos en vivo…</span>');

// Actualiza todo lo que viene de internet (las funciones de extra.js se usan si existen)
async function actualizarTodo() {
  await cargarLluvia();
  if (typeof cargarPronostico === "function" && typeof selPron !== "undefined") {
    const s = SECTORES.find(function (x) { return x.id === selPron.value; });
    if (s) cargarPronostico(s);
  }
  if (typeof cargarModelo === "function") cargarModelo();
}

document.getElementById("btnActualizar").onclick = actualizarTodo;

// Cada 10 minutos
setInterval(function () {
  if (document.visibilityState === "visible") actualizarTodo();
}, MINUTOS_ACTUALIZACION * 60 * 1000);

// Al volver a la pestaña, si pasaron más de 10 minutos, actualiza
document.addEventListener("visibilitychange", function () {
  if (document.visibilityState !== "visible") return;
  if (modoActual !== "vivo") return;
  const pasaron = ultimaActualizacion ? (Date.now() - ultimaActualizacion) / 60000 : 999;
  if (pasaron >= MINUTOS_ACTUALIZACION) actualizarTodo();
});

// El texto "hace X min" se refresca cada 30 segundos
setInterval(actualizarEstadoVivo, 30000);

// ---------- 12. EVENTOS E INICIO ----------
document.getElementById("modo").onchange = cargarLluvia;
document.getElementById("sim").oninput = function (e) {
  document.getElementById("simVal").textContent = e.target.value;
  cargarLluvia();
};

const todosLosPuntos = SECTORES.map(function (s) { return [s.lat, s.lon]; });
setTimeout(function () {
  mapa.invalidateSize();
  mapa.fitBounds(todosLosPuntos, { padding: [30, 30] });
}, 800);

cargarLluvia();
