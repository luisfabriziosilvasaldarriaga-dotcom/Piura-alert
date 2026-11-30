// ============================================================
// PIURA ALERT - extra.js
// 1) Pronóstico por horas y por días (estilo Google)
// 2) Mapa de "dónde llueve / dónde va a llover"
// 3) Capa de calles inundables de Piura (INDECI-OEA 2008)
// ============================================================

// ---------- UTILIDADES ----------
const DIAS_SEM = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

function horaAmPm(t) {
  const d = new Date(t);
  const h = d.getHours();
  const h12 = (h % 12 === 0) ? 12 : h % 12;
  return h12 + " " + (h < 12 ? "AM" : "PM");
}

function etiquetaHora(t) {
  const d = new Date(t);
  return DIAS_SEM[d.getDay()] + " " + horaAmPm(t);
}

// Hora actual de Lima con el mismo formato que Open-Meteo: 2026-11-26T20:00
function claveHoraLima() {
  const f = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Lima", year: "numeric", month: "2-digit",
    day: "2-digit", hour: "2-digit", hour12: false
  });
  return f.format(new Date()).replace(" ", "T").slice(0, 13) + ":00";
}

function iconoClima(code) {
  if (code === 0) return "☀️";
  if (code <= 2) return "🌤️";
  if (code === 3) return "☁️";
  if (code === 45 || code === 48) return "🌫️";
  if (code >= 51 && code <= 57) return "🌦️";
  if (code >= 61 && code <= 67) return "🌧️";
  if (code >= 71 && code <= 77) return "❄️";
  if (code >= 80 && code <= 82) return "🌧️";
  if (code >= 95) return "⛈️";
  return "☁️";
}

// ---------- INSERTAR LAS NUEVAS SECCIONES EN LA PÁGINA ----------
const zonaExtra = document.createElement("div");
zonaExtra.innerHTML =
  '<div class="tarjeta" id="cardPron">' +
    '<div class="pron-cab">' +
      '<div><h3>Pronóstico del tiempo</h3>' +
      '<label>Ciudad: <select id="pronSector"></select></label></div>' +
      '<div class="pron-actual"><span id="pAhoraTemp">–</span>' +
      '<small id="pAhoraDet">Cargando…</small></div>' +
    '</div>' +
    '<div class="tabs">' +
      '<button class="tab activa" data-v="temp">Temperatura</button>' +
      '<button class="tab" data-v="lluvia">Precipitación</button>' +
      '<button class="tab" data-v="viento">Viento</button>' +
    '</div>' +
    '<div class="caja-grafico"><canvas id="grafHora"></canvas></div>' +
    '<div class="dias" id="dias"></div>' +
    '<div class="recom" id="recom"></div>' +
    '<p class="nota">Fuente: Open-Meteo (modelos meteorológicos). Es un pronóstico de modelo, ' +
    'no un aviso oficial. Para avisos oficiales consulta SENAMHI.</p>' +
  '</div>' +

  '<div class="tarjeta" id="cardRadar">' +
    '<h3>🌧️ ¿Dónde llueve o va a llover en Piura?</h3>' +
    '<p class="descr">Mira en qué zonas de Piura se espera lluvia, hora por hora, durante las próximas ' +
    '48 horas. Mueve el deslizador, pulsa Reproducir o haz clic en una barra del gráfico.</p>' +
    '<div class="controles-radar">' +
      '<label>Vista: <select id="capaLluvia">' +
        '<option value="modelo">Pronóstico por horas (Open-Meteo)</option>' +
        '<option value="windy">Windy: lluvia, radar y satélite</option>' +
      '</select></label>' +
      '<div id="boxModelo" class="controles-radar">' +
        '<label>Hora: <b id="horaTxt">–</b> ' +
        '<input type="range" id="horaSlider" min="0" max="47" value="0"></label>' +
        '<button id="btnPlay">▶ Reproducir</button>' +
      '</div>' +
    '</div>' +
    '<p class="resumen" id="resumenLluvia"></p>' +
    '<div id="mapaRadar"></div>' +
    '<div id="windyBox" hidden></div>' +
    '<div id="boxGrafRegion"><h4>Lluvia máxima en la región por hora (haz clic en una barra)</h4>' +
    '<div class="caja-grafico" style="height:190px"><canvas id="grafRegion"></canvas></div></div>' +
    '<p class="nota" id="radarNota"></p>' +
  '</div>';

const xAviso = document.querySelector(".aviso");
xAviso.parentNode.insertBefore(zonaExtra, xAviso);

// ============================================================
// 1) PRONÓSTICO POR HORAS Y POR DÍAS
// ============================================================
let datosPron = null;
let vistaPron = "temp";
let grafHora = null;

const selPron = document.getElementById("pronSector");
SECTORES.forEach(function (s) {
  const o = document.createElement("option");
  o.value = s.id;
  o.textContent = s.nombre;
  selPron.appendChild(o);
});

async function cargarPronostico(s) {
  document.getElementById("pAhoraDet").textContent = "Cargando…";
  try {
    const url = "https://api.open-meteo.com/v1/forecast?latitude=" + s.lat +
      "&longitude=" + s.lon +
      "&current=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,weather_code" +
      "&hourly=temperature_2m,precipitation_probability,precipitation,wind_speed_10m" +
      "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max" +
      "&timezone=America%2FLima&forecast_days=7";
    const r = await fetch(url, { cache: "no-store" });
    if (!r.ok) throw new Error("Error " + r.status);
    datosPron = await r.json();

    const c = datosPron.current;
    document.getElementById("pAhoraTemp").textContent =
      iconoClima(c.weather_code) + " " + Math.round(c.temperature_2m) + " °C";
    document.getElementById("pAhoraDet").textContent =
      s.nombre + " · Humedad " + c.relative_humidity_2m + "% · Viento " +
      c.wind_speed_10m + " km/h · Lluvia " + c.precipitation + " mm · Actualizado " +
      new Date().toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });

    dibujarHoras();
    dibujarDias();
    dibujarRecom(s);
  } catch (e) {
    console.error(e);
    document.getElementById("pAhoraDet").textContent =
      "No se pudo cargar el pronóstico. Revisa tu conexión.";
  }
}

function dibujarHoras() {
  if (!datosPron || typeof Chart === "undefined") return;
  const h = datosPron.hourly;
  const inicio = Math.max(0, h.time.indexOf(claveHoraLima()));
  const n = 48;
  function cortar(a) { return a.slice(inicio, inicio + n); }
  const etiquetas = cortar(h.time).map(etiquetaHora);

  let config;
  if (vistaPron === "temp") {
    config = {
      type: "line",
      data: {
        labels: etiquetas,
        datasets: [{
          label: "Temperatura (°C)", data: cortar(h.temperature_2m),
          borderColor: "#f2a900", backgroundColor: "rgba(242,169,0,.2)",
          fill: true, tension: 0.35, pointRadius: 0
        }]
      },
      options: { responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { x: { ticks: { maxTicksLimit: 8 } } } }
    };
  } else if (vistaPron === "lluvia") {
    config = {
      data: {
        labels: etiquetas,
        datasets: [
          { type: "bar", label: "Precipitación (mm)", data: cortar(h.precipitation),
            backgroundColor: "#1b6ca8", yAxisID: "y" },
          { type: "line", label: "Probabilidad (%)", data: cortar(h.precipitation_probability),
            borderColor: "#0ea5e9", tension: 0.35, pointRadius: 0, yAxisID: "y1" }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: "bottom" } },
        scales: {
          x: { ticks: { maxTicksLimit: 8 } },
          y: { beginAtZero: true, title: { display: true, text: "mm" } },
          y1: { position: "right", min: 0, max: 100, grid: { drawOnChartArea: false },
                title: { display: true, text: "%" } }
        } }
    };
  } else {
    config = {
      type: "line",
      data: {
        labels: etiquetas,
        datasets: [{
          label: "Viento (km/h)", data: cortar(h.wind_speed_10m),
          borderColor: "#0ea5e9", backgroundColor: "rgba(14,165,233,.2)",
          fill: true, tension: 0.35, pointRadius: 0
        }]
      },
      options: { responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: { x: { ticks: { maxTicksLimit: 8 } }, y: { beginAtZero: true } } }
    };
  }

  if (grafHora) grafHora.destroy();
  grafHora = new Chart(document.getElementById("grafHora"), config);
}

function dibujarDias() {
  const d = datosPron.daily;
  let html = "";
  for (let i = 0; i < d.time.length; i++) {
    const fecha = new Date(d.time[i] + "T12:00:00");
    const nombre = (i === 0) ? "Hoy" : DIAS_SEM[fecha.getDay()];
    html += '<div class="dia"><b>' + nombre + "</b>" +
      '<div class="ico">' + iconoClima(d.weather_code[i]) + "</div>" +
      Math.round(d.temperature_2m_max[i]) + "° <small>" +
      Math.round(d.temperature_2m_min[i]) + "°</small>" +
      '<div class="lluv">💧 ' + d.precipitation_sum[i].toFixed(1) + " mm<br>" +
      (d.precipitation_probability_max[i] || 0) + "%</div></div>";
  }
  document.getElementById("dias").innerHTML = html;
}

// Pestañas Temperatura / Precipitación / Viento
document.querySelectorAll(".tab").forEach(function (b) {
  b.onclick = function () {
    document.querySelectorAll(".tab").forEach(function (x) { x.classList.remove("activa"); });
    b.classList.add("activa");
    vistaPron = b.getAttribute("data-v");
    dibujarHoras();
  };
});

// Cambiar de ciudad desde el selector
selPron.onchange = function () {
  const s = SECTORES.find(function (x) { return x.id === selPron.value; });
  cargarPronostico(s);
};

// Si el usuario hace clic en un sector del mapa, el pronóstico cambia a ese sector
const mostrarDetalleOriginal = mostrarDetalle;
mostrarDetalle = function (s) {
  mostrarDetalleOriginal(s);
  selPron.value = s.id;
  cargarPronostico(s);
};

selPron.value = "piura";
cargarPronostico(SECTORES.find(function (x) { return x.id === "piura"; }));

// ============================================================
// 2) MAPA: DÓNDE LLUEVE O VA A LLOVER (REGIÓN DE PIURA)
// ============================================================
const LIM_PIURA = [[-6.3, -81.3], [-4.0, -79.3]];
const HORAS_MODELO = 48;

const mapaRadar = L.map("mapaRadar").fitBounds(LIM_PIURA);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "© OpenStreetMap"
}).addTo(mapaRadar);

// Referencias: ciudades de Piura
SECTORES.filter(function (s) { return s.id !== "tumbes"; }).forEach(function (s) {
  L.circleMarker([s.lat, s.lon], { radius: 4, color: "#1e293b", weight: 1, fillColor: "#ffffff", fillOpacity: 1 })
    .addTo(mapaRadar).bindTooltip(s.nombre);
});

const grupoModelo = L.layerGroup().addTo(mapaRadar);
const puntosCuadricula = [];
let tiemposModelo = [];
let lluviaModelo = [];      // lluviaModelo[punto][hora]
let inicioModelo = 0;
let maxPorHora = [];
let timerModelo = null;
let grafRegion = null;

// Cuadrícula de 11 x 9 puntos sobre el departamento de Piura
for (let i = 0; i < 11; i++) {
  for (let j = 0; j < 9; j++) {
    puntosCuadricula.push({ lat: -4.0 - i * 0.23, lon: -81.3 + j * 0.25 });
  }
}

function colorLluvia(mm) {
  if (mm < 0.1) return null;
  if (mm < 0.5) return "#9ecae1";
  if (mm < 2) return "#3182bd";
  if (mm < 5) return "#f2c200";
  if (mm < 10) return "#f28c00";
  return "#d62828";
}

// Leyenda del mapa de lluvia
const leyendaLluvia = L.control({ position: "bottomright" });
leyendaLluvia.onAdd = function () {
  const div = L.DomUtil.create("div", "leyenda");
  div.innerHTML = "<b>Lluvia (mm/h)</b><br>" +
    '<i style="background:#9ecae1"></i>0.1 – 0.5 ligera<br>' +
    '<i style="background:#3182bd"></i>0.5 – 2 moderada<br>' +
    '<i style="background:#f2c200"></i>2 – 5 fuerte<br>' +
    '<i style="background:#f28c00"></i>5 – 10 muy fuerte<br>' +
    '<i style="background:#d62828"></i>más de 10 intensa';
  return div;
};
leyendaLluvia.addTo(mapaRadar);

// Ciudad de Piura más cercana a un punto
function sectorCercano(lat, lon) {
  let mejor = null, dmin = Infinity;
  SECTORES.filter(function (s) { return s.id !== "tumbes"; }).forEach(function (s) {
    const d = Math.pow(s.lat - lat, 2) + Math.pow(s.lon - lon, 2);
    if (d < dmin) { dmin = d; mejor = s; }
  });
  return mejor;
}

function pintarCuadricula(hora) {
  grupoModelo.clearLayers();
  const idx = inicioModelo + hora;
  let conLluvia = 0;
  let fuerte = { mm: 0, p: null };

  puntosCuadricula.forEach(function (p, k) {
    const mm = (lluviaModelo[k] && lluviaModelo[k][idx]) || 0;
    const color = colorLluvia(mm);
    if (!color) return;
    conLluvia++;
    if (mm > fuerte.mm) fuerte = { mm: mm, p: p };
    L.circle([p.lat, p.lon], {
      radius: 15000, stroke: false, fillColor: color, fillOpacity: 0.6,
      className: "celda-lluvia"
    }).addTo(grupoModelo).bindTooltip(mm.toFixed(1) + " mm/h");
  });

  const t = tiemposModelo[idx];
  document.getElementById("horaTxt").textContent = t ? etiquetaHora(t) : "–";

  const resumen = document.getElementById("resumenLluvia");
  if (conLluvia === 0) {
    resumen.textContent = "☀️ Sin lluvia prevista en la región de Piura a esta hora (según el modelo).";
  } else {
    const cerca = sectorCercano(fuerte.p.lat, fuerte.p.lon);
    resumen.textContent = "🌧️ " + conLluvia + " de " + puntosCuadricula.length +
      " zonas con lluvia. Mayor intensidad: " + fuerte.mm.toFixed(1) +
      " mm/h, cerca de " + cerca.nombre + ".";
  }
  resaltarHora(hora);
}

function setHora(h) {
  document.getElementById("horaSlider").value = h;
  pintarCuadricula(h);
}

// Gráfico de barras: lluvia máxima de la región en cada hora
function dibujarGrafRegion() {
  if (typeof Chart === "undefined") return;
  const etiquetas = [];
  for (let h = 0; h < HORAS_MODELO; h++) etiquetas.push(etiquetaHora(tiemposModelo[inicioModelo + h]));
  if (grafRegion) grafRegion.destroy();
  grafRegion = new Chart(document.getElementById("grafRegion"), {
    type: "bar",
    data: { labels: etiquetas, datasets: [{ label: "Lluvia máxima (mm/h)", data: maxPorHora, backgroundColor: [] }] },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { x: { ticks: { maxTicksLimit: 10 } }, y: { beginAtZero: true, title: { display: true, text: "mm/h" } } },
      onClick: function (evt, elementos) {
        if (elementos.length > 0) setHora(elementos[0].index);
      }
    }
  });
  resaltarHora(Number(document.getElementById("horaSlider").value));
}

function resaltarHora(hora) {
  if (!grafRegion) return;
  grafRegion.data.datasets[0].backgroundColor = maxPorHora.map(function (mm, i) {
    if (i === hora) return "#0b3d6e";
    return colorLluvia(mm) || "#cbd5e1";
  });
  grafRegion.update("none");
}

function notaModelo() {
  document.getElementById("radarNota").textContent =
    "Estimación de modelo (Open-Meteo) sobre una cuadrícula de unos 25 km: muestra zonas generales " +
    "con lluvia, no calles. Es un pronóstico, no una medición. Para avisos oficiales consulta SENAMHI. " +
    "Actualizado: " + new Date().toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" }) + ".";
}

async function cargarModelo() {
  const nota = document.getElementById("radarNota");
  nota.textContent = "Cargando pronóstico por horas…";
  try {
    const lats = puntosCuadricula.map(function (p) { return p.lat.toFixed(2); }).join(",");
    const lons = puntosCuadricula.map(function (p) { return p.lon.toFixed(2); }).join(",");
    const url = "https://api.open-meteo.com/v1/forecast?latitude=" + lats +
      "&longitude=" + lons + "&hourly=precipitation&timezone=America%2FLima&forecast_days=3";
    const r = await fetch(url, { cache: "no-store" });
    if (!r.ok) throw new Error("Error " + r.status);
    const d = await r.json();
    const lista = Array.isArray(d) ? d : [d];
    tiemposModelo = lista[0].hourly.time;
    lluviaModelo = lista.map(function (x) { return x.hourly.precipitation; });
    inicioModelo = Math.max(0, tiemposModelo.indexOf(claveHoraLima()));

    maxPorHora = [];
    for (let h = 0; h < HORAS_MODELO; h++) {
      let m = 0;
      lluviaModelo.forEach(function (serie) {
        const v = serie[inicioModelo + h] || 0;
        if (v > m) m = v;
      });
      maxPorHora.push(Number(m.toFixed(2)));
    }
    calcularPico();

    document.getElementById("horaSlider").value = 0;
    dibujarGrafRegion();
    pintarCuadricula(0);
    notaModelo();
  } catch (e) {
    console.error(e);
    nota.textContent = "No se pudo cargar el pronóstico por horas. Revisa tu conexión.";
  }
}

document.getElementById("horaSlider").oninput = function (e) {
  pintarCuadricula(Number(e.target.value));
};

document.getElementById("btnPlay").onclick = function () {
  const boton = document.getElementById("btnPlay");
  if (timerModelo) {
    clearInterval(timerModelo);
    timerModelo = null;
    boton.textContent = "▶ Reproducir";
    return;
  }
  boton.textContent = "⏸ Pausar";
  timerModelo = setInterval(function () {
    let h = Number(document.getElementById("horaSlider").value) + 1;
    if (h >= HORAS_MODELO) h = 0;
    setHora(h);
  }, 600);
};

// ----- Cambiar entre pronóstico por horas y Windy -----
document.getElementById("capaLluvia").onchange = function (e) {
  const modo = e.target.value;
  const esWindy = (modo === "windy");

  if (timerModelo) {
    clearInterval(timerModelo);
    timerModelo = null;
    document.getElementById("btnPlay").textContent = "▶ Reproducir";
  }

  document.getElementById("mapaRadar").hidden = esWindy;
  document.getElementById("resumenLluvia").hidden = esWindy;
  document.getElementById("boxGrafRegion").hidden = esWindy;
  document.getElementById("boxModelo").hidden = esWindy;
  document.getElementById("windyBox").hidden = !esWindy;

  if (esWindy) {
    const caja = document.getElementById("windyBox");
    if (!caja.innerHTML) {
      caja.innerHTML = '<iframe width="100%" height="480" ' +
        'style="border:0;border-radius:12px;margin-top:10px" loading="lazy" ' +
        'src="https://embed.windy.com/embed2.html?lat=-5.19&lon=-80.63&zoom=8&level=surface' +
        '&overlay=radar&product=radar&menu=&message=true&marker=true&calendar=now&type=map' +
        '&location=coordinates&metricWind=km%2Fh&metricTemp=%C2%B0C&radarRange=-1"></iframe>';
    }
    document.getElementById("radarNota").innerHTML =
      "Vista externa de Windy (necesita internet). Dentro del mapa puedes cambiar entre radar, " +
      "satélite y lluvia. Para avisos oficiales: " +
      '<a href="https://www.senamhi.gob.pe" target="_blank">SENAMHI</a>.';
  } else {
    mapaRadar.invalidateSize();
    mapaRadar.fitBounds(LIM_PIURA);
    notaModelo();
  }
};

setTimeout(function () { mapaRadar.invalidateSize(); mapaRadar.fitBounds(LIM_PIURA); }, 600);
cargarModelo();

// ============================================================
// 3) CALLES INUNDABLES DE PIURA (INDECI-OEA, mapa de 2008)
// ============================================================
// La imagen inundacion_piura.png se creó a partir del mapa de peligros del PDF.
const LIM_INUND = [[-5.2521, -80.7162], [-5.1363, -80.5527]];
const capaInund = L.imageOverlay("inundacion_piura.png", LIM_INUND, { opacity: 0.6 });

// Coordenadas UTM zona 17S del recuadro de la imagen (para consultar un punto)
const UTM_E0 = 531444.88, UTM_E1 = 549570.87, UTM_N0 = 9419460.63, UTM_N1 = 9432255.91;

function latLonAUtm(lat, lon) {
  const a = 6378137, f = 1 / 298.257223563, k0 = 0.9996;
  const e2 = f * (2 - f), ep2 = e2 / (1 - e2);
  const fi = lat * Math.PI / 180;
  const lam = (lon + 81) * Math.PI / 180;
  const s = Math.sin(fi), c = Math.cos(fi), t = Math.tan(fi);
  const N = a / Math.sqrt(1 - e2 * s * s);
  const T = t * t, C = ep2 * c * c, A = c * lam;
  const M = a * ((1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * Math.pow(e2, 3) / 256) * fi
    - (3 * e2 / 8 + 3 * e2 * e2 / 32 + 45 * Math.pow(e2, 3) / 1024) * Math.sin(2 * fi)
    + (15 * e2 * e2 / 256 + 45 * Math.pow(e2, 3) / 1024) * Math.sin(4 * fi)
    - (35 * Math.pow(e2, 3) / 3072) * Math.sin(6 * fi));
  const E = 500000 + k0 * N * (A + (1 - T + C) * Math.pow(A, 3) / 6
    + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * Math.pow(A, 5) / 120);
  const Nn = 10000000 + k0 * (M + N * t * (A * A / 2
    + (5 - T + 9 * C + 4 * C * C) * Math.pow(A, 4) / 24
    + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * Math.pow(A, 6) / 720));
  return [E, Nn];
}

// Cargamos la imagen en un canvas para poder leer el color de cualquier punto
let ctxInund = null;
let imgInund = new Image();
imgInund.onload = function () {
  const cv = document.createElement("canvas");
  cv.width = imgInund.width;
  cv.height = imgInund.height;
  ctxInund = cv.getContext("2d", { willReadFrequently: true });
  ctxInund.drawImage(imgInund, 0, 0);
};
imgInund.src = "inundacion_piura.png";

// Devuelve "profunda", "superficial", "ninguna", "fuera" o "error"
function clasificarPunto(lat, lon) {
  if (!ctxInund) return "error";
  const u = latLonAUtm(lat, lon);
  const px = Math.round((u[0] - UTM_E0) / (UTM_E1 - UTM_E0) * imgInund.width);
  const py = Math.round((UTM_N1 - u[1]) / (UTM_N1 - UTM_N0) * imgInund.height);
  if (px < 0 || py < 0 || px >= imgInund.width || py >= imgInund.height) return "fuera";
  try {
    const x0 = Math.max(0, px - 2), y0 = Math.max(0, py - 2);
    const datos = ctxInund.getImageData(x0, y0, 5, 5).data;
    let hayProfunda = false, haySuperficial = false;
    for (let i = 0; i < datos.length; i += 4) {
      if (datos[i + 3] > 200 && datos[i + 2] > 200) {
        if (datos[i + 1] < 150) hayProfunda = true; else haySuperficial = true;
      }
    }
    if (hayProfunda) return "profunda";
    if (haySuperficial) return "superficial";
    return "ninguna";
  } catch (e) {
    return "error";
  }
}

const MENSAJES_INUND = {
  "profunda": "<b style='color:#0050ff'>Zona de inundación PROFUNDA.</b><br>Según el mapa, se inunda con lluvias leves a intensas y su drenaje es difícil.",
  "superficial": "<b style='color:#00a5b5'>Zona de inundación SUPERFICIAL.</b><br>Según el mapa, se inunda levemente con lluvias intensas y su drenaje es fácil a moderado.",
  "ninguna": "Este punto no está marcado como zona inundable en el mapa de 2008.<br><small>Eso no garantiza que no pueda inundarse.</small>",
  "error": "No se pudo leer el mapa. Abre la página con Live Server o desde GitHub Pages (no con doble clic).",
  "fuera": ""
};

// Leyenda de la capa
const leyendaInund = L.control({ position: "bottomleft" });
leyendaInund.onAdd = function () {
  const div = L.DomUtil.create("div", "leyenda");
  div.innerHTML = "<b>Inundación en Piura</b><br>" +
    '<i style="background:#0050ff"></i>Profunda<br>' +
    '<i style="background:#00d7e6"></i>Superficial<br>' +
    "<small>INDECI-OEA, 2008</small>";
  return div;
};

// Casilla y botón dentro de la tarjeta de controles
document.querySelector(".controles").insertAdjacentHTML("beforeend",
  '<label><input type="checkbox" id="chkInund"> Calles inundables de Piura (INDECI-OEA)</label>' +
  '<button id="btnIrPiura">🔎 Ver ciudad de Piura</button>');

document.getElementById("chkInund").onchange = function (e) {
  if (e.target.checked) {
    capaInund.addTo(mapa);
    capaInund.bringToBack();
    leyendaInund.addTo(mapa);
    mapa.fitBounds(LIM_INUND);
  } else {
    mapa.removeLayer(capaInund);
    mapa.removeControl(leyendaInund);
  }
};

document.getElementById("btnIrPiura").onclick = function () {
  document.getElementById("chkInund").checked = true;
  document.getElementById("chkInund").onchange({ target: { checked: true } });
};

// Al hacer clic en el mapa con la capa activa, dice si ese punto es inundable
mapa.on("click", function (e) {
  if (!mapa.hasLayer(capaInund)) return;
  const clase = clasificarPunto(e.latlng.lat, e.latlng.lng);
  if (clase === "fuera") return;
  L.popup().setLatLng(e.latlng).setContent(MENSAJES_INUND[clase]).openOn(mapa);
});


// ============================================================
// 4) INDICACIONES, RECOMENDACIONES Y TÍTULO DEL PRIMER MAPA
// ============================================================

// ----- Título y explicación del primer mapa -----
document.getElementById("mapa").parentNode.insertAdjacentHTML("afterbegin",
  '<h3>🗺️ ¿Qué zonas están más expuestas a inundaciones?</h3>' +
  '<p class="descr">Cada mancha de color indica qué tan expuesto está un sector, según la lluvia prevista, ' +
  'el terreno, la cercanía a ríos y los antecedentes. Haz clic en una zona para ver por qué. ' +
  'Activa <b>"Calles inundables de Piura"</b> arriba para ver qué calles se inundan.</p>');

// ----- Recomendaciones según el pronóstico -----
function dibujarRecom(s) {
  const caja = document.getElementById("recom");
  if (!caja || !datosPron) return;
  const h = datosPron.hourly;
  const ini = Math.max(0, h.time.indexOf(claveHoraLima()));
  const prob = h.precipitation_probability.slice(ini, ini + 24).map(function (v) { return v || 0; });
  const mm = h.precipitation.slice(ini, ini + 24).map(function (v) { return v || 0; });
  const viento = h.wind_speed_10m.slice(ini, ini + 24);
  const temps = h.temperature_2m.slice(ini, ini + 24);

  const maxProb = Math.max.apply(null, prob);
  const sumMm = mm.reduce(function (a, b) { return a + b; }, 0);
  const maxViento = Math.max.apply(null, viento);
  const maxTemp = Math.max.apply(null, temps);
  const horaPicoProb = etiquetaHora(h.time[ini + prob.indexOf(maxProb)]);
  const e = evaluar(s);

  const items = [];
  if (maxProb >= 60 || sumMm >= 2) {
    items.push(["☂️", "Lleva paraguas o impermeable. Mayor probabilidad de lluvia: " + horaPicoProb + " (" + maxProb + "%)."]);
  } else if (maxProb >= 30) {
    items.push(["🌦️", "Puede llover: lleva un paraguas pequeño por si acaso."]);
  } else {
    items.push(["☀️", "Poca probabilidad de lluvia en las próximas 24 horas: no necesitas paraguas."]);
  }
  if (sumMm >= 5) {
    items.push(["🚫", "Evita caminar o estacionar cerca de ríos, quebradas y zonas bajas: las calles pueden acumular agua."]);
  }
  if (sumMm >= 15) {
    items.push(["🎒", "No cruces calles inundadas ni quebradas, aunque parezcan poco profundas. Ten lista una mochila con documentos, linterna, agua y botiquín."]);
  }
  if ((e.nivel === "Alto" || e.nivel === "Muy alto") && sumMm >= 2) {
    items.push(["🏠", s.nombre + " tiene exposición " + e.nivel.toUpperCase() + " en este sistema: conoce tu ruta de evacuación y las zonas altas más cercanas."]);
  }
  if (maxTemp >= 32) {
    items.push(["🧴", "Calor de hasta " + Math.round(maxTemp) + " °C: usa protector solar y toma agua."]);
  }
  if (maxViento >= 30) {
    items.push(["💨", "Viento de hasta " + Math.round(maxViento) + " km/h: cuidado con objetos sueltos y techos."]);
  }
  consejosClima(datosPron.current.weather_code).forEach(function (it) { items.push(it); });
  items.push(["📢", "Revisa los avisos oficiales de SENAMHI e INDECI. Estas recomendaciones son orientativas."]);

  let html = "<h4>Recomendaciones para las próximas 24 horas en " + s.nombre + "</h4>" +
    '<p class="nota" style="margin:0 0 8px">Ahora: <b>' + iconoClima(datosPron.current.weather_code) + " " +
    descClima(datosPron.current.weather_code) + '</b> · Acumulado previsto: <b>' + sumMm.toFixed(1) +
    " mm</b> · Probabilidad máxima: <b>" + maxProb + "%</b></p>";
  items.forEach(function (it) {
    html += '<div class="rec"><span class="rec-ico">' + it[0] + "</span><span>" + it[1] + "</span></div>";
  });
  caja.innerHTML = html;
}

// ----- Pico de lluvia de las próximas 48 horas -----
let horaPico = 0;
function calcularPico() {
  let mejorH = 0, mejorV = 0;
  maxPorHora.forEach(function (v, i) { if (v > mejorV) { mejorV = v; mejorH = i; } });
  horaPico = mejorH;
  const el = document.getElementById("guiaPico");
  if (!el) return;
  if (mejorV < 0.1) {
    el.textContent = "Según el modelo, no se espera lluvia significativa en la región de Piura durante las próximas 48 horas.";
    return;
  }
  let mmMax = 0, pt = null;
  puntosCuadricula.forEach(function (p, k) {
    const v = (lluviaModelo[k] && lluviaModelo[k][inicioModelo + mejorH]) || 0;
    if (v > mmMax) { mmMax = v; pt = p; }
  });
  const cerca = sectorCercano(pt.lat, pt.lon);
  el.textContent = "Pico de lluvia previsto en las próximas 48 horas: " + mmMax.toFixed(1) +
    " mm/h cerca de " + cerca.nombre + ", " + etiquetaHora(tiemposModelo[inicioModelo + mejorH]) + ".";
}

// ----- Tarjeta "¿Qué quieres ver?" -----
document.getElementById("estado").insertAdjacentHTML("afterend",
  '<div class="tarjeta guia"><h3>👋 ¿Qué quieres ver?</h3>' +
  '<div class="guia-botones">' +
    '<button class="guia-btn" id="gVuln"><b>🗺️ ¿Qué zonas son más vulnerables?</b><small>Mapa de exposición por sector</small></button>' +
    '<button class="guia-btn" id="gInund"><b>🌊 ¿Qué calles se pueden inundar?</b><small>Zonas inundables de la ciudad de Piura</small></button>' +
    '<button class="guia-btn" id="gLluvia"><b>🌧️ ¿Dónde está lloviendo ahora?</b><small>Mapa de lluvia por horas</small></button>' +
    '<button class="guia-btn" id="gPico"><b>⏱️ ¿Cuándo y dónde llueve más?</b><small>Pico de lluvia de las próximas 48 h</small></button>' +
    '<button class="guia-btn" id="gUbic"><b>📍 ¿Va a llover cerca de mí?</b><small>Aviso según tu ubicación</small></button>' +
    '<button class="guia-btn" id="gRecom"><b>☂️ ¿Qué me recomiendan hoy?</b><small>Paraguas, precauciones y más</small></button>' +
  '</div><p class="nota" id="guiaPico">Calculando el pico de lluvia…</p></div>');

function irA(elemento) {
  elemento.scrollIntoView({ behavior: "smooth", block: "start" });
}

document.getElementById("gVuln").onclick = function () {
  mapa.fitBounds(todosLosPuntos, { padding: [30, 30] });
  irA(document.querySelector(".cuadricula"));
};

document.getElementById("gInund").onclick = function () {
  const chk = document.getElementById("chkInund");
  if (!chk.checked) {
    chk.checked = true;
    chk.onchange({ target: chk });
  }
  irA(document.querySelector(".cuadricula"));
  setTimeout(function () {
    L.popup().setLatLng([-5.1945, -80.6328])
      .setContent("Haz clic en cualquier punto del mapa para saber si esa zona es inundable.")
      .openOn(mapa);
  }, 900);
};

function mostrarMapaLluvia() {
  const sel = document.getElementById("capaLluvia");
  if (sel.value !== "modelo") {
    sel.value = "modelo";
    sel.onchange({ target: sel });
  }
  irA(document.getElementById("cardRadar"));
}

document.getElementById("gLluvia").onclick = function () {
  mostrarMapaLluvia();
  setHora(0);
};

document.getElementById("gPico").onclick = function () {
  mostrarMapaLluvia();
  setHora(horaPico);
};

document.getElementById("gRecom").onclick = function () {
  irA(document.getElementById("cardPron"));
};


// ============================================================
// 5) AVISO SEGÚN TU UBICACIÓN, ESTADO DE LLUVIA POR CIUDAD Y
//    RECOMENDACIONES SEGÚN EL CLIMA
// ============================================================

function esLluvia(code) {
  return (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95;
}

function descClima(code) {
  if (code === 0) return "Despejado";
  if (code === 1) return "Mayormente despejado";
  if (code === 2) return "Parcialmente nublado";
  if (code === 3) return "Nublado";
  if (code === 45 || code === 48) return "Neblina";
  if (code >= 51 && code <= 57) return "Llovizna";
  if (code >= 61 && code <= 67) return "Lluvia";
  if (code >= 80 && code <= 82) return "Chubascos";
  if (code >= 95) return "Tormenta eléctrica";
  return "Variable";
}

// Consejos según el tipo de clima
function consejosClima(code) {
  if (code === 0 || code === 1) {
    return [["☀️", "Cielo despejado: evita el sol directo entre las 10 AM y las 4 PM, usa gorra o sombrero y bebe agua."]];
  }
  if (code === 2 || code === 3) {
    return [["⛅", "Cielo con nubes: buen momento para salir, pero revisa la probabilidad de lluvia. La radiación solar puede ser alta aunque esté nublado."]];
  }
  if (code === 45 || code === 48) {
    return [["🌫️", "Neblina: si manejas, usa luces bajas y reduce la velocidad."]];
  }
  if (code >= 51 && code <= 57) {
    return [["🌦️", "Llovizna: lleva un paraguas ligero y ten cuidado con los pisos resbalosos."]];
  }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return [["🌧️", "Está lloviendo: usa impermeable, maneja despacio y evita las zonas con agua acumulada."]];
  }
  if (code >= 95) {
    return [["⛈️", "Tormenta eléctrica: busca refugio en un lugar cerrado, aléjate de árboles, postes y ríos, y evita usar aparatos conectados a la corriente."]];
  }
  return [];
}

// Dice si llueve ahora o si lloverá en las próximas 6 horas
function evaluarLluvia(c, h, ini) {
  const ahora = (c.precipitation >= 0.1) || esLluvia(c.weather_code);
  let proxima = null, maxProb = 0, suma = 0;
  for (let k = 1; k <= 6; k++) {
    const mm = h.precipitation[ini + k] || 0;
    const p = h.precipitation_probability[ini + k] || 0;
    suma += mm;
    if (p > maxProb) maxProb = p;
    if (!proxima && (mm >= 0.2 || p >= 60)) proxima = { hora: h.time[ini + k], mm: mm, prob: p };
  }
  let tipo = "nada";
  if (ahora) tipo = "ahora"; else if (proxima) tipo = "pronto";
  const fuerte = (c.precipitation >= 5) || (c.weather_code >= 95);
  return { tipo: tipo, proxima: proxima, maxProb: maxProb, suma: suma, fuerte: fuerte };
}

function distKm(lat1, lon1, lat2, lon2) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad, dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.asin(Math.sqrt(a));
}

// ----- Insertar las tarjetas nuevas debajo de "¿Qué quieres ver?" -----
document.querySelector(".guia").insertAdjacentHTML("afterend",
  '<div class="tarjeta aviso-ubic" id="avisoUbic" hidden></div>' +
  '<div class="tarjeta" id="cardSitios">' +
    '<h3>📍 ¿Está lloviendo en tu ciudad?</h3>' +
    '<p class="descr">Estado de lluvia ahora y en las próximas 6 horas en cada ciudad monitoreada. ' +
    'Haz clic en una ciudad para ver su detalle.</p>' +
    '<p class="resumen" id="sitiosResumen">Cargando…</p>' +
    '<div class="sitios" id="sitios"></div>' +
  '</div>');

// ----- Estado de lluvia por ciudad (incluye Tambogrande) -----
async function cargarEstadoSitios() {
  const caja = document.getElementById("sitios");
  try {
    const lats = SECTORES.map(function (x) { return x.lat; }).join(",");
    const lons = SECTORES.map(function (x) { return x.lon; }).join(",");
    const url = "https://api.open-meteo.com/v1/forecast?latitude=" + lats + "&longitude=" + lons +
      "&current=temperature_2m,precipitation,weather_code" +
      "&hourly=precipitation,precipitation_probability&timezone=America%2FLima&forecast_days=2";
    const r = await fetch(url, { cache: "no-store" });
    if (!r.ok) throw new Error("Error " + r.status);
    const d = await r.json();
    const lista = Array.isArray(d) ? d : [d];
    const ini = Math.max(0, lista[0].hourly.time.indexOf(claveHoraLima()));

    const filas = SECTORES.map(function (sec, i) {
      return { s: sec, c: lista[i].current, ev: evaluarLluvia(lista[i].current, lista[i].hourly, ini) };
    });
    const orden = { ahora: 0, pronto: 1, nada: 2 };
    filas.sort(function (a, b) { return orden[a.ev.tipo] - orden[b.ev.tipo]; });

    let nAhora = 0, nPronto = 0, html = "";
    filas.forEach(function (f) {
      let texto, clase;
      if (f.ev.tipo === "ahora") {
        nAhora++; clase = "st-ahora";
        texto = f.ev.fuerte ? "🌧️ Lluvia fuerte ahora" : "🌧️ Lloviendo ahora";
      } else if (f.ev.tipo === "pronto") {
        nPronto++; clase = "st-pronto";
        texto = "☔ Lloverá cerca de las " + horaAmPm(f.ev.proxima.hora) + " (" + f.ev.proxima.prob + "%)";
      } else {
        clase = "st-nada";
        texto = "☀️ Sin lluvia en las próximas 6 h";
      }
      html += '<div class="sitio ' + clase + '" data-id="' + f.s.id + '">' +
        "<b>" + f.s.nombre + "</b>" +
        "<span>" + iconoClima(f.c.weather_code) + " " + descClima(f.c.weather_code) + " · " +
        Math.round(f.c.temperature_2m) + " °C</span>" +
        '<span class="st">' + texto + "</span></div>";
    });
    caja.innerHTML = html;
    document.getElementById("sitiosResumen").textContent =
      "🌧️ " + nAhora + " de " + SECTORES.length + " ciudades con lluvia ahora · ☔ " + nPronto +
      " con lluvia prevista en las próximas 6 horas · Actualizado " +
      new Date().toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" });

    caja.querySelectorAll(".sitio").forEach(function (el) {
      el.onclick = function () {
        const sec = SECTORES.find(function (x) { return x.id === el.getAttribute("data-id"); });
        mostrarDetalle(sec);
        mapa.flyTo([sec.lat, sec.lon], 10);
        irA(document.querySelector(".cuadricula"));
      };
    });
  } catch (e) {
    console.error(e);
    document.getElementById("sitiosResumen").textContent =
      "No se pudo cargar el estado de lluvia. Revisa tu conexión.";
  }
}

// ----- Aviso según tu ubicación -----
let ubicUsuario = null;
let marcadorUsuario = null;

async function cargarAvisoUbic() {
  if (!ubicUsuario) return;
  const caja = document.getElementById("avisoUbic");
  caja.hidden = false;
  try {
    const url = "https://api.open-meteo.com/v1/forecast?latitude=" + ubicUsuario.lat +
      "&longitude=" + ubicUsuario.lon +
      "&current=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,weather_code" +
      "&hourly=precipitation,precipitation_probability&timezone=America%2FLima&forecast_days=2";
    const r = await fetch(url, { cache: "no-store" });
    if (!r.ok) throw new Error("Error " + r.status);
    const d = await r.json();
    const c = d.current;
    const ini = Math.max(0, d.hourly.time.indexOf(claveHoraLima()));
    const ev = evaluarLluvia(c, d.hourly, ini);

    // Sector monitoreado más cercano y su nivel de exposición
    let cerca = SECTORES[0], dmin = Infinity;
    SECTORES.forEach(function (sec) {
      const dd = distKm(ubicUsuario.lat, ubicUsuario.lon, sec.lat, sec.lon);
      if (dd < dmin) { dmin = dd; cerca = sec; }
    });
    const nivel = evaluar(cerca).nivel;
    const expuesto = (nivel === "Alto" || nivel === "Muy alto");

    // ¿Está en zona inundable de la ciudad de Piura?
    const zona = clasificarPunto(ubicUsuario.lat, ubicUsuario.lon);

    let titulo, color, resumen;
    if (ev.tipo === "ahora") {
      titulo = ev.fuerte ? "🌧️ Está lloviendo fuerte cerca de ti" : "🌧️ Está lloviendo cerca de ti";
      color = ev.fuerte ? "av-rojo" : "av-azul";
      resumen = "Según el modelo, ahora hay lluvia en tu ubicación (" + c.precipitation + " mm en la última hora).";
    } else if (ev.tipo === "pronto") {
      titulo = "☔ Va a llover pronto cerca de ti";
      color = "av-naranja";
      resumen = "Se espera lluvia alrededor de las " + horaAmPm(ev.proxima.hora) +
        " (probabilidad " + ev.proxima.prob + "%).";
    } else {
      titulo = "✅ No se espera lluvia cerca de ti en las próximas 6 horas";
      color = "av-verde";
      resumen = "Probabilidad máxima de lluvia en las próximas 6 horas: " + ev.maxProb + "%.";
    }

    const items = [];
    if (ev.tipo === "ahora") {
      items.push(["☂️", "Usa paraguas o impermeable y evita mojarte."]);
      items.push(["🚫", "Evita ríos, quebradas y zonas bajas; no cruces calles inundadas."]);
    } else if (ev.tipo === "pronto") {
      items.push(["☂️", "Lleva paraguas o impermeable."]);
      items.push(["⏰", "Si puedes, termina tus actividades al aire libre antes de las " + horaAmPm(ev.proxima.hora) + "."]);
      items.push(["🧹", "Revisa que canaletas y desagües cercanos estén libres."]);
    } else {
      items.push(["👍", "No necesitas paraguas por ahora, pero el clima puede cambiar: revisa de nuevo más tarde."]);
    }
    if (expuesto && ev.tipo !== "nada") {
      items.push(["🏠", "Tu sector cercano (" + cerca.nombre + ") tiene exposición " + nivel.toUpperCase() + ": conoce tu ruta de evacuación y las zonas altas cercanas."]);
    }
    if (zona === "profunda" && ev.tipo !== "nada") {
      items.push(["🌊", "Estás en una zona marcada como inundable PROFUNDA (mapa INDECI-OEA 2008): pon tus pertenencias en alto y ubica una ruta hacia zonas altas."]);
    } else if (zona === "superficial" && ev.tipo !== "nada") {
      items.push(["🌊", "Estás en una zona marcada como inundable SUPERFICIAL (mapa INDECI-OEA 2008): vigila el nivel del agua en la calle."]);
    }
    consejosClima(c.weather_code).forEach(function (it) { items.push(it); });
    items.push(["📢", "Revisa los avisos oficiales de SENAMHI e INDECI. Esto es una estimación de modelo, no una alerta oficial."]);

    let html = '<div class="av-barra ' + color + '"></div><div class="av-cuerpo">' +
      "<h3>" + titulo + "</h3>" +
      "<p><b>" + resumen + "</b></p>" +
      '<p class="nota" style="margin:0 0 10px">Ahora en tu ubicación: ' + iconoClima(c.weather_code) + " " +
      descClima(c.weather_code) + " · " + Math.round(c.temperature_2m) + " °C · Humedad " +
      c.relative_humidity_2m + "% · Viento " + c.wind_speed_10m + " km/h<br>" +
      "Sector monitoreado más cercano: " + cerca.nombre + " (a " + Math.round(dmin) + " km, exposición " + nivel + ")" +
      " · Actualizado " + new Date().toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" }) + "</p>";
    items.forEach(function (it) {
      html += '<div class="rec"><span class="rec-ico">' + it[0] + "</span><span>" + it[1] + "</span></div>";
    });
    html += '<p class="nota">Tu ubicación solo se usa en tu navegador y se envía a Open-Meteo para consultar el clima. ' +
      "Esta página no la guarda.</p></div>";
    caja.className = "tarjeta aviso-ubic";
    caja.innerHTML = html;
  } catch (e) {
    console.error(e);
    caja.innerHTML = '<div class="av-cuerpo"><p>No se pudo consultar el clima de tu ubicación. Revisa tu conexión.</p></div>';
  }
}

// Botón "Mi ubicación": lleva al sector más cercano y muestra el aviso
document.getElementById("btnUbic").onclick = function () {
  if (!navigator.geolocation) {
    alert("Tu navegador no permite geolocalización.");
    return;
  }
  const caja = document.getElementById("avisoUbic");
  caja.hidden = false;
  caja.innerHTML = '<div class="av-cuerpo"><p>Obteniendo tu ubicación…</p></div>';
  navigator.geolocation.getCurrentPosition(function (pos) {
    ubicUsuario = { lat: pos.coords.latitude, lon: pos.coords.longitude };
    if (marcadorUsuario) mapa.removeLayer(marcadorUsuario);
    marcadorUsuario = L.marker([ubicUsuario.lat, ubicUsuario.lon]).addTo(mapa).bindPopup("Estás aquí");

    let mejor = SECTORES[0], dmin = Infinity;
    SECTORES.forEach(function (sec) {
      const dd = distKm(ubicUsuario.lat, ubicUsuario.lon, sec.lat, sec.lon);
      if (dd < dmin) { dmin = dd; mejor = sec; }
    });
    mostrarDetalle(mejor);
    cargarAvisoUbic();
    irA(caja);
  }, function () {
    caja.innerHTML = '<div class="av-cuerpo"><p>No se pudo obtener tu ubicación. ' +
      "Revisa los permisos de ubicación del navegador e inténtalo de nuevo.</p></div>";
  }, { timeout: 15000 });
};

document.getElementById("gUbic").onclick = function () {
  document.getElementById("btnUbic").click();
};

// Que la actualización automática también refresque ciudades y tu ubicación
const actualizarTodoBase = actualizarTodo;
actualizarTodo = async function () {
  await actualizarTodoBase();
  cargarEstadoSitios();
  if (ubicUsuario) cargarAvisoUbic();
};
document.getElementById("btnActualizar").onclick = actualizarTodo;

cargarEstadoSitios();
