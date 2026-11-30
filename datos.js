// terreno: 3 = zona baja | rio: 3 = muy cerca de río/quebrada | hist: 3 = inundaciones frecuentes
// oficial: lluvia en mm/día del Aviso SENAMHI N°220 (7-8 junio 2026, vía CENEPRED)

const SECTORES = [
  { id: "piura",       nombre: "Piura (centro)",        lat: -5.1945, lon: -80.6328, terreno: 3, rio: 3, hist: 3, oficial: 6 },
  { id: "castilla",    nombre: "Castilla",              lat: -5.2000, lon: -80.6100, terreno: 3, rio: 3, hist: 2, oficial: 6 },
  { id: "veintiseis",  nombre: "Veintiséis de Octubre", lat: -5.1700, lon: -80.6600, terreno: 3, rio: 2, hist: 2, oficial: 6 },
  { id: "catacaos",    nombre: "Catacaos",              lat: -5.2650, lon: -80.6760, terreno: 3, rio: 3, hist: 3, oficial: 6 },
  { id: "sullana",     nombre: "Sullana",               lat: -4.9039, lon: -80.6853, terreno: 2, rio: 3, hist: 3, oficial: 6 },
  { id: "paita",       nombre: "Paita",                 lat: -5.0892, lon: -81.1144, terreno: 2, rio: 1, hist: 1, oficial: 6 },
  { id: "chulucanas",  nombre: "Chulucanas",            lat: -5.0965, lon: -80.1635, terreno: 2, rio: 2, hist: 2, oficial: 6 },
  { id: "lomas",       nombre: "Las Lomas",             lat: -4.6560, lon: -80.2420, terreno: 2, rio: 2, hist: 2, oficial: 6 },
  { id: "ayabaca",     nombre: "Ayabaca (sierra)",      lat: -4.6385, lon: -79.7155, terreno: 0, rio: 1, hist: 1, oficial: 12 },
  { id: "tumbes",      nombre: "Tumbes",                lat: -3.5669, lon: -80.4515, terreno: 3, rio: 3, hist: 3, oficial: 13 },
  { id: "tambogrande", nombre: "Tambogrande",           lat: -4.9306, lon: -80.3406, terreno: 2, rio: 2, hist: 2, oficial: 6 }
];

const COLORES = {
  "Bajo": "#2e9e4f",
  "Medio": "#f2c200",
  "Alto": "#f28c00",
  "Muy alto": "#d62828"
};
