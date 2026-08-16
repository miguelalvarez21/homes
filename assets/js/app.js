/**
 * Natural Homes HN — aplicación de una sola página (React sin build).
 *
 * Organización del archivo:
 *   1. Configuración e idiomas (CONFIG, DICT, t)
 *   2. Utilidades de búsqueda, precios, filtros y ubicaciones
 *   3. Componentes de interfaz reutilizables
 *   4. Páginas
 *   5. Enrutado (App) y arranque
 *
 * Los datos de las propiedades viven en assets/data/properties.js (window.PROPERTIES).
 */
(function () {
"use strict";

const { useState, useEffect, useMemo, useRef } = React;

/** Datos de contacto y ajustes que antes estaban repetidos por todo el archivo. */
const CONFIG = {
    siteUrl: "https://homes.naturallhn.com",
    whatsappPhone: "50487647340",
    phoneDisplay: "+504 8764-7340",
    email: "info@naturallhn.com",
    instagram: "https://www.instagram.com/naturalhomeshn/",
    // Formulario de contacto (Formspree). Cambiar aquí si se migra de servicio.
    formEndpoint: "https://formspree.io/f/mpqonaav",
    // Tipo de cambio aproximado usado solo para comparar precios en $ con precios en L
    // dentro de los filtros de presupuesto. Actualizar cuando cambie de forma notable.
    usdToHnl: 24.7,
    leafletJs: "assets/vendor/leaflet/leaflet.js",
    leafletCss: "assets/vendor/leaflet/leaflet.css"
};

/** Catálogo publicado (assets/data/properties.js), sin huecos ni entradas vacías. */
const PROPERTIES = (Array.isArray(window.PROPERTIES) ? window.PROPERTIES : []).filter(Boolean);

const DICT = {
    es: {
        nav_home: "Inicio", nav_properties: "Propiedades", nav_about: "Nosotros", nav_services: "Servicios", nav_testimonials: "Testimonios", nav_contact: "Contacto", nav_add_property: "Agrega tu propiedad",
        view_properties: "Ver Propiedades", real_estate_hn: "BIENES RAÍCES EN HONDURAS", hero_title_1: "Encuentra el hogar", hero_title_2: "donde tu vida florece",
        hero_desc: "Ofrecemos una selección curada de las propiedades más exclusivas en Honduras, desde casas vacacionales hasta apartamentos de lujo.",
        for_sale: "En Venta", for_rent: "Alquiler", type: "TIPO", location: "Ubicación", budget: "PRESUPUESTO", no_limit: "Sin límite", search: "Buscar",
        all: "Todos", all_zones: "Todas las zonas", any_price: "Cualquier precio", under_1m: "Menos de L 1,000,000", between_1_5m: "L 1M – L 5M", over_5m: "Más de L 5M",
        less_25k: "Hasta L 25,000", between_25_100k: "L 25,001 – L 100,000",
        whatsapp_consult: "Consultar por WhatsApp", see_phone: "Ver teléfono",
        similar_properties: "Propiedades similares", back: "Volver", description: "Descripción", features: "Características", total_m2: "Área", parking: "Parqueos", bedrooms: "Habitaciones", bathrooms: "Baños",
        newsletter: "NEWSLETTER", subscribe: "Suscribirme", your_email: "Tu correo electrónico", navigation: "NAVEGACIÓN", contact: "CONTACTO",
        sort_by: "Ordenar por", sort_default: "Más relevantes", alphabetical: "A–Z", price_low: "Precio: menor a mayor", price_high: "Precio: mayor a menor"
    },
    en: {
        nav_home: "Home", nav_properties: "Properties", nav_about: "About", nav_services: "Services", nav_testimonials: "Testimonials", nav_contact: "Contact", nav_add_property: "List your property",
        view_properties: "View Properties", real_estate_hn: "REAL ESTATE IN HONDURAS", hero_title_1: "Find the home", hero_title_2: "where your life flourishes",
        hero_desc: "We offer a curated selection of the most exclusive properties in Honduras, from vacation homes to luxury apartments.",
        for_sale: "For Sale", for_rent: "Rent", type: "TYPE", location: "Location", budget: "BUDGET", no_limit: "No limit", search: "Search",
        all: "All", all_zones: "All areas", any_price: "Any price", under_1m: "Under L 1,000,000", between_1_5m: "L 1M – L 5M", over_5m: "Over L 5M",
        less_25k: "Up to L 25,000", between_25_100k: "L 25,001 – L 100,000",
        whatsapp_consult: "Ask on WhatsApp", see_phone: "View phone",
        similar_properties: "Similar properties", back: "Back", description: "Description", features: "Features", total_m2: "Area", parking: "Parking", bedrooms: "Bedrooms", bathrooms: "Bathrooms",
        newsletter: "NEWSLETTER", subscribe: "Subscribe", your_email: "Your email", navigation: "NAVIGATION", contact: "CONTACT",
        sort_by: "Sort by", sort_default: "Most relevant", alphabetical: "A–Z", price_low: "Price: Low to High", price_high: "Price: High to Low"
    }
};
function detectLang() {
    const raw = (navigator.language || navigator.userLanguage || 'es').toLowerCase();
    return raw.startsWith('en') ? 'en' : 'es';
}
function t(lang, key) {
    return (DICT[lang] && DICT[lang][key]) || (DICT.es && DICT.es[key]) || key;
}
/** Minúsculas y sin tildes, para comparar textos escritos de cualquier forma. */
function normalizeText(value) {
    return String(value || "")
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .trim();
}

/** Escapa texto que se inserta como HTML (globos del mapa). */
function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, ch => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[ch]);
}
// === [BUSCADOR AMPLIO] Permite buscar por palabras separadas, plurales, abreviaturas y términos relacionados. ===
// Ejemplos: "casa piscina santa lucia", "apt tepeyac", "parking 2", "house pool".
const BROAD_SEARCH_SYNONYMS = {
    casa: ["house", "vivienda", "hogar"],
    house: ["casa", "vivienda", "hogar"],
    apartamento: ["apto", "apt", "apartment", "depa", "departamento", "monoambiente"],
    apto: ["apartamento", "apartment", "monoambiente"],
    apt: ["apartamento", "apartment", "monoambiente"],
    apartment: ["apartamento", "apto", "apt", "monoambiente"],
    terreno: ["lote", "land", "lot"],
    lote: ["terreno", "land", "lot"],
    land: ["terreno", "lote", "lot"],
    venta: ["vender", "sale", "sell", "en venta"],
    sale: ["venta", "vender", "en venta"],
    alquiler: ["renta", "rent", "lease", "arrendamiento"],
    renta: ["alquiler", "rent", "lease", "arrendamiento"],
    rent: ["alquiler", "renta", "lease"],
    habitacion: ["habitaciones", "dormitorio", "dormitorios", "cuarto", "cuartos", "bedroom", "bed", "beds", "hab"],
    habitaciones: ["habitacion", "dormitorio", "dormitorios", "cuarto", "cuartos", "bedroom", "bed", "beds", "hab"],
    dormitorio: ["habitacion", "habitaciones", "cuarto", "cuartos", "bedroom", "bed", "beds", "hab"],
    bedroom: ["habitacion", "habitaciones", "dormitorio", "dormitorios", "bed", "beds"],
    baño: ["banos", "bano", "bath", "bathroom", "bathrooms"],
    bano: ["banos", "bath", "bathroom", "bathrooms"],
    banos: ["bano", "bath", "bathroom", "bathrooms"],
    bath: ["bano", "banos", "bathroom", "bathrooms"],
    parqueo: ["parqueos", "parking", "garaje", "garage", "estacionamiento", "estacionamientos"],
    parqueos: ["parqueo", "parking", "garaje", "garage", "estacionamiento", "estacionamientos"],
    parking: ["parqueo", "parqueos", "garaje", "garage", "estacionamiento", "estacionamientos"],
    garaje: ["garage", "parking", "parqueo", "estacionamiento"],
    piscina: ["pool", "alberca"],
    pool: ["piscina", "alberca"],
    terraza: ["terrace", "balcon", "balcony"],
    terrace: ["terraza", "balcon", "balcony"],
    seguridad: ["security", "circuito", "cerrado", "vigilancia"],
    security: ["seguridad", "circuito", "cerrado", "vigilancia"],
    oficina: ["office", "clinica", "consultorio"],
    office: ["oficina", "clinica", "consultorio"],
    local: ["comercial", "retail", "tienda", "store"],
    bodega: ["warehouse", "almacen", "storage"],
    warehouse: ["bodega", "almacen", "storage"]
};
function getBroadSearchTerms(query) {
    const stopWords = new Set([
        "de", "del", "la", "las", "el", "los", "en", "con", "para", "por", "y", "o", "un", "una", "unos", "unas",
        "the", "a", "an", "in", "with", "for", "and", "or", "of", "to"
    ]);
    return normalizeText(query)
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .map(term => term.trim())
        .filter(term => term.length > 1 && !stopWords.has(term));
}
function getPluralAndSingularVariants(term) {
    const variants = new Set([term]);
    if (term.endsWith("es") && term.length > 4)
        variants.add(term.slice(0, -2));
    if (term.endsWith("s") && term.length > 3)
        variants.add(term.slice(0, -1));
    variants.add(`${term}s`);
    variants.add(`${term}es`);
    return [...variants];
}
function expandBroadSearchTerm(term) {
    const variants = new Set(getPluralAndSingularVariants(term));
    const synonyms = BROAD_SEARCH_SYNONYMS[term] || [];
    synonyms.forEach(value => {
        getPluralAndSingularVariants(normalizeText(value)).forEach(v => variants.add(v));
    });
    return [...variants].filter(Boolean);
}
function termMatchesBroadSearch(term, haystack, haystackWords) {
    const candidates = expandBroadSearchTerm(term);
    return candidates.some(candidate => {
        if (haystack.includes(candidate))
            return true;
        if (candidate.length < 4)
            return false;
        return haystackWords.some(word => word.length >= 4 && (word.includes(candidate) || candidate.includes(word)));
    });
}
function propertyMatchesBroadKeywordSearch(property, keyword) {
    const terms = getBroadSearchTerms(keyword);
    if (!terms.length)
        return true;
    const haystack = normalizeText(`
    ${property.title || ""}
    ${property.description || ""}
    ${(property.features || []).join(" ")}
    ${(property.tags || []).join(" ")}
    ${property.location || ""}
    ${property.locationShort || ""}
    ${property.category || ""}
    ${property.type || ""}
    ${property.price || ""}
    ${property.areaLabel || ""}
    ${property.beds ? `${property.beds} habitaciones bedrooms beds` : ""}
    ${property.baths ? `${property.baths} baños bathrooms baths` : ""}
    ${property.parking ? `${property.parking} parqueos parking garage` : ""}
    ${getAvailabilityStatus(property)}
  `);
    const haystackWords = haystack.split(/\s+/).filter(Boolean);
    // Concordancia amplia: todas las palabras importantes deben aparecer, pero pueden estar en cualquier campo,
    // en cualquier orden, con variantes como plural/singular, abreviaturas o sinónimos ES/EN.
    return terms.every(term => termMatchesBroadSearch(term, haystack, haystackWords));
}
// Coordenadas aproximadas por zona: se usa la primera entrada cuyo nombre aparezca
// en la ubicación o el título de la propiedad. Para agregar una zona nueva basta con
// añadir una fila a esta tabla (antes eran ~45 `if` encadenados, varios inalcanzables).
const ZONE_COORDINATES = [
    { keys: ["valle de angeles", "valle del sol"], coords: [14.1568, -87.0341] },
    { keys: ["santa lucia"], coords: [14.1184, -87.0923] },
    { keys: ["tatumbla"], coords: [14.0078, -87.0587] },
    { keys: ["loarque"], coords: [14.0503, -87.2209] },
    { keys: ["palmira"], coords: [14.1054, -87.1896] },
    { keys: ["kennedy"], coords: [14.0878, -87.1744] },
    { keys: ["san ignacio", "cipreses"], coords: [14.0869, -87.1760] },
    { keys: ["ecovivienda"], coords: [14.0758, -87.1670] },
    { keys: ["miraflores"], coords: [14.0940, -87.1913] },
    { keys: ["carretera al sur", "zona sur"], coords: [14.0300, -87.2200] },
    { keys: ["torre astria"], coords: [14.0935, -87.1915] },
    { keys: ["plaza nova oriente"], coords: [14.0875, -87.1520] },
    { keys: ["concepcion"], coords: [13.9957624, -87.2485661] },
    { keys: ["roble oeste"], coords: [14.0910, -87.2260] },
    { keys: ["cascadas", "aeropuerto"], coords: [14.0607, -87.2172] },
    { keys: ["blvd morazan", "bulevar morazan", "torre atlas"], coords: [14.0996, -87.1876] },
    { keys: ["las hadas"], coords: [14.0755, -87.1830] },
    { keys: ["suyapa"], coords: [14.0870, -87.1664] },
    { keys: ["hatillo"], coords: [14.1248, -87.1513] },
    { keys: ["toncontin", "tocontin"], coords: [14.0600, -87.2170] },
    { keys: ["san lorenzo"], coords: [13.4244, -87.4472] },
    { keys: ["siguatepeque", "los alpes"], coords: [14.5960, -87.8312] },
    { keys: ["residencial del campo"], coords: [14.0900, -87.1800] },
    { keys: ["ojojona"], coords: [13.9330, -87.2950] },
    { keys: ["zambrano", "soroguara"], coords: [14.2660, -87.4000] },
    { keys: ["bulevar suyapa", "blvd suyapa", "distrito artemisa"], coords: [14.0877, -87.1646] },
    { keys: ["miramontes"], coords: [14.0839, -87.1920] },
    { keys: ["trapiche"], coords: [14.1115, -87.1710] },
    { keys: ["la hacienda"], coords: [14.0720, -87.2100] },
    { keys: ["la leona"], coords: [14.1077, -87.2088] },
    { keys: ["colonia america", "lomas de toncontin"], coords: [14.0544, -87.2320] },
    { keys: ["vista real", "las uvas"], coords: [14.0040, -87.2600] },
    { keys: ["elvel"], coords: [14.0738, -87.1805] },
    { keys: ["residencial san juan"], coords: [14.0870, -87.2090] },
    { keys: ["las colinas"], coords: [14.0728, -87.1895] },
    { keys: ["lomas del guijarro", "guijarro"], coords: [14.0918, -87.1780] },
    { keys: ["palma real"], coords: [14.1052, -87.1900] },
    { keys: ["lagunetas", "zarabanda"], coords: [14.1260, -87.0940] }
];

/** Centro del mapa cuando no se reconoce la zona: Tegucigalpa. */
const DEFAULT_COORDINATES = [14.0818, -87.2068];

function getPropertyCoordinates(property) {
    const p = property || {};
    const haystack = normalizeText(`${p.locationShort || ""} ${p.location || ""} ${p.title || ""}`);
    const zone = ZONE_COORDINATES.find(entry => entry.keys.some(key => haystack.includes(key)));
    return zone ? zone.coords : DEFAULT_COORDINATES;
}
/** Separa ligeramente los pines de una misma zona para que no queden encimados. */
function getPropertyMapPoint(property, index = 0) {
    const [lat, lng] = getPropertyCoordinates(property);
    const id = (property && property.id) || index + 1;
    const spread = ((id % 7) - 3) * 0.0024;
    return [lat + spread, lng - spread * 1.1];
}

const MOBILE_BREAKPOINT = 768;
const TABLET_BREAKPOINT = 1024;

function readViewport() {
    const width = window.innerWidth;
    return { width, isMobile: width < MOBILE_BREAKPOINT, isTablet: width < TABLET_BREAKPOINT };
}

/**
 * Tamaño de pantalla. Este hook se usa en decenas de componentes a la vez
 * (una tarjeta por propiedad), así que solo provoca un re-render cuando
 * realmente se cruza un punto de quiebre y agrupa los eventos con
 * requestAnimationFrame en lugar de responder a cada píxel del redimensionado.
 */
function useViewport() {
    const [viewport, setViewport] = useState(readViewport);
    useEffect(() => {
        let frame = null;
        const onResize = () => {
            if (frame !== null)
                return;
            frame = window.requestAnimationFrame(() => {
                frame = null;
                setViewport(prev => {
                    const next = readViewport();
                    return (prev.isMobile === next.isMobile && prev.isTablet === next.isTablet) ? prev : next;
                });
            });
        };
        window.addEventListener("resize", onResize, { passive: true });
        return () => {
            window.removeEventListener("resize", onResize);
            if (frame !== null)
                window.cancelAnimationFrame(frame);
        };
    }, []);
    return viewport;
}
function mapTypeLabel(value, lang) {
    if (value === "En Venta")
        return t(lang, "for_sale");
    if (value === "Alquiler")
        return t(lang, "for_rent");
    return value;
}
/** Zonas disponibles, calculadas una sola vez a partir del catálogo. */
const LOCATION_VALUES = [...new Set(PROPERTIES
    .map(p => p.locationShort || (p.location || '').split(',')[0])
    .filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));

/** Categorías presentes en el catálogo, calculadas una sola vez. */
const CATEGORY_VALUES = [...new Set(PROPERTIES.map(p => p.category).filter(Boolean))];

function getLocationOptions(lang) {
    return [t(lang, "all_zones"), ...LOCATION_VALUES];
}

/** Enlace de WhatsApp con el mensaje ya redactado y el enlace directo a la ficha. */
function getWhatsAppLink(property, lang) {
    const url = property && property.id ? `${CONFIG.siteUrl}/#/propiedad/${property.id}` : CONFIG.siteUrl;
    const msg = lang === "en"
        ? `Hello, I would like information about ${property.title} - ${property.location}. ${url}`
        : `Hola, quiero información sobre ${property.title} - ${property.location}. ${url}`;
    return `https://wa.me/${CONFIG.whatsappPhone}?text=${encodeURIComponent(msg)}`;
}

/** Valida un correo lo suficiente para avisar de errores de tecleo evidentes. */
function isValidEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value || "").trim());
}

async function submitToFormspree(payload) {
    const response = await fetch(CONFIG.formEndpoint, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
        },
        body: JSON.stringify(payload)
    });
    if (!response.ok) {
        let message = "Submission failed";
        try {
            const data = await response.json();
            if (data && data.errors && data.errors.length) {
                message = data.errors.map(err => err.message).join(", ");
            }
        }
        catch { /* almacenamiento no disponible: no es crítico */ }
        throw new Error(message);
    }
    return response.json().catch(() => ({}));
}
/**
 * Convierte un precio escrito por una persona ("L. 2,900,000", "Desde $91,900",
 * "$28 + 15%", "Consultar") en un número comparable, siempre en lempiras.
 *
 * Toma únicamente el primer número del texto: antes se juntaban todos los dígitos,
 * de modo que "$28 + 15%" se leía como 2 815 y desordenaba filtros y ordenamientos.
 * Devuelve null cuando el precio no es numérico ("Consultar").
 */
function getPriceNumber(priceText) {
    const raw = String(priceText || "");
    const match = raw.match(/\d[\d.,]*/);
    if (!match)
        return null;
    // Un punto o coma con una o dos cifras al final son centavos ("$1,120.00");
    // el resto de puntos y comas son separadores de miles ("L. 5,000,000").
    const token = match[0].replace(/[.,]$/, "");
    const cents = token.match(/[.,](\d{1,2})$/);
    const whole = cents ? token.slice(0, -cents[0].length) : token;
    const num = Number(`${whole.replace(/[.,]/g, "")}.${cents ? cents[1] : "0"}`);
    if (!Number.isFinite(num) || num <= 0)
        return null;
    // Los precios en dólares se pasan a lempiras aproximados para poder
    // compararlos con el resto del catálogo dentro de los filtros de presupuesto.
    if (raw.includes("$"))
        return Math.round(num * CONFIG.usdToHnl);
    return num;
}
function makeInitialSearchFilters(lang) {
    return {
        tx: "",
        categories: [],
        location: t(lang, "all_zones"),
        minPrice: "",
        maxPrice: "",
        bedrooms: "",
        bathrooms: "",
        parking: "",
        keyword: "",
        availability: "",
    };
}
// === [BUGFIX RUTA/FILTROS] Normaliza filtros guardados para evitar pantalla blanca si localStorage trae datos viejos o incompletos. ===
function sanitizeSearchFilters(rawFilters, lang = "es") {
    const base = makeInitialSearchFilters(lang);
    if (!rawFilters || typeof rawFilters !== "object")
        return base;
    return {
        ...base,
        ...rawFilters,
        categories: Array.isArray(rawFilters.categories) ? rawFilters.categories : [],
        location: rawFilters.location || base.location,
        tx: rawFilters.tx || "",
        minPrice: rawFilters.minPrice || "",
        maxPrice: rawFilters.maxPrice || "",
        bedrooms: rawFilters.bedrooms || "",
        bathrooms: rawFilters.bathrooms || "",
        parking: rawFilters.parking || "",
        keyword: rawFilters.keyword || "",
        availability: rawFilters.availability || "",
    };
}
function countActiveFilters(filters, lang) {
    if (!filters)
        return 0;
    let count = 0;
    if (filters.location && filters.location !== t(lang, "all_zones"))
        count += 1;
    if (filters.minPrice)
        count += 1;
    if (filters.maxPrice)
        count += 1;
    if (filters.bedrooms)
        count += 1;
    if (filters.bathrooms)
        count += 1;
    if (filters.parking)
        count += 1;
    if (filters.keyword && String(filters.keyword).trim())
        count += 1;
    if (filters.availability)
        count += 1;
    if (filters.categories && filters.categories.length)
        count += 1;
    if (filters.tx && ![t(lang, "all"), "Todos", "All"].includes(filters.tx))
        count += 1;
    return count;
}
function propertyMatchesAdvancedFilters(p, filters, lang) {
    if (!filters)
        return true;
    if (filters.categories && filters.categories.length && !filters.categories.includes(p.category))
        return false;
    if (filters.location && ![t(lang, "all_zones"), "Todas las zonas", "All areas"].includes(filters.location)) {
        const haystack = normalizeText(`${p.location || ""} ${p.locationShort || ""}`);
        if (!haystack.includes(normalizeText(filters.location)))
            return false;
    }
    if (filters.tx && ![t(lang, "all"), "Todos", "All"].includes(filters.tx)) {
        const tx = filters.tx === "For Sale" ? "En Venta" : filters.tx === "Rent" ? "Alquiler" : filters.tx;
        if (p.type !== tx)
            return false;
    }
    if (filters.availability) {
        const availability = getAvailabilityStatus(p);
        if (availability !== filters.availability)
            return false;
    }
    // Presupuesto. Las propiedades con precio "a consultar" quedan fuera en cuanto
    // se fija un rango, tanto mínimo como máximo (antes solo el mínimo las excluía,
    // así que un tope de precio dejaba pasar propiedades sin precio conocido).
    const hasBudgetFilter = Boolean(filters.minPrice || filters.maxPrice);
    if (hasBudgetFilter) {
        const priceNum = getPriceNumber(p.price);
        if (priceNum === null)
            return false;
        if (filters.minPrice && priceNum < Number(filters.minPrice))
            return false;
        if (filters.maxPrice && priceNum > Number(filters.maxPrice))
            return false;
    }
    if (filters.bedrooms && Number(p.beds || 0) < Number(filters.bedrooms))
        return false;
    if (filters.bathrooms && Number(p.baths || 0) < Number(filters.bathrooms))
        return false;
    if (filters.parking && Number(p.parking || 0) < Number(filters.parking))
        return false;
    if (filters.keyword && String(filters.keyword).trim()) {
        if (!propertyMatchesBroadKeywordSearch(p, filters.keyword))
            return false;
    }
    return true;
}
/**
 * Etiqueta corta para los montos de los filtros.
 * Los rangos se comparan en lempiras, así que se muestran con "L" (antes decían "$",
 * lo que hacía parecer que el filtro estaba en dólares).
 */
function formatMoneyOption(value, lang = "es") {
    if (!value)
        return lang === "en" ? "Any" : "Cualquiera";
    const num = Number(value);
    if (!Number.isFinite(num))
        return String(value);
    if (num >= 1000000)
        return `L ${Number(num / 1000000).toFixed(num % 1000000 === 0 ? 0 : 1)}M`;
    if (num >= 1000)
        return `L ${Math.round(num / 1000)}k`;
    return `L ${num}`;
}
function getCategoryLabel(category, lang) {
    const labels = {
        "Casa": { es: "Casa", en: "House" },
        "Apartamento": { es: "Apartamento", en: "Apartment" },
        "Terreno": { es: "Terreno", en: "Land" },
        "Local Comercial": { es: "Local comercial", en: "Commercial space" },
        "Oficina": { es: "Oficina", en: "Office" },
        "Bodega": { es: "Bodega", en: "Warehouse" },
        "Edificio": { es: "Edificio", en: "Building" },
        "Townhouse": { es: "Townhouse", en: "Townhouse" },
        "Finca": { es: "Finca", en: "Farm" }
    };
    return (labels[category] && labels[category][lang]) || category;
}
function getAvailabilityStatus(property) {
    return (property && (property.availability || property.status)) || "Disponible";
}
function getAvailabilityLabel(status, lang = "es") {
    const value = status || "Disponible";
    const labels = {
        "Disponible": { es: "Disponible", en: "Available" },
        "Reservado": { es: "Reservado", en: "Reserved" },
        "Vendido": { es: "Vendido", en: "Sold" },
        "Alquilado": { es: "Alquilado", en: "Rented" },
    };
    return (labels[value] && labels[value][lang]) || value;
}
function isSoldProperty(property) {
    return ["Vendido", "Sold"].includes(getAvailabilityStatus(property));
}
function setMetaContent(selector, value) {
    const node = document.querySelector(selector);
    if (node && value)
        node.setAttribute("content", value);
}

/** Título, descripción, URL e imagen que corresponden a la vista abierta. */
function getPageMeta(page, property, lang) {
    const brand = "Natural Homes HN";
    const base = CONFIG.siteUrl;
    if (page === "propiedad" && property) {
        const zone = property.locationShort || property.location || "Honduras";
        const price = property.price ? ` — ${property.price}` : "";
        return {
            title: `${property.title} en ${zone}${price} | ${brand}`,
            description: String(property.description || "").slice(0, 300) || `${property.title} en ${zone}.`,
            url: `${base}/#/propiedad/${property.id}`,
            image: property.image ? `${base}/${String(property.image).replace(/^\//, "")}` : `${base}/img/imagen2-1.jpg`
        };
    }
    const pages = {
        propiedades: {
            es: ["Propiedades en venta y alquiler en Honduras", "Casas, apartamentos, terrenos, locales y oficinas en Tegucigalpa, Santa Lucía, Valle de Ángeles y más zonas."],
            en: ["Properties for sale and rent in Honduras", "Houses, apartments, land, commercial spaces and offices in Tegucigalpa, Santa Lucia, Valle de Angeles and more."]
        },
        agregar: {
            es: ["Publica tu propiedad", "Agrega tu casa, apartamento o terreno al catálogo de Natural Homes HN."],
            en: ["List your property", "Add your house, apartment or land to the Natural Homes HN catalogue."]
        },
        nosotros: {
            es: ["Sobre nosotros", "Más de 15 años conectando clientes con la propiedad correcta en Honduras."],
            en: ["About us", "More than 15 years connecting clients with the right property in Honduras."]
        },
        servicios: {
            es: ["Servicios inmobiliarios", "Compra, venta, alquiler, asesoría de inversión y trámites legales en Honduras."],
            en: ["Real estate services", "Buying, selling, renting, investment advice and legal paperwork in Honduras."]
        },
        testimonios: {
            es: ["Testimonios de clientes", "Lo que dicen los clientes que ya encontraron su propiedad con Natural Homes HN."],
            en: ["Client testimonials", "What clients who already found their property with Natural Homes HN say."]
        },
        contacto: {
            es: ["Contacto", `Escríbenos por WhatsApp al ${CONFIG.phoneDisplay} o llena el formulario de contacto.`],
            en: ["Contact", `Write to us on WhatsApp at ${CONFIG.phoneDisplay} or fill in the contact form.`]
        }
    };
    const entry = pages[page];
    const fallback = lang === "en"
        ? ["Houses, apartments and land in Honduras", "Find houses, apartments, land, commercial spaces and offices for sale or rent in Tegucigalpa, Santa Lucia, Valle de Angeles and Honduras."]
        : ["Casas, apartamentos y terrenos en Honduras", "Encuentra casas, apartamentos, terrenos, locales y oficinas en venta o alquiler en Tegucigalpa, Santa Lucía, Valle de Ángeles y Honduras."];
    const [title, description] = entry ? entry[lang] || entry.es : fallback;
    return {
        title: `${brand} | ${title}`,
        description,
        url: page === "home" ? `${base}/` : `${base}/#/${page}`,
        image: `${base}/img/imagen2-1.jpg`
    };
}

function uiCopy(lang) {
    return {
        footerAbout: lang === "en" ? "Your trusted ally in the Honduran real estate market. More than 15 years connecting clients with the right property." : "Tu aliado de confianza en el mercado inmobiliario de Honduras. Más de 15 años conectando clientes con la propiedad correcta.",
        newsletterText: lang === "en" ? "Receive featured properties and market updates from Honduras." : "Recibe propiedades destacadas y novedades del mercado inmobiliario de Honduras.",
        privacy: lang === "en" ? "Privacy" : "Privacidad",
        terms: lang === "en" ? "Terms" : "Términos",
        locationTitle: lang === "en" ? "Location" : "Ubicación",
        openMaps: lang === "en" ? "Open in Maps ↗" : "Abrir en Maps ↗",
        yearBuilt: lang === "en" ? "Year built" : "Año de construcción",
        propertyType: lang === "en" ? "Property type" : "Tipo de propiedad",
        viewAll: lang === "en" ? "View all" : "Ver todas"
    };
}
function FilterChip({ label, active = false, onClick, icon = null, dark = false }) {
    return (React.createElement("button", { onClick: onClick, style: { display: "inline-flex", alignItems: "center", gap: 8, minHeight: 44, padding: "10px 16px", borderRadius: 10, border: dark ? `1px solid ${active ? "rgba(200,144,10,0.9)" : "rgba(255,255,255,0.2)"}` : `1px solid ${active ? GOLD : "#cfc7bc"}`, background: dark ? (active ? "rgba(200,144,10,0.18)" : "rgba(255,255,255,0.08)") : (active ? "rgba(200,144,10,0.1)" : "#fff"), color: dark ? "#fff" : "#1d1d1d", cursor: "pointer", fontSize: 13.5, fontWeight: 500, fontFamily: "sans-serif", whiteSpace: "nowrap", transition: "all 0.2s", boxShadow: active ? "0 6px 18px rgba(0,0,0,0.06)" : "none" } },
        icon,
        React.createElement("span", null, label),
        React.createElement(Icon, { name: "chevron", size: 14, color: dark ? "rgba(255,255,255,0.8)" : "#555" })));
}
function ChoicePill({ active, children, onClick, dark = false }) {
    return (React.createElement("button", { onClick: onClick, style: { padding: "11px 14px", borderRadius: 12, border: dark ? `1px solid ${active ? GOLD : "rgba(255,255,255,0.18)"}` : `1px solid ${active ? GOLD : "#d9d3ca"}`, background: active ? (dark ? "rgba(200,144,10,0.18)" : "rgba(200,144,10,0.12)") : (dark ? "rgba(255,255,255,0.04)" : "#fff"), color: dark ? "#fff" : "#222", cursor: "pointer", fontFamily: "sans-serif", fontSize: 14, fontWeight: active ? 600 : 500 } }, children));
}
function PropertySearchBox({ value = "", onChange, onSubmit, lang = "es", dark = false, isMobile = false }) {
    const borderColor = dark ? "rgba(255,255,255,0.22)" : "#cfc7bc";
    const background = dark ? "rgba(255,255,255,0.10)" : "#fff";
    const textColor = dark ? "#fff" : "#1d1d1d";
    const placeholder = lang === "en" ? "Search: house, area, pool..." : "Buscar: casa, zona, piscina...";
    return (React.createElement("form", { onSubmit: (e) => { e.preventDefault(); if (onSubmit) onSubmit(); }, style: {
            position: "relative",
            display: "flex",
            alignItems: "center",
            minHeight: 44,
            width: isMobile ? "100%" : 310,
            maxWidth: "100%",
            flex: isMobile ? "1 1 100%" : "0 1 310px",
            border: `1px solid ${value ? GOLD : borderColor}`,
            borderRadius: 10,
            background,
            boxShadow: value ? "0 6px 18px rgba(0,0,0,0.06)" : "none",
            overflow: "hidden",
        } },
        React.createElement("div", { style: { paddingLeft: 14, display: "flex", alignItems: "center" } },
            React.createElement(Icon, { name: "search", size: 15, color: dark ? "rgba(255,255,255,0.82)" : "#555" })),
        React.createElement("input", { value: value, onChange: (e) => onChange && onChange(e.target.value), placeholder: placeholder, "aria-label": lang === "en" ? "Search properties" : "Buscar propiedades", style: {
                width: "100%",
                minWidth: 0,
                height: 42,
                border: "none",
                outline: "none",
                background: "transparent",
                color: textColor,
                padding: value ? "0 38px 0 10px" : "0 14px 0 10px",
                fontFamily: "sans-serif",
                fontSize: 13.5,
                fontWeight: 500,
            } }),
        value && (React.createElement("button", { type: "button", onClick: () => onChange && onChange(""), "aria-label": lang === "en" ? "Clear search" : "Limpiar búsqueda", style: {
                position: "absolute",
                right: 8,
                top: "50%",
                transform: "translateY(-50%)",
                width: 26,
                height: 26,
                borderRadius: 999,
                border: "none",
                background: dark ? "rgba(255,255,255,0.16)" : "#f1eee9",
                color: dark ? "#fff" : "#333",
                cursor: "pointer",
                fontSize: 18,
                lineHeight: "24px",
            } }, "\u00D7"))));
}
function FilterPanel({ openSection, setOpenSection, draftFilters, setDraftFilters, lang = "es", dark = false, resultCount = null, onApply, onClear, onClose, isMobile = false }) {
    const cardBg = "#fff";
    const titleColor = "#111";
    const muted = "#666";
    const categories = CATEGORY_VALUES;
    const locations = getLocationOptions(lang).filter(v => v !== t(lang, "all_zones"));
    const priceOptions = ["", "25000", "100000", "500000", "1000000", "3000000", "5000000"];
    const numberChoices = ["1", "2", "3", "4", "5"];
    const sectionStyle = { borderTop: "1px solid #ece7e0", paddingTop: 22, marginTop: 22 };
    const selectStyle = { width: "100%", padding: "13px 14px", borderRadius: 12, border: "1px solid #d7d1c8", background: "#fff", color: "#222", fontSize: 14, fontFamily: "sans-serif", outline: "none" };
    useEffect(() => {
        const previous = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKeyDown = (e) => {
            if (e.key === "Escape")
                if (onClose) onClose();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => {
            document.body.style.overflow = previous;
            window.removeEventListener("keydown", onKeyDown);
        };
    }, [onClose]);
    return (React.createElement("div", { role: "dialog", "aria-modal": "true", "aria-label": lang === "en" ? "Filters" : "Filtros", style: { position: "fixed", inset: 0, zIndex: 300, display: "flex", justifyContent: "flex-end", paddingTop: isMobile ? 0 : 72, boxSizing: "border-box" } },
        React.createElement("div", { onClick: onClose, style: { position: "absolute", inset: 0, background: "rgba(0,0,0,0.48)" } }),
        React.createElement("div", { style: { position: "relative", width: isMobile ? "100%" : 530, maxWidth: "100%", height: isMobile ? "100vh" : "calc(100vh - 72px)", background: cardBg, boxShadow: "-14px 0 40px rgba(0,0,0,0.18)", display: "flex", flexDirection: "column", borderTopLeftRadius: isMobile ? 0 : 18, overflow: "hidden" } },
            React.createElement("div", { style: { padding: isMobile ? "16px 16px 12px" : "18px 18px 14px", borderBottom: "1px solid #ece7e0", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 } },
                React.createElement("h3", { style: { fontFamily: "Georgia, serif", fontSize: isMobile ? 24 : 27, color: titleColor, margin: 0 } }, lang === "en" ? "Filters" : "Filtros"),
                React.createElement("button", { type: "button", onClick: onClose, "aria-label": lang === "en" ? "Close filters" : "Cerrar filtros", style: { background: "none", border: "none", color: "#333", cursor: "pointer", fontSize: 34, lineHeight: 1, padding: 0 } }, "\u00D7")),
            React.createElement("div", { style: { flex: 1, overflowY: "auto", padding: isMobile ? "14px 16px 110px" : "16px 18px 118px" } },
                React.createElement("div", null,
                    React.createElement("button", { onClick: () => setOpenSection(openSection === "price" ? null : "price"), style: { width: "100%", background: "none", border: "none", display: "flex", justifyContent: "space-between", alignItems: "center", padding: 0, cursor: "pointer" } },
                        React.createElement("span", { style: { fontSize: 18, fontFamily: "sans-serif", fontWeight: 700, color: titleColor } }, lang === "en" ? "Price" : "Precio"),
                        React.createElement(Icon, { name: "chevron", size: 18, color: muted })),
                    openSection === "price" && React.createElement("div", { style: { marginTop: 18, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 } },
                        React.createElement("select", { value: draftFilters.minPrice, onChange: e => setDraftFilters(prev => ({ ...prev, minPrice: e.target.value })), style: selectStyle }, priceOptions.map(v => React.createElement("option", { key: v, value: v }, v ? `${lang === "en" ? "Min" : "Mín"} ${formatMoneyOption(v, lang)}` : (lang === "en" ? "No min" : "Sin mín")))),
                        React.createElement("select", { value: draftFilters.maxPrice, onChange: e => setDraftFilters(prev => ({ ...prev, maxPrice: e.target.value })), style: selectStyle }, priceOptions.map(v => React.createElement("option", { key: v, value: v }, v ? `${lang === "en" ? "Max" : "Máx"} ${formatMoneyOption(v, lang)}` : (lang === "en" ? "No max" : "Sin máx")))))),
                React.createElement("div", { style: sectionStyle },
                    React.createElement("button", { onClick: () => setOpenSection(openSection === "rooms" ? null : "rooms"), style: { width: "100%", background: "none", border: "none", display: "flex", justifyContent: "space-between", alignItems: "center", padding: 0, cursor: "pointer" } },
                        React.createElement("span", { style: { fontSize: 18, fontFamily: "sans-serif", fontWeight: 700, color: titleColor } }, lang === "en" ? "Rooms" : "Habitaciones"),
                        React.createElement(Icon, { name: "chevron", size: 18, color: muted })),
                    openSection === "rooms" && React.createElement("div", { style: { marginTop: 18, display: "grid", gap: 16 } },
                        React.createElement("div", null,
                            React.createElement("div", { style: { color: muted, fontSize: 13, fontFamily: "sans-serif", marginBottom: 10 } }, lang === "en" ? "Bedrooms" : "Dormitorios"),
                            React.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(6, minmax(0,1fr))", gap: 8 } },
                                React.createElement(ChoicePill, { active: !draftFilters.bedrooms, onClick: () => setDraftFilters(prev => ({ ...prev, bedrooms: "" })) }, lang === "en" ? "Any" : "Cualquiera"),
                                numberChoices.map(v => React.createElement(ChoicePill, { key: v, active: draftFilters.bedrooms === v, onClick: () => setDraftFilters(prev => ({ ...prev, bedrooms: v })) },
                                    v,
                                    "+")))),
                        React.createElement("div", null,
                            React.createElement("div", { style: { color: muted, fontSize: 13, fontFamily: "sans-serif", marginBottom: 10 } }, lang === "en" ? "Bathrooms" : "Baños"),
                            React.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(6, minmax(0,1fr))", gap: 8 } },
                                React.createElement(ChoicePill, { active: !draftFilters.bathrooms, onClick: () => setDraftFilters(prev => ({ ...prev, bathrooms: "" })) }, lang === "en" ? "Any" : "Cualquiera"),
                                numberChoices.map(v => React.createElement(ChoicePill, { key: v, active: draftFilters.bathrooms === v, onClick: () => setDraftFilters(prev => ({ ...prev, bathrooms: v })) },
                                    v,
                                    "+")))))),
                React.createElement("div", { style: sectionStyle },
                    React.createElement("button", { onClick: () => setOpenSection(openSection === "type" ? null : "type"), style: { width: "100%", background: "none", border: "none", display: "flex", justifyContent: "space-between", alignItems: "center", padding: 0, cursor: "pointer" } },
                        React.createElement("span", { style: { fontSize: 18, fontFamily: "sans-serif", fontWeight: 700, color: titleColor } }, lang === "en" ? "Home type" : "Tipo de propiedad"),
                        React.createElement(Icon, { name: "chevron", size: 18, color: muted })),
                    openSection === "type" && React.createElement("div", { style: { marginTop: 18, display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 10 } }, categories.map(cat => {
                        const active = draftFilters.categories.includes(cat);
                        return React.createElement("button", { key: cat, onClick: () => setDraftFilters(prev => ({ ...prev, categories: active ? prev.categories.filter(x => x !== cat) : [...prev.categories, cat] })), style: { padding: "18px 10px", borderRadius: 14, border: `1px solid ${active ? GOLD : "#d9d3ca"}`, background: active ? "rgba(200,144,10,0.1)" : "#fff", color: titleColor, cursor: "pointer", fontFamily: "sans-serif", fontWeight: 600, fontSize: 14 } },
                            React.createElement("div", { style: { marginBottom: 8, fontSize: 20 } }, cat === "Casa" ? "🏠" : cat === "Apartamento" ? "🏢" : cat === "Terreno" ? "🌳" : cat === "Oficina" ? "💼" : cat === "Local Comercial" ? "🏬" : cat === "Bodega" ? "🏗️" : cat === "Edificio" ? "🏢" : cat === "Townhouse" ? "🏘️" : cat === "Finca" ? "🌾" : "📍"),
                            cat);
                    }))),
                React.createElement("div", { style: sectionStyle },
                    React.createElement("button", { onClick: () => setOpenSection(openSection === "details" ? null : "details"), style: { width: "100%", background: "none", border: "none", display: "flex", justifyContent: "space-between", alignItems: "center", padding: 0, cursor: "pointer" } },
                        React.createElement("span", { style: { fontSize: 18, fontFamily: "sans-serif", fontWeight: 700, color: titleColor } }, lang === "en" ? "Listing details" : "Detalles del anuncio"),
                        React.createElement(Icon, { name: "chevron", size: 18, color: muted })),
                    openSection === "details" && React.createElement("div", { style: { marginTop: 18, display: "grid", gap: 16 } },
                        React.createElement("div", null,
                            React.createElement("div", { style: { color: muted, fontSize: 13, fontFamily: "sans-serif", marginBottom: 10 } }, lang === "en" ? "Transaction" : "Transacción"),
                            React.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 10 } }, [t(lang, "for_sale"), t(lang, "for_rent")].map(tx => React.createElement(ChoicePill, { key: tx, active: draftFilters.tx === tx, onClick: () => setDraftFilters(prev => ({ ...prev, tx: prev.tx === tx ? "" : tx })) }, tx)))),
                        React.createElement("div", null,
                            React.createElement("div", { style: { color: muted, fontSize: 13, fontFamily: "sans-serif", marginBottom: 10 } }, lang === "en" ? "Availability" : "Disponibilidad"),
                            React.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 10 } }, ["Disponible", "Reservado", "Vendido", "Alquilado"].map(status => React.createElement(ChoicePill, { key: status, active: draftFilters.availability === status, onClick: () => setDraftFilters(prev => ({ ...prev, availability: prev.availability === status ? "" : status })) }, getAvailabilityLabel(status, lang))))),
                        React.createElement("div", null,
                            React.createElement("div", { style: { color: muted, fontSize: 13, fontFamily: "sans-serif", marginBottom: 10 } }, lang === "en" ? "Location" : "Ubicación"),
                            React.createElement("div", { style: { display: "flex", flexWrap: "wrap", gap: 8 } }, locations.map(loc => React.createElement(ChoicePill, { key: loc, active: draftFilters.location === loc, onClick: () => setDraftFilters(prev => ({ ...prev, location: loc })) }, loc)))))),
                React.createElement("div", { style: sectionStyle },
                    React.createElement("button", { onClick: () => setOpenSection(openSection === "features" ? null : "features"), style: { width: "100%", background: "none", border: "none", display: "flex", justifyContent: "space-between", alignItems: "center", padding: 0, cursor: "pointer" } },
                        React.createElement("span", { style: { fontSize: 18, fontFamily: "sans-serif", fontWeight: 700, color: titleColor } }, lang === "en" ? "Property features" : "Características"),
                        React.createElement(Icon, { name: "chevron", size: 18, color: muted })),
                    openSection === "features" && React.createElement("div", { style: { marginTop: 18, display: "grid", gap: 14 } },
                        React.createElement("div", null,
                            React.createElement("div", { style: { color: muted, fontSize: 13, fontFamily: "sans-serif", marginBottom: 10 } }, lang === "en" ? "Parking" : "Parqueos"),
                            React.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 8 } },
                                React.createElement(ChoicePill, { active: !draftFilters.parking, onClick: () => setDraftFilters(prev => ({ ...prev, parking: "" })) }, lang === "en" ? "Any" : "Cualquiera"),
                                ["1", "2", "3"].map(v => React.createElement(ChoicePill, { key: v, active: draftFilters.parking === v, onClick: () => setDraftFilters(prev => ({ ...prev, parking: v })) },
                                    v,
                                    "+")))),
                        React.createElement("div", null,
                            React.createElement("div", { style: { color: muted, fontSize: 13, fontFamily: "sans-serif", marginBottom: 10 } }, lang === "en" ? "Keyword search" : "Búsqueda por palabra"),
                            React.createElement("input", { value: draftFilters.keyword, onChange: e => setDraftFilters(prev => ({ ...prev, keyword: e.target.value })), placeholder: lang === "en" ? "Pool, terrace, office, Santa Lucía..." : "Piscina, terraza, oficina, Santa Lucía...", style: { ...selectStyle, padding: "13px 14px" } }))))),
            React.createElement("div", { style: { position: "absolute", left: 0, right: 0, bottom: 0, background: "#fff", padding: isMobile ? "14px 16px calc(14px + env(safe-area-inset-bottom))" : "16px 18px", borderTop: "1px solid #ece7e0", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 } },
                React.createElement("button", { onClick: onClear, style: { background: "none", border: "none", color: muted, fontFamily: "sans-serif", cursor: "pointer", fontSize: 15, textDecoration: "underline" } }, lang === "en" ? "Clear all" : "Limpiar todo"),
                React.createElement("button", { onClick: onApply, style: { background: G, color: "#fff", border: "none", borderRadius: 999, padding: isMobile ? "14px 20px" : "14px 26px", cursor: "pointer", fontFamily: "sans-serif", fontSize: 15, fontWeight: 700, boxShadow: "0 10px 24px rgba(0,0,0,0.14)" } }, lang === "en" ? `View ${resultCount} properties` : `Ver ${resultCount} propiedades`)))));
}
const G = "#2A5C14";
const GOLD = "#C8900A";
const ORANGE = "#E07B10";
const BEIGE = "#F5F0E8";
// Índice por id: rutas como #/propiedad/25 se resuelven por id y no por posición
// del array, así que agregar, quitar o reordenar propiedades nunca rompe un enlace.
const PROPERTY_BY_ID = new Map(PROPERTIES
    .filter(p => p.id !== undefined && p.id !== null)
    .map(p => [String(p.id).trim(), p]));

function getPropertyById(id) {
    const key = String(id == null ? "" : id).replace(/[^0-9]/g, "").trim();
    return key ? PROPERTY_BY_ID.get(key) || null : null;
}
const TESTIMONIALS = [
    { name: "María González", role: "Cliente satisfecha", roleEn: "Happy client", stars: 5, text: "Natural Homes HN superó todas mis expectativas. Encontraron la casa perfecta para mi familia en tiempo récord. Su equipo es profesional, atento y siempre disponible para responder preguntas. ¡Totalmente recomendados!", img: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=80&auto=format&fit=crop" },
    { name: "Carlos Mendoza", role: "Inversionista", roleEn: "Investor", stars: 5, text: "Llevo 5 años trabajando con Natural Homes HN para mis inversiones en Honduras. Su conocimiento del mercado local es incomparable. Han gestionado más de 10 propiedades para mí con resultados excelentes.", img: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=80&auto=format&fit=crop" },
    { name: "Ana Rodríguez", role: "Compradora", roleEn: "Buyer", stars: 5, text: "Buscaba un apartamento que se ajustara a mi presupuesto y necesidades. El equipo de Natural Homes HN me presentó opciones perfectas y el proceso fue muy sencillo. Estoy feliz en mi nuevo hogar.", img: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=80&auto=format&fit=crop" },
    { name: "Jorge Padilla", role: "Vendedor de propiedad", roleEn: "Property seller", stars: 5, text: "Vendí mi casa en menos de 3 semanas gracias a Natural Homes HN. El precio fue exactamente el que esperaba y todo el proceso legal fue impecable. Los recomendaré siempre.", img: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=80&auto=format&fit=crop" },
    { name: "Laura Suárez", role: "Arrendataria", roleEn: "Tenant", stars: 5, text: "El proceso de arrendamiento fue rapidísimo y transparente. Encontré el apartamento de mis sueños en Lomas del Guijarro. El equipo siempre estuvo disponible para resolver cualquier inquietud.", img: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=80&auto=format&fit=crop" },
    { name: "Roberto Flores", role: "Cliente", roleEn: "Client", stars: 5, text: "Excelente servicio de principio a fin. Me asesoraron en cada paso de la compra de mi primera propiedad. Sin duda la mejor decisión haber confiado en Natural Homes HN.", img: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=80&auto=format&fit=crop" },
];
const SERVICES = [
    { icon: "🏠", title: "Compra de Propiedades", titleEn: "Property purchase", desc: "Te acompañamos en todo el proceso de compra, desde la búsqueda hasta la firma de escrituras. Negociamos el mejor precio para ti.", descEn: "We guide you through the whole buying process, from the search to signing the deed. We negotiate the best price for you." },
    { icon: "💰", title: "Venta de Propiedades", titleEn: "Property sales", desc: "Maximizamos el valor de tu propiedad con estrategias de marketing probadas y una red de compradores calificados.", descEn: "We maximise the value of your property with proven marketing strategies and a network of qualified buyers." },
    { icon: "🔑", title: "Alquiler y Arrendamiento", titleEn: "Rentals and leasing", desc: "Gestionamos el alquiler de tu propiedad de manera profesional, asegurando inquilinos confiables y contratos seguros.", descEn: "We manage your rental professionally, making sure tenants are reliable and contracts are sound." },
    { icon: "📊", title: "Asesoría de Inversión", titleEn: "Investment advice", desc: "Identificamos las mejores oportunidades de inversión inmobiliaria en Honduras para maximizar tu retorno.", descEn: "We identify the best real estate investment opportunities in Honduras to maximise your return." },
    { icon: "📋", title: "Trámites Legales", titleEn: "Legal paperwork", desc: "Nuestro equipo legal gestiona todos los trámites de escrituración, registros y permisos necesarios.", descEn: "Our legal team handles deeds, registrations and every permit required." },
    { icon: "🏗️", title: "Administración de Propiedades", titleEn: "Property management", desc: "Administramos tu propiedad de forma integral, desde el mantenimiento hasta la gestión de arrendatarios.", descEn: "We manage your property end to end, from maintenance to tenant relations." },
];
const LOGO = () => (React.createElement("svg", { width: "36", height: "36", viewBox: "0 0 36 36", fill: "none" },
    React.createElement("rect", { width: "36", height: "36", rx: "8", fill: "#E8F5E0" }),
    React.createElement("path", { d: "M18 8L7 17h4v11h6v-7h2v7h6V17h4L18 8z", fill: G }),
    React.createElement("rect", { x: "14", y: "22", width: "8", height: "6", rx: "1", fill: "#7BC67E", opacity: "0.6" })));
const Badge = ({ type, lang = "es" }) => (React.createElement("span", { style: { background: type === "En Venta" ? G : ORANGE, color: "#fff", fontSize: 12, padding: "4px 12px", borderRadius: 20, fontWeight: 500, fontFamily: "sans-serif" } }, mapTypeLabel(type, lang)));
const StarRow = ({ n = 5 }) => (React.createElement("div", { style: { color: "#F5A623", fontSize: 18, letterSpacing: 2 } }, "★".repeat(n)));
const Icon = ({ name, size = 16, color = "currentColor" }) => {
    const icons = {
        search: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2.5" },
            React.createElement("circle", { cx: "11", cy: "11", r: "7" }),
            React.createElement("path", { d: "m21 21-4.35-4.35" })),
        pin: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2" },
            React.createElement("path", { d: "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" }),
            React.createElement("circle", { cx: "12", cy: "9", r: "2.5" })),
        bed: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2" },
            React.createElement("path", { d: "M2 9V6a2 2 0 012-2h16a2 2 0 012 2v3" }),
            React.createElement("path", { d: "M2 11v5h20v-5" }),
            React.createElement("path", { d: "M2 11h20" }),
            React.createElement("rect", { x: "6", y: "9", width: "4", height: "2", rx: "1" })),
        bath: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2" },
            React.createElement("path", { d: "M4 12h16v4a4 4 0 01-4 4H8a4 4 0 01-4-4v-4z" }),
            React.createElement("path", { d: "M4 12V5a2 2 0 012-2h2a2 2 0 012 2v7" }),
            React.createElement("line", { x1: "2", y1: "20", x2: "22", y2: "20" })),
        area: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2" },
            React.createElement("rect", { x: "2", y: "2", width: "20", height: "20", rx: "2" }),
            React.createElement("path", { d: "M7 17l10-10M7 7h4M7 7v4" })),
        arrow: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2.5" },
            React.createElement("path", { d: "M5 12h14M12 5l7 7-7 7" })),
        arrowLeft: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2.5" },
            React.createElement("path", { d: "M19 12H5M12 19l-7-7 7-7" })),
        chevronLeft: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2" },
            React.createElement("path", { d: "M15 18l-6-6 6-6" })),
        heart: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2.4" },
            React.createElement("path", { d: "M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 000-7.78z" })),
        chevron: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2" },
            React.createElement("path", { d: "M6 9l6 6 6-6" })),
        chevronRight: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2" },
            React.createElement("path", { d: "M9 18l6-6-6-6" })),
        home: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2" },
            React.createElement("path", { d: "M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" }),
            React.createElement("polyline", { points: "9,22 9,12 15,12 15,22" })),
        grid: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2" },
            React.createElement("rect", { x: "3", y: "3", width: "7", height: "7" }),
            React.createElement("rect", { x: "14", y: "3", width: "7", height: "7" }),
            React.createElement("rect", { x: "3", y: "14", width: "7", height: "7" }),
            React.createElement("rect", { x: "14", y: "14", width: "7", height: "7" })),
        list: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2" },
            React.createElement("line", { x1: "8", y1: "6", x2: "21", y2: "6" }),
            React.createElement("line", { x1: "8", y1: "12", x2: "21", y2: "12" }),
            React.createElement("line", { x1: "8", y1: "18", x2: "21", y2: "18" }),
            React.createElement("circle", { cx: "3", cy: "6", r: "1", fill: color }),
            React.createElement("circle", { cx: "3", cy: "12", r: "1", fill: color }),
            React.createElement("circle", { cx: "3", cy: "18", r: "1", fill: color })),
        map: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2" },
            React.createElement("path", { d: "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z" }),
            React.createElement("path", { d: "M9 4v14" }),
            React.createElement("path", { d: "M15 6v14" })),
        check: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2.5" },
            React.createElement("path", { d: "M20 6L9 17l-5-5" })),
        whatsapp: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: color },
            React.createElement("path", { d: "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" })),
        phone: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2" },
            React.createElement("path", { d: "M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 10.8 19.79 19.79 0 01.01 2.18 2 2 0 012 0h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L6.09 7.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z" })),
        mail: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2" },
            React.createElement("path", { d: "M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" }),
            React.createElement("polyline", { points: "22,6 12,13 2,6" })),
        clock: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2" },
            React.createElement("circle", { cx: "12", cy: "12", r: "10" }),
            React.createElement("polyline", { points: "12,6 12,12 16,14" })),
        fb: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: color },
            React.createElement("path", { d: "M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z" })),
        ig: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2" },
            React.createElement("rect", { x: "2", y: "2", width: "20", height: "20", rx: "5" }),
            React.createElement("path", { d: "M16 11.37A4 4 0 1112.63 8 4 4 0 0116 11.37z" }),
            React.createElement("line", { x1: "17.5", y1: "6.5", x2: "17.51", y2: "6.5" })),
        calendar: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2" },
            React.createElement("rect", { x: "3", y: "4", width: "18", height: "18", rx: "2" }),
            React.createElement("line", { x1: "16", y1: "2", x2: "16", y2: "6" }),
            React.createElement("line", { x1: "8", y1: "2", x2: "8", y2: "6" }),
            React.createElement("line", { x1: "3", y1: "10", x2: "21", y2: "10" })),
        house: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2" },
            React.createElement("path", { d: "M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" })),
        down: React.createElement("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: color, strokeWidth: "2.5" },
            React.createElement("path", { d: "M12 5v14M5 12l7 7 7-7" })),
    };
    return icons[name] || null;
};
// ─── LANGUAGE WELCOME SCREEN ────────────────────────────────────────────────
function LanguageWelcome({ onSelect }) {
    const { isMobile } = useViewport();
    const chooseLanguage = (code) => {
        if (onSelect)
            onSelect(code);
    };
    // Mientras se elige idioma, la página de atrás no debe desplazarse.
    useEffect(() => {
        const previous = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => { document.body.style.overflow = previous; };
    }, []);
    const cardStyle = {
        border: "1px solid rgba(255,255,255,0.18)",
        background: "rgba(255,255,255,0.12)",
        color: "#fff",
        borderRadius: 24,
        padding: isMobile ? "22px 18px" : "28px 24px",
        cursor: "pointer",
        textAlign: "left",
        boxShadow: "0 24px 70px rgba(0,0,0,0.22)",
        backdropFilter: "blur(14px)",
        transition: "transform 0.25s ease, border-color 0.25s ease, background 0.25s ease",
        minHeight: isMobile ? 148 : 190,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: 18
    };
    return (React.createElement("section", { role: "dialog", "aria-modal": "true", "aria-label": "Choose your language / Elige tu idioma", style: { position: "fixed", inset: 0, zIndex: 9999, minHeight: "100vh", width: "100vw", overflow: "hidden", background: `radial-gradient(circle at 20% 20%, rgba(200,144,10,0.34), transparent 28%), linear-gradient(135deg, ${G} 0%, #142b0d 52%, #070a06 100%)`, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", padding: isMobile ? 20 : 40 } },
        React.createElement("div", { style: { position: "absolute", inset: 0, opacity: 0.13, backgroundImage: "linear-gradient(90deg, rgba(255,255,255,0.18) 1px, transparent 1px), linear-gradient(rgba(255,255,255,0.18) 1px, transparent 1px)", backgroundSize: "54px 54px" } }),
        React.createElement("div", { style: { position: "relative", width: "100%", maxWidth: 980 } },
            React.createElement("div", { style: { display: "flex", alignItems: "center", justifyContent: "center", gap: 12, marginBottom: isMobile ? 26 : 34 } },
                React.createElement("div", { style: { background: "rgba(255,255,255,0.95)", borderRadius: 18, padding: 10 } },
                    React.createElement(LOGO, null)),
                React.createElement("div", null,
                    React.createElement("div", { style: { fontFamily: "Georgia, serif", fontSize: isMobile ? 24 : 32, fontWeight: 800, letterSpacing: "-0.8px" } }, "Natural Homes HN"),
                    React.createElement("div", { style: { fontSize: 13, opacity: 0.78, marginTop: 3, letterSpacing: 1.8, textTransform: "uppercase" } }, "Real Estate Honduras"))),
            React.createElement("div", { style: { textAlign: "center", marginBottom: isMobile ? 26 : 38 } },
                React.createElement("p", { style: { margin: 0, color: GOLD, fontWeight: 800, letterSpacing: 2.2, fontSize: 13, textTransform: "uppercase" } }, "Welcome / Bienvenido"),
                React.createElement("h1", { style: { margin: "12px auto 10px", maxWidth: 820, fontFamily: "Georgia, serif", fontSize: isMobile ? 34 : 58, lineHeight: 1.02, letterSpacing: "-1.8px" } }, "Choose your preferred language"),
                React.createElement("p", { style: { margin: "0 auto", maxWidth: 620, fontSize: isMobile ? 15 : 18, lineHeight: 1.6, color: "rgba(255,255,255,0.82)" } }, "Elige el idioma para continuar navegando por las propiedades de Natural Homes HN.")),
            React.createElement("div", { style: { display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: isMobile ? 14 : 22 } },
                React.createElement("button", { onClick: () => chooseLanguage("es"), style: cardStyle, onMouseEnter: e => { e.currentTarget.style.transform = "translateY(-4px)"; e.currentTarget.style.borderColor = GOLD; e.currentTarget.style.background = "rgba(255,255,255,0.17)"; }, onMouseLeave: e => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.18)"; e.currentTarget.style.background = "rgba(255,255,255,0.12)"; } },
                    React.createElement("div", null,
                        React.createElement("span", { style: { display: "inline-flex", alignItems: "center", justifyContent: "center", width: 48, height: 48, borderRadius: 999, background: "rgba(255,255,255,0.14)", fontSize: 18, fontWeight: 900, marginBottom: 18 } }, "ES"),
                        React.createElement("h2", { style: { margin: 0, fontSize: isMobile ? 24 : 31, fontFamily: "Georgia, serif" } }, "Espa\u00F1ol"),
                        React.createElement("p", { style: { margin: "10px 0 0", color: "rgba(255,255,255,0.78)", lineHeight: 1.5 } }, "Ver propiedades, filtros, detalles y contacto en espa\u00F1ol.")),
                    React.createElement("strong", { style: { color: GOLD, fontSize: 14 } }, "Continuar en espa\u00F1ol \u2192")),
                React.createElement("button", { onClick: () => chooseLanguage("en"), style: cardStyle, onMouseEnter: e => { e.currentTarget.style.transform = "translateY(-4px)"; e.currentTarget.style.borderColor = GOLD; e.currentTarget.style.background = "rgba(255,255,255,0.17)"; }, onMouseLeave: e => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.borderColor = "rgba(255,255,255,0.18)"; e.currentTarget.style.background = "rgba(255,255,255,0.12)"; } },
                    React.createElement("div", null,
                        React.createElement("span", { style: { display: "inline-flex", alignItems: "center", justifyContent: "center", width: 48, height: 48, borderRadius: 999, background: "rgba(255,255,255,0.14)", fontSize: 18, fontWeight: 900, marginBottom: 18 } }, "EN"),
                        React.createElement("h2", { style: { margin: 0, fontSize: isMobile ? 24 : 31, fontFamily: "Georgia, serif" } }, "English"),
                        React.createElement("p", { style: { margin: "10px 0 0", color: "rgba(255,255,255,0.78)", lineHeight: 1.5 } }, "Browse properties, filters, details, and contact options in English.")),
                    React.createElement("strong", { style: { color: GOLD, fontSize: 14 } }, "Continue in English \u2192"))))));
}
// ─── NAVBAR ──────────────────────────────────────────────────────────────────
function Navbar({ page, navigate, lang = "es", onChangeLang }) {
    const [menuOpen, setMenuOpen] = useState(false);
    // El menú compacto entra ya en tablet: con siete secciones más el botón de
    // idioma, la barra completa se partía en dos filas en pantallas medianas.
    const { isMobile, isTablet } = useViewport();
    const menuRef = useRef(null);
    // El menú móvil se cierra al tocar fuera o con Escape.
    useEffect(() => {
        if (!menuOpen)
            return;
        const onPointerDown = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target))
                setMenuOpen(false);
        };
        const onKeyDown = (e) => {
            if (e.key === "Escape")
                setMenuOpen(false);
        };
        document.addEventListener("pointerdown", onPointerDown);
        document.addEventListener("keydown", onKeyDown);
        return () => {
            document.removeEventListener("pointerdown", onPointerDown);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [menuOpen]);
    const navItems = [
        ["home", t(lang, "nav_home")], ["propiedades", t(lang, "nav_properties")], ["agregar", t(lang, "nav_add_property")], ["nosotros", t(lang, "nav_about")],
        ["servicios", t(lang, "nav_services")], ["testimonios", t(lang, "nav_testimonials")], ["contacto", t(lang, "nav_contact")]
    ];
    const activePage = page === "home" ? "propiedades" : page;
    // Cambiar de idioma sin recargar: antes solo se podía elegir en la pantalla
    // de bienvenida y no había forma de volver a cambiarlo.
    const languageToggle = React.createElement("div", { role: "group", "aria-label": lang === "en" ? "Language" : "Idioma", style: { display: "flex", border: "1px solid #ddd", borderRadius: 999, overflow: "hidden" } }, ["es", "en"].map(code => React.createElement("button", {
        key: code,
        type: "button",
        onClick: () => onChangeLang && onChangeLang(code),
        "aria-pressed": lang === code ? "true" : "false",
        style: { background: lang === code ? G : "#fff", color: lang === code ? "#fff" : "#555", border: "none", padding: "8px 12px", cursor: "pointer", fontFamily: "sans-serif", fontSize: 12.5, fontWeight: 700, textTransform: "uppercase" }
    }, code)));
    return (React.createElement("nav", { "aria-label": lang === "en" ? "Main navigation" : "Navegación principal", style: { position: "fixed", top: 0, left: 0, right: 0, zIndex: 100, background: "rgba(255,255,255,0.96)", backdropFilter: "blur(10px)", borderBottom: "1px solid #eee", transition: "all 0.3s", padding: isMobile ? "0 16px" : "0 32px", display: "flex", alignItems: "center", height: 72 } },
        React.createElement("button", { onClick: () => navigate("home"), "aria-label": lang === "en" ? "Go to home" : "Ir al inicio", style: { background: "none", border: "none", cursor: "pointer", display: "flex", alignItems: "center", gap: 10, padding: 0 } },
            React.createElement(LOGO, null),
            React.createElement("span", { style: { fontWeight: 700, fontSize: isMobile ? 14 : 16, color: G, fontFamily: "Georgia, serif", letterSpacing: "-0.5px" } }, "Natural Homes HN")),
        !isTablet ? (React.createElement(React.Fragment, null,
            React.createElement("div", { style: { display: "flex", gap: 28, flex: 1, justifyContent: "center", padding: "0 16px", flexWrap: "wrap" } }, navItems.map(([k, label]) => (React.createElement("button", { key: k, onClick: () => navigate(k), "aria-current": activePage === k ? "page" : undefined, style: { background: "none", border: "none", cursor: "pointer", fontSize: 15, fontFamily: "sans-serif", color: "#222", fontWeight: activePage === k ? 600 : 500, borderBottom: activePage === k ? `2px solid ${G}` : "2px solid transparent", paddingBottom: 2, transition: "all 0.2s" } }, label)))),
            React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 10 } },
                languageToggle,
                React.createElement("button", { onClick: () => navigate("propiedades"), style: { background: G, color: "#fff", border: "none", borderRadius: 999, padding: "11px 18px", cursor: "pointer", fontFamily: "sans-serif", fontSize: 14, fontWeight: 600, display: "flex", alignItems: "center", gap: 8 } },
                    React.createElement(Icon, { name: "search", size: 14, color: "#fff" }),
                    " ",
                    t(lang, "view_properties"))))) : (React.createElement("div", { ref: menuRef, style: { marginLeft: "auto", position: "relative", display: "flex", alignItems: "center", gap: 8 } },
            languageToggle,
            React.createElement("button", { onClick: () => setMenuOpen(v => !v), "aria-expanded": menuOpen ? "true" : "false", "aria-label": lang === "en" ? "Open menu" : "Abrir menú", style: { background: "#fff", color: "#222", border: "1px solid #ddd", borderRadius: 10, padding: "8px 10px", fontSize: 18, cursor: "pointer" } }, "\u2630"),
            menuOpen && (React.createElement("div", { style: { position: "absolute", right: 0, top: 48, background: "#fff", border: "1px solid #eee", borderRadius: 12, boxShadow: "0 10px 30px rgba(0,0,0,0.12)", padding: 10, minWidth: 190 } }, navItems.map(([k, label]) => (React.createElement("button", { key: k, onClick: () => { navigate(k); setMenuOpen(false); }, "aria-current": activePage === k ? "page" : undefined, style: { width: "100%", textAlign: "left", background: "none", border: "none", padding: "10px 8px", cursor: "pointer", fontSize: 14, fontWeight: activePage === k ? 700 : 500 } }, label)))))))));
}
// ─── FOOTER ──────────────────────────────────────────────────────────────────
function Footer({ navigate, lang = "es" }) {
    const { isMobile } = useViewport();
    const copy = uiCopy(lang);
    const [email, setEmail] = useState("");
    // "idle" | "sending" | "sent" | "invalid" | "error"
    const [subscribe, setSubscribe] = useState("idle");
    // La suscripción ahora se envía de verdad; antes el botón no hacía nada.
    const handleSubscribe = async (e) => {
        e.preventDefault();
        if (subscribe === "sending")
            return;
        if (!isValidEmail(email)) {
            setSubscribe("invalid");
            return;
        }
        setSubscribe("sending");
        try {
            await submitToFormspree({ _subject: "Nueva suscripción al newsletter", origen: "Newsletter", idioma: lang, email: email.trim() });
            setSubscribe("sent");
            setEmail("");
        }
        catch {
            setSubscribe("error");
        }
    };
    return (React.createElement("footer", { style: { background: BEIGE } },
        React.createElement("div", { style: { maxWidth: 1200, margin: "0 auto", padding: isMobile ? "48px 16px 24px" : "64px 16px 32px", display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1.4fr 1fr 1fr 1.4fr", gap: isMobile ? 28 : 44 } },
            React.createElement("div", null,
                React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 10, marginBottom: 16 } },
                    React.createElement(LOGO, null),
                    React.createElement("span", { style: { fontWeight: 700, fontSize: 15, color: G, fontFamily: "Georgia, serif" } }, "Natural Homes HN")),
                React.createElement("p", { style: { color: "#555", fontSize: 14, lineHeight: 1.7, fontFamily: "sans-serif", marginBottom: 20 } }, copy.footerAbout),
                React.createElement("div", { style: { display: "flex", gap: 10 } },
                    React.createElement("a", { href: CONFIG.instagram, target: "_blank", rel: "noopener noreferrer", "aria-label": "Instagram", style: { width: 38, height: 38, borderRadius: "50%", background: G, display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" } },
                        React.createElement(Icon, { name: "ig", size: 16, color: "#fff" })),
                    React.createElement("a", { href: `https://wa.me/${CONFIG.whatsappPhone}`, target: "_blank", rel: "noopener noreferrer", "aria-label": "WhatsApp", style: { width: 38, height: 38, borderRadius: "50%", background: G, display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" } },
                        React.createElement(Icon, { name: "whatsapp", size: 16, color: "#fff" })))),
            React.createElement("div", null,
                React.createElement("h4", { style: { fontSize: 11, fontFamily: "sans-serif", letterSpacing: 2, color: "#888", marginBottom: 20, fontWeight: 600 } }, t(lang, "navigation")),
                [["home", t(lang, "nav_home")], ["propiedades", t(lang, "nav_properties")], ["agregar", t(lang, "nav_add_property")], ["nosotros", t(lang, "nav_about")], ["servicios", t(lang, "nav_services")], ["testimonios", t(lang, "nav_testimonials")], ["contacto", t(lang, "nav_contact")]].map(([k, l]) => (React.createElement("button", { key: k, onClick: () => navigate(k), style: { display: "block", background: "none", border: "none", cursor: "pointer", fontSize: 14, fontFamily: "sans-serif", color: "#444", marginBottom: 12, padding: 0, textAlign: "left" } }, l)))),
            React.createElement("div", null,
                React.createElement("h4", { style: { fontSize: 11, fontFamily: "sans-serif", letterSpacing: 2, color: "#888", marginBottom: 20, fontWeight: 600 } }, t(lang, "contact")),
                [
                    { icon: "pin", lines: ["Tegucigalpa, Honduras"] },
                    { icon: "phone", lines: [CONFIG.phoneDisplay] },
                    { icon: "mail", lines: [CONFIG.email] },
                    { icon: "clock", lines: [lang === "en" ? "Mon – Fri: 8:00 – 18:00" : "Lun – Vie: 8:00 – 18:00", lang === "en" ? "Sat: 9:00 – 13:00" : "Sáb: 9:00 – 13:00"] },
                ].map((c, i) => (React.createElement("div", { key: i, style: { display: "flex", gap: 10, marginBottom: 14, alignItems: "flex-start" } },
                    React.createElement("span", { style: { color: G, marginTop: 1 } },
                        React.createElement(Icon, { name: c.icon, size: 15, color: G })),
                    React.createElement("div", null, c.lines.map((l, j) => React.createElement("p", { key: j, style: { margin: 0, fontSize: 13, fontFamily: "sans-serif", color: "#444", lineHeight: 1.6 } }, l))))))),
            React.createElement("div", null,
                React.createElement("h4", { style: { fontSize: 11, fontFamily: "sans-serif", letterSpacing: 2, color: "#888", marginBottom: 20, fontWeight: 600 } }, t(lang, "newsletter")),
                React.createElement("p", { style: { fontSize: 13, fontFamily: "sans-serif", color: "#555", lineHeight: 1.6, marginBottom: 16 } }, copy.newsletterText),
                React.createElement("form", { onSubmit: handleSubscribe },
                    React.createElement("label", { htmlFor: "newsletter-email", style: { position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap" } }, t(lang, "your_email")),
                    React.createElement("input", { id: "newsletter-email", name: "email", type: "email", required: true, value: email, onChange: e => { setEmail(e.target.value); setSubscribe("idle"); }, placeholder: t(lang, "your_email"), style: { width: "100%", padding: "12px 14px", border: "1px solid #ddd", borderRadius: 10, fontSize: 14, fontFamily: "sans-serif", marginBottom: 10, boxSizing: "border-box" } }),
                    React.createElement("button", { type: "submit", disabled: subscribe === "sending", style: { width: "100%", background: G, color: "#fff", border: "none", borderRadius: 10, padding: "12px", fontSize: 14, fontFamily: "sans-serif", fontWeight: 600, cursor: subscribe === "sending" ? "progress" : "pointer", opacity: subscribe === "sending" ? 0.75 : 1 } }, subscribe === "sending" ? (lang === "en" ? "Sending..." : "Enviando...") : t(lang, "subscribe")),
                    subscribe !== "idle" && subscribe !== "sending" && React.createElement("p", { role: "status", style: { margin: "10px 0 0", fontSize: 13, fontFamily: "sans-serif", color: subscribe === "sent" ? G : "#a10000" } }, subscribe === "sent"
                        ? (lang === "en" ? "Thanks! We will keep you posted." : "¡Gracias! Te mantendremos al tanto.")
                        : subscribe === "invalid"
                            ? (lang === "en" ? "Please check the email address." : "Revisa la dirección de correo.")
                            : (lang === "en" ? "It could not be sent. Please try again later." : "No se pudo enviar. Inténtalo más tarde."))))),
        React.createElement("div", { style: { borderTop: "1px solid #ddd", padding: "20px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, maxWidth: 1200, margin: "0 auto" } },
            React.createElement("p", { style: { margin: 0, fontSize: 13, fontFamily: "sans-serif", color: "#888" } },
                "\u00A9 2026 Natural Homes HN. ",
                lang === "en" ? "All rights reserved." : "Todos los derechos reservados."),
            React.createElement("div", { style: { display: "flex", gap: 24 } }, [copy.privacy, copy.terms].map(l => React.createElement("button", { key: l, style: { background: "none", border: "none", cursor: "pointer", fontSize: 13, fontFamily: "sans-serif", color: "#888" } }, l))))));
}
// ─── IMAGE CAROUSEL / WATERMARKS / FAVORITES ────────────────────────────────
/**
 * Foto con marca de agua.
 * `priority` marca la imagen principal de la ficha: esa se carga de inmediato y
 * el resto queda en carga diferida, de modo que un listado de 142 propiedades ya
 * no descarga 142 fotos de golpe.
 */
function WatermarkedImage({ src, alt, height = 220, radius = 12, sold = false, priority = false, lang = "es" }) {
    const [failed, setFailed] = useState(false);
    useEffect(() => { setFailed(false); }, [src]);
    return (React.createElement("div", { style: { position: "relative", width: "100%", height, overflow: "hidden", borderRadius: radius, background: "#eee" } },
        failed
            ? React.createElement("div", { style: { width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#999", fontFamily: "sans-serif", fontSize: 13, textAlign: "center", padding: 12 } }, lang === "en" ? "Photo unavailable" : "Foto no disponible")
            : React.createElement("img", { src: src, alt: alt || "", draggable: false, loading: priority ? "eager" : "lazy", decoding: "async", fetchpriority: priority ? "high" : "auto", onError: () => setFailed(true), style: { width: "100%", height: "100%", objectFit: "cover", display: "block", pointerEvents: "none" } }),
        React.createElement("div", { className: "nh-watermark", "aria-hidden": "true" }),
        sold && (React.createElement("div", { style: { position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" } },
            React.createElement("div", { style: { transform: "rotate(-18deg)", color: "rgba(210,0,0,0.58)", border: "6px solid rgba(210,0,0,0.58)", padding: "10px 28px", fontFamily: "Georgia, serif", fontWeight: 900, fontSize: 52, lineHeight: 1, letterSpacing: 3, textTransform: "uppercase" } }, "SOLD")))));
}
// Favoritos guardados en el navegador. Se leen una sola vez y no una vez por tarjeta.
const FAVORITES_KEY = "nh_favorites";

const favorites = {
    ids: (() => {
        try {
            const stored = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
            return new Set(Array.isArray(stored) ? stored : []);
        }
        catch {
            return new Set();
        }
    })(),
    has(id) {
        return this.ids.has(id);
    },
    toggle(id) {
        if (this.ids.has(id))
            this.ids.delete(id);
        else
            this.ids.add(id);
        try {
            localStorage.setItem(FAVORITES_KEY, JSON.stringify([...this.ids]));
        }
        catch { /* modo privado o almacenamiento lleno: el favorito solo dura la sesión */ }
        return this.ids.has(id);
    }
};

function PropertyImageCarousel({ p, height = 220, radius = 0, showSold = true, priority = false, lang = "es" }) {
    const images = useMemo(() => (p.images && p.images.length ? p.images : [p.image]).filter(Boolean), [p.images, p.image]);
    const [activeImg, setActiveImg] = useState(0);
    const touchStartX = useRef(null);
    const touchDeltaX = useRef(0);
    const pointerStartX = useRef(null);
    const pointerDeltaX = useRef(0);
    const didSwipe = useRef(false);
    const [favorite, setFavorite] = useState(() => favorites.has(p.id));
    const goTo = (e, next) => {
        e.stopPropagation();
        setActiveImg(prev => (prev + next + images.length) % images.length);
    };
    const moveImage = (next) => {
        if (images.length < 2)
            return;
        setActiveImg(prev => (prev + next + images.length) % images.length);
    };
    const handleTouchStart = (e) => {
        touchStartX.current = e.touches && e.touches[0] ? e.touches[0].clientX : null;
        touchDeltaX.current = 0;
        didSwipe.current = false;
    };
    const handleTouchMove = (e) => {
        if (touchStartX.current === null || !(e.touches && e.touches[0]))
            return;
        touchDeltaX.current = e.touches[0].clientX - touchStartX.current;
    };
    const handleTouchEnd = (e) => {
        if (Math.abs(touchDeltaX.current) > 42) {
            e.stopPropagation();
            didSwipe.current = true;
            moveImage(touchDeltaX.current < 0 ? 1 : -1);
        }
        touchStartX.current = null;
        touchDeltaX.current = 0;
    };
    const handlePointerDown = (e) => {
        if (e.pointerType === "mouse")
            return;
        pointerStartX.current = e.clientX;
        pointerDeltaX.current = 0;
        didSwipe.current = false;
    };
    const handlePointerMove = (e) => {
        if (pointerStartX.current === null || e.pointerType === "mouse")
            return;
        pointerDeltaX.current = e.clientX - pointerStartX.current;
    };
    const handlePointerUp = (e) => {
        if (pointerStartX.current === null || e.pointerType === "mouse")
            return;
        if (Math.abs(pointerDeltaX.current) > 38) {
            e.stopPropagation();
            didSwipe.current = true;
            moveImage(pointerDeltaX.current < 0 ? 1 : -1);
        }
        pointerStartX.current = null;
        pointerDeltaX.current = 0;
    };
    const handlePointerCancel = () => {
        pointerStartX.current = null;
        pointerDeltaX.current = 0;
    };
    const handleCarouselClick = (e) => {
        if (didSwipe.current) {
            e.stopPropagation();
            didSwipe.current = false;
        }
    };
    const toggleFavorite = (e) => {
        e.stopPropagation();
        setFavorite(favorites.toggle(p.id));
    };
    // El carrusel también se maneja con el teclado (flechas izquierda/derecha).
    const handleKeyDown = (e) => {
        if (images.length < 2)
            return;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
            e.preventDefault();
            e.stopPropagation();
            moveImage(e.key === "ArrowRight" ? 1 : -1);
        }
    };
    const prevLabel = lang === "en" ? "Previous photo" : "Foto anterior";
    const nextLabel = lang === "en" ? "Next photo" : "Foto siguiente";
    const favLabel = favorite
        ? (lang === "en" ? "Remove from favorites" : "Quitar de favoritos")
        : (lang === "en" ? "Add to favorites" : "Agregar a favoritos");
    return (React.createElement("div", { onClick: handleCarouselClick, onKeyDown: handleKeyDown, onTouchStart: handleTouchStart, onTouchMove: handleTouchMove, onTouchEnd: handleTouchEnd, onPointerDown: handlePointerDown, onPointerMove: handlePointerMove, onPointerUp: handlePointerUp, onPointerCancel: handlePointerCancel, role: images.length > 1 ? "group" : undefined, "aria-roledescription": images.length > 1 ? (lang === "en" ? "Photo carousel" : "Carrusel de fotos") : undefined, style: { position: "relative", touchAction: "pan-y", userSelect: "none", WebkitUserSelect: "none", cursor: images.length > 1 ? "grab" : "pointer" } },
        React.createElement(WatermarkedImage, { src: images[activeImg], alt: p.title, height: height, radius: radius, sold: showSold && isSoldProperty(p), priority: priority && activeImg === 0, lang: lang }),
        images.length > 1 && React.createElement(React.Fragment, null,
            React.createElement("button", { type: "button", "aria-label": prevLabel, onClick: (e) => goTo(e, -1), style: { position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", width: 34, height: 34, borderRadius: "50%", border: "1px solid rgba(255,255,255,0.72)", background: "rgba(0,0,0,0.22)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", backdropFilter: "blur(4px)" } },
                React.createElement(Icon, { name: "chevronLeft", size: 21, color: "#fff" })),
            React.createElement("button", { type: "button", "aria-label": nextLabel, onClick: (e) => goTo(e, 1), style: { position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", width: 34, height: 34, borderRadius: "50%", border: "1px solid rgba(255,255,255,0.72)", background: "rgba(0,0,0,0.22)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", backdropFilter: "blur(4px)" } },
                React.createElement(Icon, { name: "chevronRight", size: 21, color: "#fff" })),
            React.createElement("div", { style: { position: "absolute", left: "50%", bottom: 12, transform: "translateX(-50%)", display: "flex", gap: 6, background: "rgba(0,0,0,0.32)", padding: "5px 8px", borderRadius: 999 } }, images.map((_, i) => React.createElement("button", { key: i, type: "button", "aria-label": `${lang === "en" ? "Photo" : "Foto"} ${i + 1}`, "aria-current": activeImg === i ? "true" : undefined, onClick: (e) => { e.stopPropagation(); setActiveImg(i); }, style: { width: 8, height: 8, borderRadius: "50%", border: "none", padding: 0, cursor: "pointer", background: activeImg === i ? "#fff" : "rgba(255,255,255,0.46)" } })))),
        React.createElement("button", { type: "button", "aria-label": favLabel, "aria-pressed": favorite ? "true" : "false", onClick: toggleFavorite, style: { position: "absolute", right: 12, top: 12, width: 38, height: 38, borderRadius: "50%", border: "1px solid rgba(255,255,255,0.72)", background: favorite ? "rgba(200,20,20,0.82)" : "rgba(0,0,0,0.24)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", backdropFilter: "blur(4px)", boxShadow: "0 6px 16px rgba(0,0,0,0.18)" } }, favorite ? "♥" : React.createElement(Icon, { name: "heart", size: 21, color: "#fff" }))));
}
// ─── PROPERTY CARD ────────────────────────────────────────────────────────────
function PropCard({ p, navigate, list = false, lang = "es", priority = false }) {
    const { isMobile } = useViewport();
    // Algunas propiedades traen `areaLabel` y otras solo `area`; sin este respaldo
    // la tarjeta mostraba el texto "undefined m²".
    const areaValue = p.areaLabel || (p.area ? `${p.area} m²` : (lang === "en" ? "Consult" : "Consultar"));
    const bedLabel = lang === "en" ? "beds" : "hab.";
    const bathLabel = lang === "en" ? "baths" : "baños";
    const open = () => navigate("propiedad", p);
    // La tarjeta completa es clicable: se expone como enlace para teclado y lectores de pantalla.
    const cardA11y = {
        role: "link",
        tabIndex: 0,
        "aria-label": `${p.title} — ${p.locationShort || p.location || ""} — ${p.price || ""}`,
        onKeyDown: (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                open();
            }
        }
    };
    if (list)
        return (React.createElement("div", { onClick: open, ...cardA11y, style: { display: "flex", flexDirection: isMobile ? "column" : "row", gap: 0, background: "#fff", borderRadius: 12, overflow: "hidden", border: "1px solid #eee", cursor: "pointer", marginBottom: 16, boxShadow: "0 10px 26px rgba(0,0,0,0.04)" } },
            React.createElement("div", { style: { width: isMobile ? "100%" : 280, height: isMobile ? 220 : 190, flexShrink: 0 } },
                React.createElement(PropertyImageCarousel, { p: p, height: isMobile ? 220 : 190, radius: 0, lang: lang, priority: priority })),
            React.createElement("div", { style: { padding: "20px 24px", flex: 1 } },
                React.createElement("div", { style: { display: "flex", gap: 8, marginBottom: 10, flexWrap: "wrap" } },
                    React.createElement(Badge, { type: p.type, lang: lang }),
                    React.createElement("span", { style: { background: "#f7f4eb", color: "#6c5d2c", borderRadius: 999, padding: "4px 10px", fontSize: 12, fontWeight: 700 } }, getCategoryLabel(p.category, lang)),
                    React.createElement("span", { style: { background: isSoldProperty(p) ? "rgba(210,0,0,0.12)" : "rgba(42,92,20,0.10)", color: isSoldProperty(p) ? "#a10000" : G, borderRadius: 999, padding: "4px 10px", fontSize: 12, fontWeight: 700 } }, getAvailabilityLabel(getAvailabilityStatus(p), lang))),
                React.createElement("div", { style: { fontSize: 22, fontWeight: 700, color: G, fontFamily: "Georgia, serif", marginBottom: 4 } },
                    p.price,
                    React.createElement("span", { style: { fontSize: 14, fontWeight: 400, color: "#888" } }, p.priceNote)),
                React.createElement("div", { style: { fontSize: 17, fontWeight: 600, fontFamily: "sans-serif", color: "#111", marginBottom: 6 } }, p.title),
                React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 5, color: "#888", fontSize: 13, fontFamily: "sans-serif", marginBottom: 16 } },
                    React.createElement(Icon, { name: "pin", size: 13, color: "#888" }),
                    p.location),
                React.createElement("div", { style: { display: "flex", gap: 16, flexWrap: "wrap", fontSize: 13, fontFamily: "sans-serif", color: "#555" } },
                    p.beds > 0 && React.createElement("span", { style: { display: "flex", alignItems: "center", gap: 5 } },
                        React.createElement(Icon, { name: "bed", size: 14, color: "#888" }),
                        p.beds,
                        " ",
                        bedLabel),
                    p.baths > 0 && React.createElement("span", { style: { display: "flex", alignItems: "center", gap: 5 } },
                        React.createElement(Icon, { name: "bath", size: 14, color: "#888" }),
                        p.baths,
                        " ",
                        bathLabel),
                    React.createElement("span", { style: { display: "flex", alignItems: "center", gap: 5 } },
                        React.createElement(Icon, { name: "area", size: 14, color: "#888" }),
                        areaValue))),
            React.createElement("div", { style: { display: "flex", alignItems: "center", padding: isMobile ? "0 24px 20px" : "0 24px" } },
                React.createElement("button", { onClick: e => { e.stopPropagation(); navigate("propiedad", p); }, style: { background: "none", border: "none", cursor: "pointer", color: G, fontFamily: "sans-serif", fontSize: 14, fontWeight: 600, display: "flex", alignItems: "center", gap: 6 } },
                    lang === "en" ? "View more" : "Ver más",
                    " ",
                    React.createElement(Icon, { name: "arrow", size: 14, color: G })))));
    return (React.createElement("div", { onClick: open, ...cardA11y, style: { background: "#fff", borderRadius: 12, overflow: "hidden", border: "1px solid #eee", cursor: "pointer", transition: "transform 0.2s, box-shadow 0.2s", boxShadow: "0 10px 26px rgba(0,0,0,0.04)", height: "100%" }, onMouseEnter: e => { e.currentTarget.style.transform = "translateY(-4px)"; e.currentTarget.style.boxShadow = "0 12px 32px rgba(0,0,0,0.1)"; }, onMouseLeave: e => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = "0 10px 26px rgba(0,0,0,0.04)"; } },
        React.createElement("div", { style: { position: "relative" } },
            React.createElement(PropertyImageCarousel, { p: p, height: 220, radius: 0, lang: lang, priority: priority }),
            React.createElement("div", { style: { position: "absolute", top: 12, left: 12, display: "flex", gap: 8, flexWrap: "wrap" } },
                React.createElement(Badge, { type: p.type, lang: lang }),
                React.createElement("span", { style: { background: "rgba(255,255,255,0.95)", color: "#6c5d2c", borderRadius: 999, padding: "4px 10px", fontSize: 12, fontWeight: 700 } }, getCategoryLabel(p.category, lang)),
                React.createElement("span", { style: { background: isSoldProperty(p) ? "rgba(210,0,0,0.82)" : "rgba(255,255,255,0.95)", color: isSoldProperty(p) ? "#fff" : G, borderRadius: 999, padding: "4px 10px", fontSize: 12, fontWeight: 700 } }, getAvailabilityLabel(getAvailabilityStatus(p), lang)))),
        React.createElement("div", { style: { padding: 20 } },
            React.createElement("div", { style: { fontSize: 20, fontWeight: 700, color: G, fontFamily: "Georgia, serif", marginBottom: 4 } },
                p.price,
                React.createElement("span", { style: { fontSize: 13, fontWeight: 400, color: "#888" } }, p.priceNote)),
            React.createElement("div", { style: { fontSize: 16, fontWeight: 600, fontFamily: "sans-serif", color: "#111", marginBottom: 6 } }, p.title),
            React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 5, color: "#888", fontSize: 13, fontFamily: "sans-serif", marginBottom: 16 } },
                React.createElement(Icon, { name: "pin", size: 13, color: "#888" }),
                p.locationShort),
            React.createElement("div", { style: { borderTop: "1px solid #f0f0f0", paddingTop: 14, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" } },
                React.createElement("div", { style: { display: "flex", gap: 16, flexWrap: "wrap", fontSize: 13, fontFamily: "sans-serif", color: "#555" } },
                    p.beds > 0 && React.createElement("span", { style: { display: "flex", alignItems: "center", gap: 4 } },
                        React.createElement(Icon, { name: "bed", size: 13, color: "#888" }),
                        p.beds,
                        " ",
                        bedLabel),
                    p.baths > 0 && React.createElement("span", { style: { display: "flex", alignItems: "center", gap: 4 } },
                        React.createElement(Icon, { name: "bath", size: 13, color: "#888" }),
                        p.baths,
                        " ",
                        bathLabel),
                    React.createElement("span", { style: { display: "flex", alignItems: "center", gap: 4 } },
                        React.createElement(Icon, { name: "area", size: 13, color: "#888" }),
                        areaValue)),
                React.createElement("button", { onClick: e => { e.stopPropagation(); navigate("propiedad", p); }, style: { background: "none", border: "none", cursor: "pointer", color: G, fontFamily: "sans-serif", fontSize: 13, fontWeight: 600, display: "flex", alignItems: "center", gap: 4 } },
                    lang === "en" ? "View more" : "Ver más",
                    " ",
                    React.createElement(Icon, { name: "arrow", size: 13, color: G }))))));
}
// Leaflet solo hace falta en la vista de mapa, así que se carga bajo demanda:
// la primera carga del sitio ya no descarga ~160 KB que la mayoría no usa.
let leafletPromise = null;

function loadLeaflet() {
    if (window.L)
        return Promise.resolve(window.L);
    if (leafletPromise)
        return leafletPromise;
    leafletPromise = new Promise((resolve, reject) => {
        const css = document.createElement("link");
        css.rel = "stylesheet";
        css.href = CONFIG.leafletCss;
        document.head.appendChild(css);
        const script = document.createElement("script");
        script.src = CONFIG.leafletJs;
        script.async = true;
        script.onload = () => resolve(window.L);
        script.onerror = () => {
            leafletPromise = null;
            reject(new Error("No se pudo cargar el mapa"));
        };
        document.head.appendChild(script);
    });
    return leafletPromise;
}

function MapSearchView({ properties, selectedProperty, onSelect, onOpenProperty, lang = "es", isMobile = false }) {
    const mapNodeRef = useRef(null);
    const mapRef = useRef(null);
    const markerLayerRef = useRef(null);
    const [mapStatus, setMapStatus] = useState(window.L ? "ready" : "loading");
    // Los manejadores se guardan en refs para que el efecto de los marcadores no
    // se vuelva a ejecutar en cada render solo porque el padre creó funciones nuevas.
    const onSelectRef = useRef(onSelect);
    const onOpenRef = useRef(onOpenProperty);
    useEffect(() => { onSelectRef.current = onSelect; }, [onSelect]);
    useEffect(() => { onOpenRef.current = onOpenProperty; }, [onOpenProperty]);

    useEffect(() => {
        let cancelled = false;
        loadLeaflet()
            .then(() => { if (!cancelled) setMapStatus("ready"); })
            .catch(() => { if (!cancelled) setMapStatus("error"); });
        return () => { cancelled = true; };
    }, []);

    // Creación del mapa. Se hace una sola vez: cambiar de móvil a escritorio ya no
    // destruye y reconstruye el mapa (antes dejaba además la capa de pines colgada).
    useEffect(() => {
        if (mapStatus !== "ready" || mapRef.current || !mapNodeRef.current)
            return;
        const L = window.L;
        mapRef.current = L.map(mapNodeRef.current, { zoomControl: !isMobile, scrollWheelZoom: true })
            .setView(DEFAULT_COORDINATES, 11);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '&copy; OpenStreetMap contributors',
            maxZoom: 19
        }).addTo(mapRef.current);
        markerLayerRef.current = L.layerGroup().addTo(mapRef.current);
        return () => {
            if (mapRef.current)
                mapRef.current.remove();
            mapRef.current = null;
            markerLayerRef.current = null;
        };
    }, [mapStatus, isMobile]);

    // Pines: se redibujan cuando cambia el listado o la propiedad seleccionada.
    useEffect(() => {
        if (mapStatus !== "ready" || !mapRef.current || !markerLayerRef.current)
            return;
        const L = window.L;
        markerLayerRef.current.clearLayers();
        if (!properties.length) {
            mapRef.current.setView(DEFAULT_COORDINATES, 10);
            return;
        }
        const bounds = [];
        properties.forEach((property, index) => {
            const point = getPropertyMapPoint(property, index);
            bounds.push(point);
            const active = selectedProperty && selectedProperty.id === property.id;
            const marker = L.circleMarker(point, {
                radius: active ? 10 : 8,
                color: "#ffffff",
                weight: 2,
                fillColor: active ? G : ORANGE,
                fillOpacity: 0.95
            });
            // El texto del globo viene del catálogo: se escapa para que un título con
            // comillas o signos "<" no rompa el mapa.
            marker.bindTooltip(`<strong>${escapeHtml(property.title)}</strong><br/>${escapeHtml(property.price)}`, { direction: "top", opacity: 0.96 });
            marker.on("click", () => {
                // Al hacer click en un pin solo se selecciona la propiedad y se muestra la
                // vista previa. La ficha se abre cuando el usuario presiona "Ver propiedad".
                if (onSelectRef.current)
                    onSelectRef.current(property);
            });
            marker.addTo(markerLayerRef.current);
        });
        if (bounds.length === 1)
            mapRef.current.setView(bounds[0], 13);
        else
            mapRef.current.fitBounds(bounds, { padding: [32, 32] });
    }, [mapStatus, properties, selectedProperty]);
    return (React.createElement("div", { style: { background: "#fff", border: "1px solid #e7e1d8", borderRadius: 18, overflow: "hidden", boxShadow: "0 14px 36px rgba(0,0,0,0.08)" } },
        React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 16px", borderBottom: "1px solid #ece7e0", gap: 12 } },
            React.createElement("div", null,
                React.createElement("div", { style: { fontSize: 12, letterSpacing: 1.2, textTransform: "uppercase", color: "#8b857d", fontFamily: "sans-serif", marginBottom: 4 } }, lang === "en" ? "Map search" : "Búsqueda por mapa"),
                React.createElement("div", { style: { fontSize: 15, fontWeight: 700, color: "#1d1d1d", fontFamily: "sans-serif" } },
                    properties.length,
                    " ",
                    lang === "en" ? "properties visible" : "propiedades visibles")),
            selectedProperty && React.createElement("div", { style: { fontSize: 13, color: "#555", fontFamily: "sans-serif", textAlign: "right" } }, selectedProperty.locationShort)),
        React.createElement("div", { style: { position: "relative" } },
            React.createElement("div", { ref: mapNodeRef, role: "application", "aria-label": lang === "en" ? "Map of properties" : "Mapa de propiedades", style: { width: "100%", height: isMobile ? 390 : "calc(100vh - 260px)", minHeight: isMobile ? 390 : 540, background: "#eef2ea" } }),
            mapStatus !== "ready" && (React.createElement("div", { style: { position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 24, fontFamily: "sans-serif", fontSize: 14, color: mapStatus === "error" ? "#a10000" : "#666" } }, mapStatus === "error"
                ? (lang === "en" ? "The map could not be loaded. You can still browse the list view." : "No se pudo cargar el mapa. Puedes seguir viendo el listado.")
                : (lang === "en" ? "Loading map…" : "Cargando mapa…"))),
            selectedProperty && (React.createElement("div", { style: { position: "absolute", left: isMobile ? 12 : 18, right: isMobile ? 12 : "auto", bottom: isMobile ? 12 : 18, width: isMobile ? "auto" : 430, maxWidth: isMobile ? "none" : "calc(100% - 36px)", zIndex: 500, background: "rgba(255,255,255,0.97)", border: "1px solid #e7e1d8", borderRadius: 18, boxShadow: "0 16px 38px rgba(0,0,0,0.22)", padding: isMobile ? 10 : 12, display: "grid", gridTemplateColumns: isMobile ? "86px minmax(0,1fr)" : "96px minmax(0,1fr)", gap: 12, alignItems: "center", backdropFilter: "blur(8px)" } },
                React.createElement("img", { src: selectedProperty.image, alt: "", "aria-hidden": "true", loading: "lazy", decoding: "async", style: { width: isMobile ? 86 : 96, height: isMobile ? 76 : 86, objectFit: "cover", borderRadius: 14, background: "#eee" } }),
                React.createElement("div", { style: { minWidth: 0 } },
                    React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "start", gap: 8 } },
                        React.createElement("div", { style: { minWidth: 0 } },
                            React.createElement("div", { style: { fontFamily: "Georgia, serif", fontSize: 17, fontWeight: 700, color: "#1d1d1d", lineHeight: 1.15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, selectedProperty.title),
                            React.createElement("div", { style: { fontFamily: "sans-serif", fontSize: 12.5, color: "#666", marginTop: 4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" } }, selectedProperty.location)),
                        React.createElement("button", { onClick: () => onSelect && onSelect(null), "aria-label": lang === "en" ? "Close preview" : "Cerrar vista previa", style: { width: 28, height: 28, borderRadius: 999, border: "none", background: "#f1eee9", color: "#333", cursor: "pointer", fontSize: 18, lineHeight: 1 } }, "\u00D7")),
                    React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginTop: 9 } },
                        React.createElement("div", { style: { fontFamily: "sans-serif", fontWeight: 800, color: G, fontSize: 15 } },
                            selectedProperty.price,
                            selectedProperty.priceNote ? React.createElement("span", { style: { color: "#777", fontWeight: 500, fontSize: 12 } },
                                " ",
                                selectedProperty.priceNote) : null),
                        React.createElement("button", { onClick: () => onOpenProperty && onOpenProperty(selectedProperty), style: { background: G, color: "#fff", border: "none", borderRadius: 999, padding: "9px 12px", fontFamily: "sans-serif", fontSize: 12.5, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap" } }, lang === "en" ? "View" : "Ver propiedad"))))))));
}
// ─── PROPIEDADES PAGE ─────────────────────────────────────────────────────────
function PropiedadesPage({ navigate, lang = "es", initialFilters, welcomeHome = false }) {
    const { isMobile, isTablet } = useViewport();
    const [viewMode, setViewMode] = useState(isMobile ? "list" : "grid");
    // === [BUGFIX FILTROS] Sanitiza filtros recibidos para que nunca falten categories, location o availability. ===
    const [filters, setFilters] = useState(() => sanitizeSearchFilters(initialFilters, lang));
    const [draftFilters, setDraftFilters] = useState(() => sanitizeSearchFilters(initialFilters, lang));
    const [showPanel, setShowPanel] = useState(false);
    const [openSection, setOpenSection] = useState("price");
    const [selectedMapProperty, setSelectedMapProperty] = useState(null);
    const [sortBy, setSortBy] = useState("default");
    useEffect(() => {
        // === [BUGFIX FILTROS] Mantiene compatibilidad aunque localStorage tenga filtros antiguos. ===
        const next = sanitizeSearchFilters(initialFilters, lang);
        setFilters(next);
        setDraftFilters(next);
    }, [initialFilters, lang]);
    useEffect(() => {
        if (isMobile && viewMode === "grid")
            setViewMode("list");
    }, [isMobile, viewMode]);
    // Filtrado y ordenamiento recorren las 142 propiedades (con búsqueda de texto incluida),
    // así que se recalculan solo cuando cambian los filtros, el orden o el idioma,
    // no en cada render provocado por el mapa, el scroll o el redimensionado.
    const sorted = useMemo(() => {
        const filtered = PROPERTIES.filter(p => propertyMatchesAdvancedFilters(p, filters, lang));
        // Los precios "a consultar" se van siempre al final, en ambos sentidos del ordenamiento.
        const byPrice = (direction) => (a, b) => {
            const aPrice = getPriceNumber(a.price);
            const bPrice = getPriceNumber(b.price);
            if (aPrice === null && bPrice === null)
                return 0;
            if (aPrice === null)
                return 1;
            if (bPrice === null)
                return -1;
            return direction * (aPrice - bPrice);
        };
        if (sortBy === "az")
            return filtered.sort((a, b) => String(a.title || "").localeCompare(String(b.title || ""), lang));
        if (sortBy === "price_low")
            return filtered.sort(byPrice(1));
        if (sortBy === "price_high")
            return filtered.sort(byPrice(-1));
        return filtered;
    }, [filters, sortBy, lang]);
    // Contador en vivo del panel de filtros (usa el borrador, no los filtros aplicados).
    const liveCount = useMemo(() => PROPERTIES.filter(p => propertyMatchesAdvancedFilters(p, draftFilters, lang)).length, [draftFilters, lang]);
    const heroTitle = t(lang, "nav_properties");
    const heroText = welcomeHome
        ? (lang === "en" ? "Welcome to Natural Homes HN. Find your ideal property in Honduras." : "Bienvenido a Natural Homes HN. Encuentra tu propiedad ideal en Honduras.")
        : (lang === "en" ? "Find your ideal property in Honduras" : "Encuentra tu propiedad ideal en Honduras");
    // Mantiene una propiedad seleccionada en el mapa: si la actual deja de estar
    // en los resultados, pasa a la primera visible.
    useEffect(() => {
        setSelectedMapProperty(prev => {
            if (!sorted.length)
                return null;
            const stillVisible = prev && sorted.some(p => p.id === prev.id);
            return stillVisible ? prev : sorted[0];
        });
    }, [sorted]);
    const openPanelSection = (section) => {
        setDraftFilters(filters);
        setOpenSection(section);
        setShowPanel(true);
    };
    const handleApply = () => {
        setFilters(draftFilters);
        setShowPanel(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
    };
    const handleClear = () => {
        const base = makeInitialSearchFilters(lang);
        setDraftFilters(base);
        setFilters(base);
    };
    const renderNoResults = (React.createElement("div", { style: { background: "#fff", border: "1px solid #e8e2d9", borderRadius: 18, padding: isMobile ? "24px 18px" : "34px 28px", textAlign: "center" } },
        React.createElement("h3", { style: { margin: "0 0 10px", color: "#1d1d1d", fontFamily: "Georgia, serif", fontSize: 28 } }, lang === "en" ? "No matching properties" : "No hay propiedades que coincidan"),
        React.createElement("p", { style: { margin: 0, color: "#666", fontFamily: "sans-serif", fontSize: 15 } }, lang === "en" ? "Adjust your filters and try again." : "Ajusta los filtros y vuelve a intentarlo.")));
    return (React.createElement("div", null,
        React.createElement("div", { style: { paddingTop: 64 } },
            React.createElement("div", { style: { position: "relative", minHeight: 280, display: "flex", alignItems: "center", justifyContent: "center", padding: "48px 16px" } },
                React.createElement("img", { src: "https://images.unsplash.com/photo-1448630360428-65456885c650?w=1400&auto=format&fit=crop", alt: "", "aria-hidden": "true", loading: "lazy", decoding: "async", style: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" } }),
                React.createElement("div", { style: { position: "absolute", inset: 0, background: "rgba(0,0,0,0.56)" } }),
                React.createElement("div", { style: { position: "relative", textAlign: "center", maxWidth: 840 } },
                    React.createElement("h1", { style: { fontFamily: "Georgia, serif", fontSize: isMobile ? 38 : 52, fontWeight: 700, color: "#fff", margin: "0 0 8px" } }, heroTitle),
                    React.createElement("p", { style: { fontFamily: "sans-serif", fontSize: 16, color: "rgba(255,255,255,0.88)", margin: 0 } }, heroText)))),
        React.createElement("div", { style: { background: "#fff", borderBottom: "1px solid #eee", padding: isMobile ? "14px 12px" : "14px 18px", position: "sticky", top: 64, zIndex: 40 } },
            React.createElement("div", { style: { maxWidth: 1280, margin: "0 auto", display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" } },
                React.createElement(FilterChip, { label: `${lang === "en" ? "Filters" : "Filtros"}${countActiveFilters(filters, lang) ? ` (${countActiveFilters(filters, lang)})` : ""}`, onClick: () => openPanelSection("price"), icon: React.createElement(Icon, { name: "grid", size: 15, color: "#222" }), active: countActiveFilters(filters, lang) > 0 }),
                React.createElement(PropertySearchBox, { isMobile: isMobile, lang: lang, value: filters.keyword || "", onChange: (keyword) => {
                        const next = { ...filters, keyword };
                        setFilters(next);
                        setDraftFilters(next);
                    }, onSubmit: () => window.scrollTo({ top: 0, behavior: "smooth" }) }),
                React.createElement("div", { style: { marginLeft: "auto", display: "flex", gap: 8 } }, (isMobile ? [["list", lang === "en" ? "List" : "Lista"], ["map", lang === "en" ? "Map" : "Mapa"]] : [["grid", lang === "en" ? "Grid" : "Cuadrícula"], ["list", lang === "en" ? "List" : "Lista"], ["map", lang === "en" ? "Map" : "Mapa"]]).map(([m, label]) => (React.createElement("button", { key: m, onClick: () => setViewMode(m), style: { padding: "10px 14px", border: `1px solid ${viewMode === m ? G : "#ddd"}`, borderRadius: 10, background: viewMode === m ? G : "#fff", cursor: "pointer", display: "flex", alignItems: "center", gap: 8, fontFamily: "sans-serif", fontSize: 13, fontWeight: 600, color: viewMode === m ? "#fff" : "#444" } },
                    React.createElement(Icon, { name: m === "map" ? "map" : m, size: 16, color: viewMode === m ? "#fff" : "#666" }),
                    label))))),
            showPanel && React.createElement(FilterPanel, { openSection: openSection, setOpenSection: setOpenSection, draftFilters: draftFilters, setDraftFilters: setDraftFilters, lang: lang, resultCount: liveCount, onApply: handleApply, onClear: handleClear, onClose: () => setShowPanel(false), isMobile: isMobile })),
        React.createElement("div", { style: { maxWidth: 1280, margin: "0 auto", padding: isMobile ? "24px 16px" : "32px 28px" } },
            React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24, gap: 12, flexWrap: "wrap" } },
                React.createElement("p", { style: { fontFamily: "sans-serif", fontSize: 15, color: "#555", margin: 0 } },
                    React.createElement("strong", { style: { color: "#111" } }, sorted.length),
                    " ",
                    lang === "en" ? "properties found" : "propiedades encontradas"),
                React.createElement("div", { style: { display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" } },
                    React.createElement("label", { htmlFor: "sort-properties", style: { fontFamily: "sans-serif", fontSize: 14, color: "#666" } }, t(lang, "sort_by")),
                    React.createElement("select", { id: "sort-properties", value: sortBy, onChange: e => setSortBy(e.target.value), style: { padding: "10px 14px", borderRadius: 10, border: "1px solid #ddd", background: "#fff", color: "#222", fontFamily: "sans-serif", fontSize: 14, fontWeight: 500, cursor: "pointer", minWidth: isMobile ? 180 : 220 } },
                        React.createElement("option", { value: "default" }, t(lang, "sort_default")),
                        React.createElement("option", { value: "az" }, t(lang, "alphabetical")),
                        React.createElement("option", { value: "price_low" }, t(lang, "price_low")),
                        React.createElement("option", { value: "price_high" }, t(lang, "price_high"))),
                    countActiveFilters(filters, lang) > 0 && React.createElement("button", { onClick: handleClear, style: { background: "none", border: "none", cursor: "pointer", color: G, textDecoration: "underline", fontFamily: "sans-serif", fontSize: 14 } }, lang === "en" ? "Clear filters" : "Limpiar filtros"))),
            viewMode === "map" ? (sorted.length ? (isMobile ? (React.createElement("div", null,
                React.createElement(MapSearchView, { properties: sorted, selectedProperty: selectedMapProperty, onSelect: setSelectedMapProperty, onOpenProperty: (property) => navigate("propiedad", property), lang: lang, isMobile: true }),
                React.createElement("div", { style: { marginTop: 18, display: "grid", gap: 14 } }, sorted.map(p => (React.createElement("div", { key: p.id, onClick: () => setSelectedMapProperty(p), style: { borderRadius: 16, border: `1px solid ${selectedMapProperty && selectedMapProperty.id === p.id ? GOLD : "#ece7e0"}`, boxShadow: selectedMapProperty && selectedMapProperty.id === p.id ? "0 10px 24px rgba(0,0,0,0.08)" : "none" } },
                    React.createElement(PropCard, { p: p, navigate: navigate, list: true, lang: lang }))))))) : (React.createElement("div", { style: { display: "grid", gridTemplateColumns: "420px minmax(0, 1fr)", gap: 22, alignItems: "start" } },
                React.createElement("div", { style: { display: "grid", gap: 14, maxHeight: "calc(100vh - 230px)", overflowY: "auto", paddingRight: 6 } }, sorted.map(p => (React.createElement("div", { key: p.id, onClick: () => setSelectedMapProperty(p), style: { borderRadius: 16, border: `1px solid ${selectedMapProperty && selectedMapProperty.id === p.id ? GOLD : "#ece7e0"}`, boxShadow: selectedMapProperty && selectedMapProperty.id === p.id ? "0 10px 24px rgba(0,0,0,0.08)" : "none" } },
                    React.createElement(PropCard, { p: p, navigate: navigate, list: true, lang: lang }))))),
                React.createElement("div", { style: { position: "sticky", top: 142 } },
                    React.createElement(MapSearchView, { properties: sorted, selectedProperty: selectedMapProperty, onSelect: setSelectedMapProperty, onOpenProperty: (property) => navigate("propiedad", property), lang: lang }))))) : renderNoResults) : viewMode === "grid" ? (sorted.length ? (React.createElement("div", { style: { display: "grid", gridTemplateColumns: isMobile ? "1fr" : isTablet ? "repeat(2,1fr)" : "repeat(3,1fr)", gap: 28 } }, sorted.map((p, i) => React.createElement(PropCard, { key: p.id, p: p, navigate: navigate, lang: lang, priority: i < 6 })))) : renderNoResults) : (sorted.length ? React.createElement("div", null, sorted.map((p, i) => React.createElement(PropCard, { key: p.id, p: p, navigate: navigate, list: true, lang: lang, priority: i < 4 }))) : renderNoResults)),
        React.createElement(Footer, { navigate: navigate, lang: lang })));
}
// ─── NOSOTROS PAGE ────────────────────────────────────────────────────────────
function NosotrosPage({ navigate, lang = "es" }) {
    const { isMobile, isTablet } = useViewport();
    const TEAM = [
        { name: "Lucía Reyes", role: "Directora General", img: "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=300&auto=format&fit=crop" },
        { name: "Carlos Mejía", role: "Gerente de Ventas", img: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&auto=format&fit=crop" },
        { name: "Ana Torres", role: "Asesora Inmobiliaria", img: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=300&auto=format&fit=crop" },
        { name: "Mario Hernández", role: "Asesor Inmobiliario", img: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=300&auto=format&fit=crop" },
    ];
    return (React.createElement("div", null,
        React.createElement("div", { style: { paddingTop: 64 } },
            React.createElement("div", { style: { position: "relative", height: 240, display: "flex", alignItems: "center", justifyContent: "center" } },
                React.createElement("img", { src: "https://images.unsplash.com/photo-1560472355-536de3962603?w=1400&auto=format&fit=crop", alt: "", "aria-hidden": "true", loading: "lazy", decoding: "async", style: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" } }),
                React.createElement("div", { style: { position: "absolute", inset: 0, background: "rgba(0,0,0,0.55)" } }),
                React.createElement("div", { style: { position: "relative", textAlign: "center" } },
                    React.createElement("h1", { style: { fontFamily: "Georgia, serif", fontSize: isMobile ? 38 : 52, fontWeight: 700, color: "#fff", margin: "0 0 8px" } }, lang === "en" ? "About Us" : "Sobre Nosotros"),
                    React.createElement("p", { style: { fontFamily: "sans-serif", fontSize: 16, color: "rgba(255,255,255,0.85)", margin: 0 } }, lang === "en" ? "Meet the team behind Natural Homes HN" : "Conoce al equipo detrás de Natural Homes HN")))),
        React.createElement("section", { style: { maxWidth: 1200, margin: "0 auto", padding: isMobile ? "56px 16px" : "80px 48px" } },
            React.createElement("div", { style: { display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 64, alignItems: "center" } },
                React.createElement("div", { style: { position: "relative" } },
                    React.createElement("div", { style: { display: "inline-block", border: "2px solid #ddd", borderRadius: 30, padding: "8px 20px", marginBottom: 28 } },
                        React.createElement("span", { style: { fontFamily: "sans-serif", fontSize: 13, color: "#555" } }, lang === "en" ? "Our story" : "Nuestra Historia")),
                    React.createElement("img", { src: "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=800&auto=format&fit=crop", alt: "", "aria-hidden": "true", loading: "lazy", decoding: "async", style: { width: "100%", borderRadius: 16, display: "block" } })),
                React.createElement("div", null,
                    React.createElement("div", { style: { fontSize: 11, letterSpacing: 3, color: G, fontFamily: "sans-serif", fontWeight: 600, marginBottom: 16 } }, lang === "en" ? "WHO WE ARE" : "QUI\u00C9NES SOMOS"),
                    React.createElement("h2", { style: { fontFamily: "Georgia, serif", fontSize: isMobile ? 32 : 44, fontWeight: 700, color: "#111", margin: "0 0 24px", lineHeight: 1.15 } },
                        lang === "en" ? "More than 15 years" : "M\u00E1s de 15 a\u00F1os",
                        React.createElement("br", null),
                        lang === "en" ? "building dreams" : "construyendo sue\u00F1os"),
                    React.createElement("p", { style: { fontFamily: "sans-serif", fontSize: 16, color: "#444", lineHeight: 1.8, marginBottom: 16 } }, lang === "en" ? "Natural Homes HN was born with a clear mission: to make buying, selling and renting property in Honduras simple, transparent and trustworthy. From our beginnings in Tegucigalpa we have grown into one of the best known real estate agencies in the country." : "Natural Homes HN naci\u00F3 con una misi\u00F3n clara: hacer que el proceso de compra, venta y alquiler de propiedades en Honduras sea simple, transparente y confiable. Desde nuestros inicios en Tegucigalpa, hemos crecido hasta convertirnos en una de las agencias inmobiliarias m\u00E1s reconocidas del pa\u00EDs."),
                    React.createElement("p", { style: { fontFamily: "sans-serif", fontSize: 16, color: "#444", lineHeight: 1.8, marginBottom: 36 } }, lang === "en" ? "Our certified advisors combine deep knowledge of the local market with international best practice, so every client receives personalised, first-class service." : "Nuestro equipo de asesores certificados combina un profundo conocimiento del mercado local con las mejores pr\u00E1cticas internacionales, garantizando que cada cliente reciba un servicio personalizado y de primera calidad."),
                    React.createElement("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 32 } }, [{ n: "500+", l: lang === "en" ? "Properties sold" : "Propiedades Vendidas" }, { n: "1,200+", l: lang === "en" ? "Satisfied clients" : "Clientes Satisfechos" }, { n: "15+", l: lang === "en" ? "Years of experience" : "Años de Experiencia" }, { n: "98%", l: lang === "en" ? "Satisfaction rate" : "Tasa de Satisfacción" }].map((s, i) => (React.createElement("div", { key: i, style: { background: "#f8f9fa", borderRadius: 12, padding: "20px" } },
                        React.createElement("div", { style: { fontSize: 28, fontWeight: 700, color: G, fontFamily: "Georgia, serif" } }, s.n),
                        React.createElement("div", { style: { fontSize: 13, color: "#666", fontFamily: "sans-serif", marginTop: 4 } }, s.l))))),
                    React.createElement("button", { onClick: () => navigate("contacto"), style: { background: G, color: "#fff", border: "none", borderRadius: 30, padding: "14px 32px", fontFamily: "sans-serif", fontSize: 15, fontWeight: 600, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 8 } },
                        lang === "en" ? "Contact us " : "Cont\u00E1ctanos ",
                        React.createElement(Icon, { name: "arrow", size: 16, color: "#fff" }))))),
        React.createElement("section", { style: { background: BEIGE, padding: isMobile ? "56px 16px" : "80px 48px" } },
            React.createElement("div", { style: { maxWidth: 1200, margin: "0 auto", display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 32 } }, [
                { icon: "🎯", title: lang === "en" ? "Our mission" : "Nuestra Misión", text: lang === "en" ? "To make quality properties in Honduras easy to reach, with professional, transparent and personalised service that goes beyond what each client expects." : "Facilitar el acceso a propiedades de calidad en Honduras, brindando un servicio profesional, transparente y personalizado que supere las expectativas de cada cliente." },
                { icon: "🌟", title: lang === "en" ? "Our vision" : "Nuestra Visión", text: lang === "en" ? "To be the leading real estate agency in Honduras, known for service excellence, innovation in the sector and a positive impact on the communities we serve." : "Ser la agencia inmobiliaria líder de Honduras, reconocida por nuestra excelencia en el servicio, la innovación en el sector y el impacto positivo en las comunidades que servimos." },
            ].map((item, i) => (React.createElement("div", { key: i, style: { background: "#fff", borderRadius: 16, padding: "40px 36px" } },
                React.createElement("div", { style: { fontSize: isMobile ? 30 : 40, marginBottom: 20 } }, item.icon),
                React.createElement("h3", { style: { fontFamily: "Georgia, serif", fontSize: 26, fontWeight: 700, color: "#111", margin: "0 0 16px" } }, item.title),
                React.createElement("p", { style: { fontFamily: "sans-serif", fontSize: 15, color: "#555", lineHeight: 1.8, margin: 0 } }, item.text)))))),
        React.createElement("section", { style: { maxWidth: 1200, margin: "0 auto", padding: isMobile ? "56px 16px" : "80px 48px" } },
            React.createElement("div", { style: { textAlign: "center", marginBottom: 48 } },
                React.createElement("div", { style: { fontSize: 11, letterSpacing: 3, color: G, fontFamily: "sans-serif", fontWeight: 600, marginBottom: 12 } }, lang === "en" ? "OUR TEAM" : "NUESTRO EQUIPO"),
                React.createElement("h2", { style: { fontFamily: "Georgia, serif", fontSize: isMobile ? 30 : 40, fontWeight: 700, color: "#111", margin: 0 } },
                    lang === "en" ? "The professionals" : "Los profesionales",
                    React.createElement("br", null),
                    lang === "en" ? "behind the results" : "detr\u00E1s del \u00E9xito")),
            React.createElement("div", { style: { display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : isTablet ? "repeat(3,1fr)" : "repeat(4,1fr)", gap: 24 } }, TEAM.map((m, i) => (React.createElement("div", { key: i, style: { textAlign: "center" } },
                React.createElement("img", { src: m.img, alt: m.name, loading: "lazy", decoding: "async", width: 140, height: 140, style: { width: 140, height: 140, borderRadius: "50%", objectFit: "cover", marginBottom: 16, border: `4px solid ${BEIGE}` } }),
                React.createElement("h4", { style: { fontFamily: "Georgia, serif", fontSize: 18, fontWeight: 700, color: "#111", margin: "0 0 6px" } }, m.name),
                React.createElement("p", { style: { fontFamily: "sans-serif", fontSize: 14, color: G, margin: 0, fontWeight: 500 } }, m.role)))))),
        React.createElement(Footer, { navigate: navigate, lang: lang })));
}
// ─── SERVICIOS PAGE ───────────────────────────────────────────────────────────
function ServiciosPage({ navigate, lang = "es" }) {
    const { isMobile, isTablet } = useViewport();
    return (React.createElement("div", null,
        React.createElement("div", { style: { paddingTop: 64 } },
            React.createElement("div", { style: { position: "relative", height: 240, display: "flex", alignItems: "center", justifyContent: "center" } },
                React.createElement("img", { src: "https://images.unsplash.com/photo-1556761175-b413da4baf72?w=1400&auto=format&fit=crop", alt: "", "aria-hidden": "true", loading: "lazy", decoding: "async", style: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" } }),
                React.createElement("div", { style: { position: "absolute", inset: 0, background: "rgba(0,0,0,0.5)" } }),
                React.createElement("div", { style: { position: "relative", textAlign: "center" } },
                    React.createElement("h1", { style: { fontFamily: "Georgia, serif", fontSize: isMobile ? 38 : 52, fontWeight: 700, color: "#fff", margin: "0 0 8px" } }, lang === "en" ? "Our Services" : "Nuestros Servicios"),
                    React.createElement("p", { style: { fontFamily: "sans-serif", fontSize: 16, color: "rgba(255,255,255,0.85)", margin: 0 } }, lang === "en" ? "Comprehensive solutions for your real estate needs" : "Soluciones integrales para tus necesidades inmobiliarias")))),
        React.createElement("section", { style: { maxWidth: 1200, margin: "0 auto", padding: isMobile ? "56px 16px" : "80px 48px" } },
            React.createElement("div", { style: { textAlign: "center", marginBottom: 56 } },
                React.createElement("div", { style: { fontSize: 11, letterSpacing: 3, color: G, fontFamily: "sans-serif", fontWeight: 600, marginBottom: 12 } }, lang === "en" ? "WHAT WE OFFER" : "LO QUE OFRECEMOS"),
                React.createElement("h2", { style: { fontFamily: "Georgia, serif", fontSize: isMobile ? 30 : 40, fontWeight: 700, color: "#111", margin: "0 0 16px" } },
                    lang === "en" ? "Services designed" : "Servicios dise\u00F1ados",
                    React.createElement("br", null),
                    lang === "en" ? "for you" : "para ti"),
                React.createElement("p", { style: { fontFamily: "sans-serif", fontSize: 16, color: "#666", lineHeight: 1.7 } }, lang === "en" ? "A complete portfolio of real estate services with the highest quality standards." : "Ofrecemos un portafolio completo de servicios inmobiliarios con los m\u00E1s altos est\u00E1ndares de calidad.")),
            React.createElement("div", { style: { display: "grid", gridTemplateColumns: isMobile ? "1fr" : isTablet ? "repeat(2,1fr)" : "repeat(3,1fr)", gap: 32 } }, SERVICES.map((s, i) => (React.createElement("div", { key: i, style: { background: "#fff", borderRadius: 16, padding: "40px 32px", border: "1px solid #eee", transition: "all 0.2s" }, onMouseEnter: e => { e.currentTarget.style.borderColor = G; e.currentTarget.style.boxShadow = "0 8px 24px rgba(42,92,20,0.1)"; }, onMouseLeave: e => { e.currentTarget.style.borderColor = "#eee"; e.currentTarget.style.boxShadow = ""; } },
                React.createElement("div", { style: { fontSize: isMobile ? 32 : 44, marginBottom: 20 } }, s.icon),
                React.createElement("h3", { style: { fontFamily: "Georgia, serif", fontSize: 22, fontWeight: 700, color: "#111", margin: "0 0 12px" } }, lang === "en" ? (s.titleEn || s.title) : s.title),
                React.createElement("p", { style: { fontFamily: "sans-serif", fontSize: 14, color: "#666", lineHeight: 1.8, margin: "0 0 24px" } }, lang === "en" ? (s.descEn || s.desc) : s.desc),
                React.createElement("button", { onClick: () => navigate("contacto"), style: { background: "none", border: "none", cursor: "pointer", color: G, fontFamily: "sans-serif", fontSize: 14, fontWeight: 600, display: "flex", alignItems: "center", gap: 6, padding: 0 } },
                    lang === "en" ? "Learn more " : "Saber m\u00E1s ",
                    React.createElement(Icon, { name: "arrow", size: 14, color: G }))))))),
        React.createElement("section", { style: { background: BEIGE, padding: isMobile ? "56px 16px" : "80px 48px" } },
            React.createElement("div", { style: { maxWidth: 1200, margin: "0 auto" } },
                React.createElement("div", { style: { textAlign: "center", marginBottom: 56 } },
                    React.createElement("div", { style: { fontSize: 11, letterSpacing: 3, color: G, fontFamily: "sans-serif", fontWeight: 600, marginBottom: 12 } }, lang === "en" ? "HOW IT WORKS" : "C\u00D3MO FUNCIONA"),
                    React.createElement("h2", { style: { fontFamily: "Georgia, serif", fontSize: isMobile ? 30 : 40, fontWeight: 700, color: "#111", margin: 0 } }, lang === "en" ? "A simple, transparent process" : "Proceso simple y transparente")),
                React.createElement("div", { style: { display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : isTablet ? "repeat(2,1fr)" : "repeat(4,1fr)", gap: 32, position: "relative" } }, [
                    { step: "01", title: lang === "en" ? "First conversation" : "Consulta inicial", desc: lang === "en" ? "You tell us what you need and your budget." : "Nos cuentas tus necesidades y presupuesto." },
                    { step: "02", title: lang === "en" ? "Tailored search" : "Búsqueda personalizada", desc: lang === "en" ? "We shortlist the best options for you." : "Seleccionamos las mejores opciones para ti." },
                    { step: "03", title: lang === "en" ? "Visits and assessment" : "Visitas y evaluación", desc: lang === "en" ? "We go with you to every visit and assessment." : "Te acompañamos en cada visita y evaluación." },
                    { step: "04", title: lang === "en" ? "Successful closing" : "Cierre exitoso", desc: lang === "en" ? "We handle all the paperwork up to signing." : "Gestionamos todos los trámites hasta la firma." },
                ].map((item, i) => (React.createElement("div", { key: i, style: { textAlign: "center" } },
                    React.createElement("div", { style: { width: 64, height: 64, background: G, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px", fontFamily: "Georgia, serif", fontSize: 22, fontWeight: 700, color: "#fff" } }, item.step),
                    React.createElement("h4", { style: { fontFamily: "Georgia, serif", fontSize: 18, fontWeight: 700, color: "#111", margin: "0 0 10px" } }, item.title),
                    React.createElement("p", { style: { fontFamily: "sans-serif", fontSize: 14, color: "#666", lineHeight: 1.7, margin: 0 } }, item.desc))))))),
        React.createElement("section", { style: { padding: isMobile ? "48px 16px" : "60px 48px" } },
            React.createElement("div", { style: { maxWidth: 1100, margin: "0 auto", background: G, borderRadius: 20, padding: isMobile ? "40px 20px" : "60px 80px", textAlign: "center" } },
                React.createElement("h2", { style: { fontFamily: "Georgia, serif", fontSize: isMobile ? 32 : 42, fontWeight: 700, color: "#fff", margin: "0 0 16px" } }, lang === "en" ? "Need personalised advice?" : "\u00BFNecesitas asesor\u00EDa personalizada?"),
                React.createElement("p", { style: { fontFamily: "sans-serif", fontSize: 17, color: "rgba(255,255,255,0.85)", marginBottom: 36 } }, lang === "en" ? "Our team is ready to help. Get in touch today for a free consultation." : "Nuestro equipo est\u00E1 listo para ayudarte. Cont\u00E1ctanos hoy y recibe una consulta gratuita."),
                React.createElement("button", { onClick: () => navigate("contacto"), style: { background: "#fff", color: G, border: "none", borderRadius: 30, padding: "14px 36px", fontFamily: "sans-serif", fontSize: 15, fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 8 } },
                    lang === "en" ? "Request a free consultation " : "Solicitar Consulta Gratuita ",
                    React.createElement(Icon, { name: "arrow", size: 16, color: G })))),
        React.createElement(Footer, { navigate: navigate, lang: lang })));
}
// ─── TESTIMONIOS PAGE ─────────────────────────────────────────────────────────
function TestimoniosPage({ navigate, lang = "es" }) {
    const { isMobile, isTablet } = useViewport();
    const [msgName, setMsgName] = useState("");
    const [msgEmail, setMsgEmail] = useState("");
    const [msgText, setMsgText] = useState("");
    // "idle" | "sending" | "sent" | "error"
    const [status, setStatus] = useState("idle");
    const [error, setError] = useState("");
    const sent = status === "sent";
    // Antes solo se mostraba el "gracias": el testimonio no llegaba a ningún lado.
    const submitTestimonial = async (e) => {
        e.preventDefault();
        if (status === "sending")
            return;
        if (!msgName.trim() || !msgText.trim()) {
            setError(lang === "en" ? "Please add your name and your experience." : "Escribe tu nombre y tu experiencia.");
            return;
        }
        if (msgEmail && !isValidEmail(msgEmail)) {
            setError(lang === "en" ? "Please check the email address." : "Revisa la dirección de correo.");
            return;
        }
        setError("");
        setStatus("sending");
        try {
            await submitToFormspree({ _subject: "Nuevo testimonio", origen: "Testimonios", idioma: lang, nombre: msgName.trim(), email: msgEmail.trim(), testimonio: msgText.trim() });
            setStatus("sent");
        }
        catch {
            setStatus("error");
            setError(lang === "en" ? "We could not send it. Please try again later." : "No se pudo enviar. Inténtalo más tarde.");
        }
    };
    return (React.createElement("div", null,
        React.createElement("div", { style: { paddingTop: 64 } },
            React.createElement("div", { style: { position: "relative", height: 280, display: "flex", alignItems: "center", justifyContent: "center", background: "#111" } },
                React.createElement("div", { style: { position: "relative", textAlign: "center" } },
                    React.createElement("h1", { style: { fontFamily: "Georgia, serif", fontSize: isMobile ? 38 : 56, fontWeight: 700, color: "#fff", margin: "0 0 12px" } }, lang === "en" ? "Testimonials" : "Testimonios"),
                    React.createElement("p", { style: { fontFamily: "sans-serif", fontSize: 16, color: "rgba(255,255,255,0.75)", margin: 0 } }, lang === "en" ? "What our satisfied clients say" : "Lo que dicen nuestros clientes satisfechos")))),
        React.createElement("section", { style: { maxWidth: 1200, margin: "0 auto", padding: isMobile ? "56px 16px" : "80px 48px" } },
            React.createElement("div", { style: { textAlign: "center", marginBottom: 56 } },
                React.createElement("div", { style: { fontSize: 11, letterSpacing: 3, color: G, fontFamily: "sans-serif", fontWeight: 600, marginBottom: 12 } }, lang === "en" ? "REAL REVIEWS" : "OPINIONES REALES"),
                React.createElement("h2", { style: { fontFamily: "Georgia, serif", fontSize: isMobile ? 32 : 44, fontWeight: 700, color: "#111", margin: 0 } }, lang === "en" ? "Clients who trust us" : "Clientes que conf\u00EDan en nosotros")),
            React.createElement("div", { style: { display: "grid", gridTemplateColumns: isMobile ? "1fr" : isTablet ? "repeat(2,1fr)" : "repeat(3,1fr)", gap: 28 } }, TESTIMONIALS.map((t, i) => (React.createElement("div", { key: i, style: { background: "#fff", borderRadius: 16, padding: "32px 28px", border: "1px solid #eee" } },
                React.createElement(StarRow, { n: t.stars }),
                React.createElement("p", { style: { fontFamily: "sans-serif", fontSize: 14, color: "#444", lineHeight: 1.8, margin: "16px 0 24px", fontStyle: "italic" } },
                    "\"",
                    t.text,
                    "\""),
                React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 12 } },
                    React.createElement("img", { src: t.img, alt: t.name, loading: "lazy", decoding: "async", width: 48, height: 48, style: { width: 48, height: 48, borderRadius: "50%", objectFit: "cover" } }),
                    React.createElement("div", null,
                        React.createElement("div", { style: { fontFamily: "sans-serif", fontWeight: 600, color: "#111", fontSize: 15 } }, t.name),
                        React.createElement("div", { style: { fontFamily: "sans-serif", fontSize: 13, color: G } }, lang === "en" ? (t.roleEn || t.role) : t.role)))))))),
        React.createElement("section", { style: { background: BEIGE, padding: isMobile ? "48px 16px" : "60px 48px" } },
            React.createElement("div", { style: { maxWidth: 900, margin: "0 auto", display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(4,1fr)", gap: 32, textAlign: "center" } }, [{ n: "1,200+", l: lang === "en" ? "Happy families" : "Familias felices" }, { n: "98%", l: lang === "en" ? "Satisfaction rate" : "Tasa de satisfacción" }, { n: "500+", l: lang === "en" ? "Properties sold" : "Propiedades vendidas" }, { n: "15+", l: lang === "en" ? "Years of experience" : "Años de experiencia" }].map((s, i) => (React.createElement("div", { key: i },
                React.createElement("div", { style: { fontSize: isMobile ? 28 : 36, fontWeight: 700, color: G, fontFamily: "Georgia, serif" } }, s.n),
                React.createElement("div", { style: { fontSize: 14, color: "#666", fontFamily: "sans-serif", marginTop: 8 } }, s.l)))))),
        React.createElement("section", { style: { padding: isMobile ? "48px 16px" : "60px 48px" } },
            React.createElement("div", { style: { maxWidth: 1100, margin: "0 auto", background: "#111", borderRadius: 20, padding: isMobile ? "40px 20px" : "60px 80px", textAlign: "center" } },
                React.createElement("div", { style: { fontSize: 11, letterSpacing: 3, color: "rgba(255,255,255,0.5)", fontFamily: "sans-serif", fontWeight: 600, marginBottom: 16 } }, lang === "en" ? "ALREADY WORKED WITH US?" : "\u00BFYA TRABAJASTE CON NOSOTROS?"),
                React.createElement("h2", { style: { fontFamily: "Georgia, serif", fontSize: isMobile ? 32 : 42, fontWeight: 700, color: "#fff", margin: "0 0 16px" } }, lang === "en" ? "Share your experience" : "Comparte tu experiencia"),
                React.createElement("p", { style: { fontFamily: "sans-serif", fontSize: 17, color: "rgba(255,255,255,0.75)", marginBottom: 36 } }, lang === "en" ? "Your feedback helps us improve and helps more Honduran families find their ideal home." : "Tu opini\u00F3n nos ayuda a mejorar y a que m\u00E1s familias hondure\u00F1as encuentren su hogar ideal."),
                !sent ? (React.createElement("form", { onSubmit: submitTestimonial, noValidate: true },
                    React.createElement("div", { style: { display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 16, maxWidth: 600, margin: "0 auto 16px" } },
                        React.createElement("input", { value: msgName, onChange: e => setMsgName(e.target.value), required: true, autoComplete: "name", "aria-label": lang === "en" ? "Your name" : "Tu nombre", placeholder: lang === "en" ? "Your name" : "Tu nombre", style: { padding: "12px 16px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.2)", background: "rgba(255,255,255,0.1)", color: "#fff", fontFamily: "sans-serif", fontSize: 14 } }),
                        React.createElement("input", { value: msgEmail, onChange: e => setMsgEmail(e.target.value), type: "email", autoComplete: "email", "aria-label": lang === "en" ? "Your email" : "Tu correo", placeholder: "tu@correo.com", style: { padding: "12px 16px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.2)", background: "rgba(255,255,255,0.1)", color: "#fff", fontFamily: "sans-serif", fontSize: 14 } })),
                    React.createElement("textarea", { value: msgText, onChange: e => setMsgText(e.target.value), required: true, "aria-label": lang === "en" ? "Your experience" : "Tu experiencia", placeholder: lang === "en" ? "Tell us about your experience..." : "Cu\u00E9ntanos tu experiencia...", rows: "4", style: { width: "100%", maxWidth: 600, padding: "12px 16px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.2)", background: "rgba(255,255,255,0.1)", color: "#fff", fontFamily: "sans-serif", fontSize: 14, resize: "vertical", boxSizing: "border-box", marginBottom: 20 } }),
                    error && React.createElement("p", { role: "alert", style: { color: "#ffb4b4", fontFamily: "sans-serif", fontSize: 14, marginBottom: 16 } }, error),
                    React.createElement("button", { type: "submit", disabled: status === "sending", style: { background: GOLD, color: "#fff", border: "none", borderRadius: 30, padding: "14px 36px", fontFamily: "sans-serif", fontSize: 15, fontWeight: 600, cursor: status === "sending" ? "progress" : "pointer", opacity: status === "sending" ? 0.75 : 1, display: "inline-flex", alignItems: "center", gap: 8 } },
                        React.createElement(Icon, { name: "mail", size: 16, color: "#fff" }),
                        status === "sending"
                            ? (lang === "en" ? "Sending..." : "Enviando...")
                            : (lang === "en" ? "Send my testimonial" : "Enviar mi Testimonio")))) : (React.createElement("div", { role: "status", style: { color: "#fff", fontFamily: "sans-serif", fontSize: 18 } }, lang === "en"
                    ? `\u2705 Thank you for sharing your testimonial, ${msgName}!`
                    : `\u2705 \u00A1Gracias por compartir tu testimonio, ${msgName}!`)))),
        React.createElement(Footer, { navigate: navigate, lang: lang })));
}
// ─── AGREGAR PROPIEDAD PAGE ──────────────────────────────────────────────────
function AgregarPropiedadPage({ navigate, lang = "es" }) {
    const { isMobile } = useViewport();
    const [form, setForm] = useState({
        ownerName: "", ownerPhone: "", ownerEmail: "",
        transaction: "", category: "", title: "", location: "", price: "",
        bedrooms: "", bathrooms: "", parking: "", area: "",
        features: "", description: ""
    });
    const update = (key, value) => setForm(prev => ({ ...prev, [key]: value }));
    const requiredReady = form.ownerName && form.ownerPhone && form.transaction && form.category && form.location;
    const buildMessage = () => {
        const empty = lang === "en" ? "Not specified" : "No especificado";
        const lines = lang === "en" ? [
            "Hello Natural Homes HN, I would like to list my property.",
            "",
            "OWNER INFORMATION",
            `Name: ${form.ownerName || empty}`,
            `Phone: ${form.ownerPhone || empty}`,
            `Email: ${form.ownerEmail || empty}`,
            "",
            "PROPERTY INFORMATION",
            `Transaction: ${form.transaction || empty}`,
            `Property type: ${form.category || empty}`,
            `Title/name: ${form.title || empty}`,
            `Location: ${form.location || empty}`,
            `Price: ${form.price || empty}`,
            `Bedrooms: ${form.bedrooms || empty}`,
            `Bathrooms: ${form.bathrooms || empty}`,
            `Parking spaces: ${form.parking || empty}`,
            `Area: ${form.area || empty}`,
            `Features: ${form.features || empty}`,
            "",
            `Description: ${form.description || empty}`,
            "",
            "Please contact me to review the property and publish it."
        ] : [
            "Hola Natural Homes HN, quiero agregar mi propiedad.",
            "",
            "DATOS DEL PROPIETARIO",
            `Nombre: ${form.ownerName || empty}`,
            `Teléfono: ${form.ownerPhone || empty}`,
            `Correo: ${form.ownerEmail || empty}`,
            "",
            "DATOS DE LA PROPIEDAD",
            `Operación: ${form.transaction || empty}`,
            `Tipo de propiedad: ${form.category || empty}`,
            `Título/nombre: ${form.title || empty}`,
            `Ubicación: ${form.location || empty}`,
            `Precio: ${form.price || empty}`,
            `Habitaciones: ${form.bedrooms || empty}`,
            `Baños: ${form.bathrooms || empty}`,
            `Parqueos: ${form.parking || empty}`,
            `Área: ${form.area || empty}`,
            `Características: ${form.features || empty}`,
            "",
            `Descripción: ${form.description || empty}`,
            "",
            "Por favor contáctenme para revisar la propiedad y publicarla."
        ];
        return lines.join("\n");
    };
    const whatsappHref = `https://wa.me/${CONFIG.whatsappPhone}?text=${encodeURIComponent(buildMessage())}`;
    const inputStyle = { width: "100%", padding: "13px 14px", border: "1px solid #ddd", borderRadius: 10, fontFamily: "sans-serif", fontSize: 14, boxSizing: "border-box", outline: "none", background: "#fff" };
    const labelStyle = { display: "block", fontSize: 13, fontFamily: "sans-serif", color: "#555", marginBottom: 7, fontWeight: 600 };
    const field = (key, label, placeholder, type = "text") => (React.createElement("div", null,
        React.createElement("label", { style: labelStyle }, label),
        React.createElement("input", { type: type, value: form[key], onChange: e => update(key, e.target.value), placeholder: placeholder, style: inputStyle })));
    const select = (key, label, options) => (React.createElement("div", null,
        React.createElement("label", { style: labelStyle }, label),
        React.createElement("div", { style: { position: "relative" } },
            React.createElement("select", { value: form[key], onChange: e => update(key, e.target.value), style: { ...inputStyle, paddingRight: 38, appearance: "none" } },
                React.createElement("option", { value: "" }, lang === "en" ? "Select..." : "Seleccionar..."),
                options.map(opt => React.createElement("option", { key: opt, value: opt }, opt))),
            React.createElement("div", { style: { position: "absolute", right: 13, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" } },
                React.createElement(Icon, { name: "chevron", size: 16, color: "#777" })))));
    return (React.createElement("div", null,
        React.createElement("div", { style: { paddingTop: 64 } },
            React.createElement("section", { style: { position: "relative", minHeight: isMobile ? 360 : 430, display: "flex", alignItems: "center", overflow: "hidden" } },
                React.createElement("img", { src: "https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=1600&auto=format&fit=crop", alt: "", "aria-hidden": "true", loading: "lazy", decoding: "async", style: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" } }),
                React.createElement("div", { style: { position: "absolute", inset: 0, background: "linear-gradient(90deg, rgba(0,0,0,0.78), rgba(0,0,0,0.42), rgba(0,0,0,0.18))" } }),
                React.createElement("div", { style: { position: "relative", maxWidth: 1200, margin: "0 auto", padding: isMobile ? "58px 16px" : "70px 48px", width: "100%" } },
                    React.createElement("div", { style: { maxWidth: 650 } },
                        React.createElement("div", { style: { fontSize: 11, letterSpacing: 3, color: GOLD, fontFamily: "sans-serif", fontWeight: 800, marginBottom: 18 } }, lang === "en" ? "LIST YOUR PROPERTY" : "AGREGA TU PROPIEDAD"),
                        React.createElement("h1", { style: { fontFamily: "Georgia, serif", fontSize: isMobile ? 40 : 62, lineHeight: 1.05, color: "#fff", margin: "0 0 18px", fontWeight: 800 } }, lang === "en" ? "Publish your property with Natural Homes HN" : "Publica tu propiedad con Natural Homes HN"),
                        React.createElement("p", { style: { fontFamily: "sans-serif", fontSize: isMobile ? 16 : 18, color: "rgba(255,255,255,0.86)", lineHeight: 1.7, margin: 0 } }, lang === "en" ? "Complete the basic details and send them directly by WhatsApp. Our team will review the information and contact you to continue the listing process." : "Completa los datos básicos y envíalos directamente por WhatsApp. Nuestro equipo revisará la información y te contactará para continuar el proceso de publicación."))))),
        React.createElement("section", { style: { background: BEIGE, padding: isMobile ? "44px 16px" : "70px 48px" } },
            React.createElement("div", { style: { maxWidth: 1160, margin: "0 auto", display: "grid", gridTemplateColumns: isMobile ? "1fr" : "0.85fr 1.25fr", gap: isMobile ? 28 : 46, alignItems: "start" } },
                React.createElement("aside", { style: { background: "#fff", borderRadius: 22, padding: isMobile ? 22 : 30, boxShadow: "0 18px 45px rgba(0,0,0,0.07)", border: "1px solid #eee" } },
                    React.createElement("div", { style: { width: 54, height: 54, borderRadius: 16, background: "#f0f7eb", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 18 } },
                        React.createElement(Icon, { name: "house", size: 25, color: G })),
                    React.createElement("h2", { style: { fontFamily: "Georgia, serif", fontSize: isMobile ? 28 : 34, color: "#111", margin: "0 0 14px" } }, lang === "en" ? "How it works" : "¿Cómo funciona?"),
                    React.createElement("p", { style: { fontFamily: "sans-serif", color: "#555", fontSize: 15, lineHeight: 1.75, marginBottom: 22 } }, lang === "en" ? "This form prepares a WhatsApp message with all the property information. You only need to review it and press send." : "Este formulario prepara un mensaje de WhatsApp con toda la información de la propiedad. Solo tienes que revisarlo y presionar enviar."),
                    [
                        lang === "en" ? "Fill in owner and property details." : "Llena los datos del propietario y de la propiedad.",
                        lang === "en" ? "Press the WhatsApp button." : "Presiona el botón de WhatsApp.",
                        lang === "en" ? "Our team contacts you to verify photos, price and publication details." : "Nuestro equipo te contacta para verificar fotos, precio y detalles de publicación."
                    ].map((txt, i) => React.createElement("div", { key: i, style: { display: "flex", gap: 12, alignItems: "flex-start", marginBottom: 15 } },
                        React.createElement("span", { style: { width: 28, height: 28, borderRadius: 999, background: G, color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center", fontFamily: "sans-serif", fontSize: 13, fontWeight: 800, flexShrink: 0 } }, i + 1),
                        React.createElement("p", { style: { margin: 0, color: "#444", fontFamily: "sans-serif", fontSize: 14, lineHeight: 1.6 } }, txt)))),
                React.createElement("div", { style: { background: "#fff", borderRadius: 24, padding: isMobile ? 22 : 34, boxShadow: "0 20px 55px rgba(0,0,0,0.08)", border: "1px solid #eee" } },
                    React.createElement("h3", { style: { fontFamily: "Georgia, serif", fontSize: isMobile ? 28 : 34, color: "#111", margin: "0 0 8px" } }, lang === "en" ? "Property information" : "Información de la propiedad"),
                    React.createElement("p", { style: { fontFamily: "sans-serif", fontSize: 14, color: "#666", lineHeight: 1.6, margin: "0 0 26px" } }, lang === "en" ? "Fields marked with * are recommended so we can contact you quickly." : "Los campos con * son recomendados para poder contactarte rápidamente."),
                    React.createElement("div", { style: { marginBottom: 28 } },
                        React.createElement("h4", { style: { fontFamily: "sans-serif", fontSize: 14, letterSpacing: 1.4, color: G, margin: "0 0 16px", fontWeight: 800 } }, lang === "en" ? "OWNER" : "PROPIETARIO"),
                        React.createElement("div", { style: { display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(3, 1fr)", gap: 16 } },
                            field("ownerName", lang === "en" ? "Full name *" : "Nombre completo *", lang === "en" ? "Your name" : "Tu nombre"),
                            field("ownerPhone", lang === "en" ? "Phone / WhatsApp *" : "Teléfono / WhatsApp *", "+504 0000-0000"),
                            field("ownerEmail", lang === "en" ? "Email" : "Correo", "tu@correo.com", "email"))),
                    React.createElement("div", null,
                        React.createElement("h4", { style: { fontFamily: "sans-serif", fontSize: 14, letterSpacing: 1.4, color: G, margin: "0 0 16px", fontWeight: 800 } }, lang === "en" ? "PROPERTY" : "PROPIEDAD"),
                        React.createElement("div", { style: { display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(2, 1fr)", gap: 16 } },
                            select("transaction", lang === "en" ? "Transaction *" : "Operación *", lang === "en" ? ["For Sale", "Rent"] : ["En Venta", "Alquiler"]),
                            select("category", lang === "en" ? "Property type *" : "Tipo de propiedad *", lang === "en" ? ["House", "Apartment", "Land", "Commercial space", "Office", "Warehouse", "Building", "Farm"] : ["Casa", "Apartamento", "Terreno", "Local Comercial", "Oficina", "Bodega", "Edificio", "Finca"]),
                            field("title", lang === "en" ? "Listing title" : "Título del anuncio", lang === "en" ? "Example: House with pool in Santa Lucía" : "Ej: Casa con piscina en Santa Lucía"),
                            field("location", lang === "en" ? "Location *" : "Ubicación *", lang === "en" ? "City, neighborhood or reference point" : "Ciudad, colonia o punto de referencia"),
                            field("price", lang === "en" ? "Price" : "Precio", lang === "en" ? "$ / Lps / negotiable" : "$ / Lps / negociable"),
                            field("area", lang === "en" ? "Area" : "Área", lang === "en" ? "m², varas² or lot size" : "m², varas² o tamaño del terreno"),
                            field("bedrooms", lang === "en" ? "Bedrooms" : "Habitaciones", "3", "number"),
                            field("bathrooms", lang === "en" ? "Bathrooms" : "Baños", "2", "number"),
                            field("parking", lang === "en" ? "Parking spaces" : "Parqueos", "2", "number"),
                            field("features", lang === "en" ? "Main features" : "Características principales", lang === "en" ? "Pool, security, terrace, cistern..." : "Piscina, seguridad, terraza, cisterna...")),
                        React.createElement("div", { style: { marginTop: 16 } },
                            React.createElement("label", { style: labelStyle }, lang === "en" ? "Description" : "Descripción"),
                            React.createElement("textarea", { value: form.description, onChange: e => update("description", e.target.value), rows: "5", placeholder: lang === "en" ? "Describe the property, distribution, nearby places, condition, amenities..." : "Describe la propiedad, distribución, lugares cercanos, estado, amenidades...", style: { ...inputStyle, resize: "vertical", minHeight: 120 } }))),
                    React.createElement("a", { href: whatsappHref, target: "_blank", rel: "noopener noreferrer", onClick: (e) => { if (!requiredReady) {
                            e.preventDefault();
                            alert(lang === "en" ? "Please complete at least name, phone, transaction, property type and location." : "Completa al menos nombre, teléfono, operación, tipo de propiedad y ubicación.");
                        } }, style: { marginTop: 26, width: "100%", minHeight: 56, borderRadius: 999, background: G, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", gap: 10, textDecoration: "none", fontFamily: "sans-serif", fontSize: 16, fontWeight: 800, boxShadow: "0 12px 26px rgba(42,92,20,0.24)" } },
                        React.createElement(Icon, { name: "whatsapp", size: 20, color: "#fff" }),
                        " ",
                        lang === "en" ? "Send property by WhatsApp" : "Enviar propiedad por WhatsApp")))),
        React.createElement(Footer, { navigate: navigate, lang: lang })));
}
// ─── CONTACTO PAGE ────────────────────────────────────────────────────────────
function ContactoPage({ navigate, lang = "es" }) {
    const { isMobile } = useViewport();
    const [form, setForm] = useState({ name: "", email: "", phone: "", subject: "", message: "" });
    // "idle" | "sending" | "sent" | "error"
    const [status, setStatus] = useState("idle");
    const [error, setError] = useState("");
    const update = (k, v) => setForm(f => ({ ...f, [k]: v }));
    const copy = lang === "en" ? {
        heroTitle: "Contact Us",
        heroText: "We are here to help you find the ideal property",
        eyebrow: "INFORMATION",
        title: "Let's talk about your next property",
        intro: "Our team of experts is available to answer your questions and guide you through the process.",
        address: "Address", phone: "Phone", email: "Email", hours: "Hours",
        hoursLines: ["Mon – Fri: 8:00 – 18:00", "Sat: 9:00 – 13:00"],
        formTitle: "Send us a message",
        name: "Full name *", namePlaceholder: "Your name",
        emailLabel: "Email *", phoneLabel: "Phone",
        subject: "Subject *", subjectPlaceholder: "Select...",
        subjects: ["Buying a property", "Rental", "Selling a property", "Investment advice", "Other"],
        message: "Message", messagePlaceholder: "Tell us about the property you are looking for...",
        send: "Send message", sending: "Sending...",
        sentTitle: "Message sent!", sentText: name => `Thank you ${name}, our team will contact you within 24 hours.`,
        again: "Send another message",
        errorRequired: "Please complete name, email, subject and message.",
        errorEmail: "Please check the email address.",
        errorSend: "We could not send your message. Please try again or write to us on WhatsApp.",
        whatsapp: "Write on WhatsApp"
    } : {
        heroTitle: "Contáctanos",
        heroText: "Estamos aquí para ayudarte a encontrar tu propiedad ideal",
        eyebrow: "INFORMACIÓN",
        title: "Hablemos de tu próxima propiedad",
        intro: "Nuestro equipo de expertos está disponible para responder todas tus preguntas y guiarte en el proceso.",
        address: "Dirección", phone: "Teléfono", email: "Correo", hours: "Horario",
        hoursLines: ["Lun – Vie: 8:00 – 18:00", "Sáb: 9:00 – 13:00"],
        formTitle: "Envíanos un mensaje",
        name: "Nombre completo *", namePlaceholder: "Tu nombre",
        emailLabel: "Correo electrónico *", phoneLabel: "Teléfono",
        subject: "Asunto *", subjectPlaceholder: "Seleccionar...",
        subjects: ["Compra de propiedad", "Alquiler", "Venta de propiedad", "Asesoría de inversión", "Otro"],
        message: "Mensaje", messagePlaceholder: "Cuéntanos sobre la propiedad que buscas...",
        send: "Enviar mensaje", sending: "Enviando...",
        sentTitle: "¡Mensaje enviado!", sentText: name => `Gracias ${name}, nuestro equipo se pondrá en contacto contigo en menos de 24 horas.`,
        again: "Enviar otro mensaje",
        errorRequired: "Completa nombre, correo, asunto y mensaje.",
        errorEmail: "Revisa la dirección de correo.",
        errorSend: "No pudimos enviar tu mensaje. Inténtalo de nuevo o escríbenos por WhatsApp.",
        whatsapp: "Escribir por WhatsApp"
    };
    const charCount = form.message.length;
    // El formulario ahora envía de verdad: antes solo mostraba "¡Mensaje enviado!"
    // sin mandar nada a ningún lado, así que los mensajes se perdían.
    const handleSubmit = async (e) => {
        e.preventDefault();
        if (status === "sending")
            return;
        if (!form.name.trim() || !form.email.trim() || !form.subject || !form.message.trim()) {
            setError(copy.errorRequired);
            return;
        }
        if (!isValidEmail(form.email)) {
            setError(copy.errorEmail);
            return;
        }
        setError("");
        setStatus("sending");
        try {
            await submitToFormspree({
                _subject: `Contacto web: ${form.subject}`,
                origen: "Formulario de contacto",
                idioma: lang,
                nombre: form.name.trim(),
                email: form.email.trim(),
                telefono: form.phone.trim(),
                asunto: form.subject,
                mensaje: form.message.trim()
            });
            setStatus("sent");
        }
        catch {
            setStatus("error");
            setError(copy.errorSend);
        }
    };
    const whatsappHref = `https://wa.me/${CONFIG.whatsappPhone}?text=${encodeURIComponent(`${form.name ? form.name + ": " : ""}${form.message || (lang === "en" ? "Hello, I would like information." : "Hola, quiero información.")}`)}`;
    const labelStyle = { display: "block", fontSize: 13, fontFamily: "sans-serif", color: "#555", marginBottom: 6 };
    const inputStyle = { width: "100%", padding: "12px 14px", border: "1px solid #ddd", borderRadius: 8, fontFamily: "sans-serif", fontSize: 14, boxSizing: "border-box" };
    return (React.createElement("div", null,
        React.createElement("div", { style: { paddingTop: 64 } },
            React.createElement("div", { style: { position: "relative", height: 240, display: "flex", alignItems: "center", justifyContent: "center" } },
                React.createElement("img", { src: "https://images.unsplash.com/photo-1497366216548-37526070297c?w=1400&auto=format&fit=crop", alt: "", "aria-hidden": "true", loading: "lazy", decoding: "async", style: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" } }),
                React.createElement("div", { style: { position: "absolute", inset: 0, background: "rgba(0,0,0,0.55)" } }),
                React.createElement("div", { style: { position: "relative", textAlign: "center" } },
                    React.createElement("h1", { style: { fontFamily: "Georgia, serif", fontSize: isMobile ? 38 : 52, fontWeight: 700, color: "#fff", margin: "0 0 8px" } }, copy.heroTitle),
                    React.createElement("p", { style: { fontFamily: "sans-serif", fontSize: 16, color: "rgba(255,255,255,0.85)", margin: 0 } }, copy.heroText)))),
        React.createElement("div", { style: { maxWidth: 1200, margin: "0 auto", padding: isMobile ? "56px 16px" : "80px 48px" } },
            React.createElement("div", { style: { display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1.4fr", gap: isMobile ? 40 : 64 } },
                React.createElement("div", null,
                    React.createElement("div", { style: { fontSize: 11, letterSpacing: 3, color: G, fontFamily: "sans-serif", fontWeight: 600, marginBottom: 16 } }, copy.eyebrow),
                    React.createElement("h2", { style: { fontFamily: "Georgia, serif", fontSize: isMobile ? 30 : 38, fontWeight: 700, color: "#111", margin: "0 0 16px", lineHeight: 1.2 } }, copy.title),
                    React.createElement("p", { style: { fontFamily: "sans-serif", fontSize: 15, color: "#555", lineHeight: 1.8, marginBottom: 36 } }, copy.intro),
                    [
                        { icon: "pin", title: copy.address, lines: ["Tegucigalpa, Honduras", "Col. Lomas del Guijarro"] },
                        { icon: "phone", title: copy.phone, lines: [CONFIG.phoneDisplay] },
                        { icon: "mail", title: copy.email, lines: [CONFIG.email] },
                        { icon: "clock", title: copy.hours, lines: copy.hoursLines },
                    ].map((item, i) => (React.createElement("div", { key: i, style: { display: "flex", gap: 16, marginBottom: 24, alignItems: "flex-start" } },
                        React.createElement("div", { style: { width: 44, height: 44, background: "#f0f7eb", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 } },
                            React.createElement(Icon, { name: item.icon, size: 18, color: G })),
                        React.createElement("div", null,
                            React.createElement("div", { style: { fontFamily: "sans-serif", fontWeight: 600, color: "#111", fontSize: 15, marginBottom: 4 } }, item.title),
                            item.lines.map((l, j) => React.createElement("p", { key: j, style: { margin: 0, fontFamily: "sans-serif", fontSize: 14, color: "#555", lineHeight: 1.6 } }, l)))))),
                    React.createElement("div", { style: { display: "flex", gap: 10, marginTop: 16 } },
                        React.createElement("a", { href: CONFIG.instagram, target: "_blank", rel: "noopener noreferrer", "aria-label": "Instagram", style: { width: 40, height: 40, borderRadius: "50%", background: G, display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" } },
                            React.createElement(Icon, { name: "ig", size: 16, color: "#fff" })),
                        React.createElement("a", { href: `https://wa.me/${CONFIG.whatsappPhone}`, target: "_blank", rel: "noopener noreferrer", "aria-label": "WhatsApp", style: { width: 40, height: 40, borderRadius: "50%", background: G, display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" } },
                            React.createElement(Icon, { name: "whatsapp", size: 16, color: "#fff" })))),
                React.createElement("div", null, status !== "sent" ? (React.createElement("form", { onSubmit: handleSubmit, noValidate: true },
                    React.createElement("h3", { style: { fontFamily: "Georgia, serif", fontSize: 26, fontWeight: 700, color: "#111", margin: "0 0 28px" } }, copy.formTitle),
                    React.createElement("div", { style: { display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 16, marginBottom: 16 } },
                        React.createElement("div", null,
                            React.createElement("label", { htmlFor: "contact-name", style: labelStyle }, copy.name),
                            React.createElement("input", { id: "contact-name", name: "name", autoComplete: "name", required: true, value: form.name, onChange: e => update("name", e.target.value), placeholder: copy.namePlaceholder, style: inputStyle })),
                        React.createElement("div", null,
                            React.createElement("label", { htmlFor: "contact-email", style: labelStyle }, copy.emailLabel),
                            React.createElement("input", { id: "contact-email", name: "email", type: "email", autoComplete: "email", required: true, value: form.email, onChange: e => update("email", e.target.value), placeholder: "tu@correo.com", style: inputStyle }))),
                    React.createElement("div", { style: { display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 16, marginBottom: 16 } },
                        React.createElement("div", null,
                            React.createElement("label", { htmlFor: "contact-phone", style: labelStyle }, copy.phoneLabel),
                            React.createElement("input", { id: "contact-phone", name: "phone", type: "tel", autoComplete: "tel", value: form.phone, onChange: e => update("phone", e.target.value), placeholder: "+504 0000-0000", style: inputStyle })),
                        React.createElement("div", null,
                            React.createElement("label", { htmlFor: "contact-subject", style: labelStyle }, copy.subject),
                            React.createElement("div", { style: { position: "relative" } },
                                React.createElement("select", { id: "contact-subject", name: "subject", required: true, value: form.subject, onChange: e => update("subject", e.target.value), style: { ...inputStyle, padding: "12px 36px 12px 14px", appearance: "none", background: "#fff" } },
                                    React.createElement("option", { value: "" }, copy.subjectPlaceholder),
                                    copy.subjects.map(o => React.createElement("option", { key: o, value: o }, o))),
                                React.createElement("div", { style: { position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" } },
                                    React.createElement(Icon, { name: "chevron", size: 16, color: "#888" }))))),
                    React.createElement("div", { style: { marginBottom: 24 } },
                        React.createElement("label", { htmlFor: "contact-message", style: labelStyle }, `${copy.message} * (${charCount}/500)`),
                        React.createElement("textarea", { id: "contact-message", name: "message", required: true, value: form.message, onChange: e => update("message", e.target.value), rows: "6", placeholder: copy.messagePlaceholder, maxLength: 500, style: { ...inputStyle, resize: "vertical" } })),
                    error && React.createElement("p", { role: "alert", style: { margin: "0 0 16px", color: "#a10000", fontFamily: "sans-serif", fontSize: 14 } }, error),
                    React.createElement("button", { type: "submit", disabled: status === "sending", style: { width: "100%", background: G, color: "#fff", border: "none", borderRadius: 10, padding: "16px", fontFamily: "sans-serif", fontSize: 16, fontWeight: 600, cursor: status === "sending" ? "progress" : "pointer", opacity: status === "sending" ? 0.75 : 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 10 } },
                        status === "sending" && React.createElement("span", { className: "nh-spinner", "aria-hidden": "true" }),
                        status === "sending" ? copy.sending : copy.send),
                    status === "error" && React.createElement("a", { href: whatsappHref, target: "_blank", rel: "noopener noreferrer", style: { marginTop: 12, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, textDecoration: "none", color: G, fontFamily: "sans-serif", fontSize: 14, fontWeight: 700 } },
                        React.createElement(Icon, { name: "whatsapp", size: 16, color: G }),
                        copy.whatsapp))) : (React.createElement("div", { role: "status", style: { textAlign: "center", padding: "80px 40px", background: "#f0f7eb", borderRadius: 16 } },
                    React.createElement("div", { style: { fontSize: 64, marginBottom: 16 } }, "✅"),
                    React.createElement("h3", { style: { fontFamily: "Georgia, serif", fontSize: 26, fontWeight: 700, color: G, margin: "0 0 12px" } }, copy.sentTitle),
                    React.createElement("p", { style: { fontFamily: "sans-serif", fontSize: 15, color: "#555", lineHeight: 1.7 } }, copy.sentText(form.name)),
                    React.createElement("button", { onClick: () => { setStatus("idle"); setError(""); setForm({ name: "", email: "", phone: "", subject: "", message: "" }); }, style: { marginTop: 24, background: G, color: "#fff", border: "none", borderRadius: 30, padding: "12px 28px", fontFamily: "sans-serif", fontSize: 14, cursor: "pointer" } }, copy.again)))))),
        React.createElement(Footer, { navigate: navigate, lang: lang })));
}
// ─── PROPERTY DETAIL PAGE ─────────────────────────────────────────────────────
function PropiedadPage({ property, navigate, lang = "es" }) {
    const p = property || {};
    // === [BUGFIX DETALLE PROPIEDADES]
    // Normaliza imágenes y features para evitar pantalla blanca si una propiedad nueva viene incompleta.
    const safeImages = Array.isArray(p.images) && p.images.length ? p.images : [p.image || "img/default.png"];
    const safeFeatures = Array.isArray(p.features) ? p.features : [];
    const [activeImg, setActiveImg] = useState(0);
    const [showPhone, setShowPhone] = useState(false);
    const { isMobile, isTablet } = useViewport();
    const similar = PROPERTIES.filter(x => x.id !== p.id && (x.category === p.category || x.type === p.type)).slice(0, 3);
    const displayPrice = p.salePrice || p.price;
    return (React.createElement("div", null,
        React.createElement("div", { style: { paddingTop: 64 } },
            React.createElement("div", { style: { maxWidth: 1200, margin: "0 auto", padding: isMobile ? "16px" : "20px 48px" } },
                React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 8, fontSize: 14, fontFamily: "sans-serif", color: "#888" } },
                    React.createElement("button", { onClick: () => navigate("home"), style: { background: "none", border: "none", cursor: "pointer", color: "#888", fontSize: 14, padding: 0 } }, t(lang, "nav_home")),
                    React.createElement(Icon, { name: "chevronRight", size: 14, color: "#ccc" }),
                    React.createElement("button", { onClick: () => navigate("propiedades"), style: { background: "none", border: "none", cursor: "pointer", color: "#888", fontSize: 14, padding: 0 } }, t(lang, "nav_properties")),
                    React.createElement(Icon, { name: "chevronRight", size: 14, color: "#ccc" }),
                    React.createElement("span", { style: { color: "#333", fontWeight: 500 } }, p.title),
                    React.createElement("div", { style: { marginLeft: "auto" } },
                        React.createElement("button", { onClick: () => navigate("propiedades"), style: { background: "none", border: "none", cursor: "pointer", color: "#555", fontFamily: "sans-serif", fontSize: 14, display: "flex", alignItems: "center", gap: 6 } },
                            React.createElement(Icon, { name: "arrowLeft", size: 14, color: "#555" }),
                            " ",
                            t(lang, "back"))))),
            React.createElement("div", { style: { maxWidth: 1200, margin: "0 auto", padding: isMobile ? "0 16px 16px" : "0 48px 20px" } },
                React.createElement("div", { style: { display: "flex", gap: 10, marginBottom: 12 } },
                    React.createElement(Badge, { type: p.type, lang: lang }),
                    React.createElement("span", { style: { background: "#f0f0f0", color: "#555", fontSize: 12, padding: "4px 12px", borderRadius: 20, fontFamily: "sans-serif", fontWeight: 500 } }, getCategoryLabel(p.category, lang))),
                React.createElement("h1", { style: { fontFamily: "Georgia, serif", fontSize: isMobile ? 28 : 36, fontWeight: 700, color: "#111", margin: "0 0 8px" } }, p.title),
                React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 6, color: "#888", fontFamily: "sans-serif", fontSize: 14 } },
                    React.createElement(Icon, { name: "pin", size: 14, color: "#888" }),
                    p.location)),
            React.createElement("div", { style: { maxWidth: 1200, margin: "0 auto", padding: isMobile ? "0 16px 24px" : "0 48px 40px", display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 380px", gap: 16, alignItems: "start" } },
                React.createElement("div", null,
                    React.createElement("div", { style: { marginBottom: 8 } },
                        React.createElement(WatermarkedImage, { src: safeImages[Math.min(activeImg, safeImages.length - 1)], alt: p.title, height: isMobile ? 280 : 500, radius: 12, sold: isSoldProperty(p), priority: true, lang: lang })),
                    React.createElement("div", { style: { display: "flex", gap: 8 } }, safeImages.map((img, i) => (React.createElement("button", { key: i, type: "button", onClick: () => setActiveImg(i), "aria-label": `${lang === "en" ? "Photo" : "Foto"} ${i + 1}`, "aria-current": activeImg === i ? "true" : undefined, style: { padding: 0, background: "none", border: `2px solid ${activeImg === i ? G : "transparent"}`, borderRadius: 8, cursor: "pointer", lineHeight: 0 } },
                        React.createElement("img", { src: img, alt: "", loading: "lazy", decoding: "async", width: 80, height: 60, style: { width: 80, height: 60, objectFit: "cover", borderRadius: 6, display: "block", opacity: activeImg === i ? 1 : 0.7 } })))))),
                React.createElement("div", { style: { background: "#fff", border: "1px solid #eee", borderRadius: 16, padding: "28px", position: isMobile ? "static" : "sticky", top: 80 } },
                    React.createElement("div", { style: { fontSize: 32, fontWeight: 700, color: G, fontFamily: "Georgia, serif", marginBottom: 4 } },
                        displayPrice,
                        p.priceNote && !p.salePrice ? React.createElement("span", { style: { fontSize: 16, fontWeight: 400, color: "#888" } }, p.priceNote) : ""),
                    React.createElement("div", { style: { display: "flex", gap: 8, flexWrap: "wrap" } },
                        React.createElement(Badge, { type: p.type, lang: lang }),
                        React.createElement("span", { style: { background: isSoldProperty(p) ? "rgba(210,0,0,0.12)" : "rgba(42,92,20,0.10)", color: isSoldProperty(p) ? "#a10000" : G, fontSize: 12, padding: "4px 12px", borderRadius: 20, fontFamily: "sans-serif", fontWeight: 700 } }, getAvailabilityLabel(getAvailabilityStatus(p), lang))),
                    React.createElement("div", { style: { borderTop: "1px solid #f0f0f0", margin: "20px 0" } }),
                    p.agent && (React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 12, marginBottom: 20 } },
                        React.createElement("img", { src: p.agent.img, alt: "", "aria-hidden": "true", loading: "lazy", decoding: "async", style: { width: 48, height: 48, borderRadius: "50%", objectFit: "cover" } }),
                        React.createElement("div", null,
                            React.createElement("div", { style: { fontFamily: "sans-serif", fontWeight: 600, color: "#111", fontSize: 15 } }, p.agent.name),
                            React.createElement("div", { style: { fontFamily: "sans-serif", fontSize: 13, color: "#888" } }, p.agent.role)))),
                    React.createElement("a", { href: getWhatsAppLink(p, lang), target: "_blank", rel: "noopener noreferrer", style: { width: "100%", textDecoration: "none", background: G, color: "#fff", border: "none", borderRadius: 10, padding: "14px", fontFamily: "sans-serif", fontSize: 15, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginBottom: 10 } },
                        React.createElement(Icon, { name: "whatsapp", size: 18, color: "#fff" }),
                        " ",
                        t(lang, "whatsapp_consult")),
                    (showPhone
                        ? React.createElement("a", { href: `tel:+${CONFIG.whatsappPhone}`, style: { width: "100%", background: "#fff", color: "#111", border: "1px solid #ddd", borderRadius: 10, padding: "12px", fontFamily: "sans-serif", fontSize: 15, fontWeight: 600, textDecoration: "none", display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginBottom: 10 } },
                            React.createElement(Icon, { name: "phone", size: 16, color: "#555" }),
                            " ",
                            CONFIG.phoneDisplay)
                        : React.createElement("button", { type: "button", onClick: () => setShowPhone(true), style: { width: "100%", background: "#fff", color: "#111", border: "1px solid #ddd", borderRadius: 10, padding: "12px", fontFamily: "sans-serif", fontSize: 15, fontWeight: 500, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginBottom: 10 } },
                            React.createElement(Icon, { name: "phone", size: 16, color: "#555" }),
                            " ",
                            t(lang, "see_phone"))))),
            React.createElement("div", { style: { maxWidth: 1200, margin: "0 auto", padding: isMobile ? "0 16px 24px" : "0 48px 40px" } },
                React.createElement("div", { style: { background: "#fff", border: "1px solid #eee", borderRadius: 12, display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : (p.beds ? "1fr 1fr 1fr 1fr" : "1fr 1fr"), padding: "28px" } },
                    p.beds && (React.createElement(React.Fragment, null,
                        React.createElement("div", { style: { textAlign: "center", borderRight: "1px solid #eee", padding: "0 24px" } },
                            React.createElement("div", { style: { fontSize: 32, fontWeight: 700, color: "#111", fontFamily: "sans-serif" } }, p.beds),
                            React.createElement("div", { style: { fontSize: 13, color: "#888", fontFamily: "sans-serif", marginTop: 4 } }, t(lang, "bedrooms"))),
                        React.createElement("div", { style: { textAlign: "center", borderRight: "1px solid #eee", padding: "0 24px" } },
                            React.createElement("div", { style: { fontSize: 32, fontWeight: 700, color: "#111", fontFamily: "sans-serif" } }, p.baths),
                            React.createElement("div", { style: { fontSize: 13, color: "#888", fontFamily: "sans-serif", marginTop: 4 } }, t(lang, "bathrooms"))))),
                    React.createElement("div", { style: { textAlign: "center", borderRight: p.beds ? "1px solid #eee" : "none", padding: "0 24px" } },
                        React.createElement("div", { style: { fontSize: 32, fontWeight: 700, color: "#111", fontFamily: "sans-serif" } }, p.areaLabel || p.area),
                        React.createElement("div", { style: { fontSize: 13, color: "#888", fontFamily: "sans-serif", marginTop: 4 } }, t(lang, "total_m2"))),
                    p.parking && (React.createElement("div", { style: { textAlign: "center", padding: "0 24px" } },
                        React.createElement("div", { style: { fontSize: 32, fontWeight: 700, color: "#111", fontFamily: "sans-serif" } }, p.parking),
                        React.createElement("div", { style: { fontSize: 13, color: "#888", fontFamily: "sans-serif", marginTop: 4 } }, t(lang, "parking")))))),
            React.createElement("div", { style: { maxWidth: 1200, margin: "0 auto", padding: isMobile ? "0 16px 40px" : "0 48px 60px" } },
                React.createElement("div", { style: { background: "#fff", border: "1px solid #eee", borderRadius: 12, padding: "32px", marginBottom: 24 } },
                    React.createElement("h3", { style: { fontFamily: "Georgia, serif", fontSize: 24, fontWeight: 700, color: "#111", margin: "0 0 16px" } }, t(lang, "description")),
                    React.createElement("p", { className: "property-description", style: { fontFamily: "sans-serif", fontSize: 15, color: "#444", lineHeight: 1.8, margin: "0 0 24px" } }, p.description),
                    React.createElement("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 } },
                        p.year && (React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 10 } },
                            React.createElement(Icon, { name: "calendar", size: 18, color: "#888" }),
                            React.createElement("div", null,
                                React.createElement("div", { style: { fontSize: 12, color: "#aaa", fontFamily: "sans-serif" } }, uiCopy(lang).yearBuilt),
                                React.createElement("div", { style: { fontSize: 14, fontWeight: 600, color: "#111", fontFamily: "sans-serif" } }, p.year)))),
                        React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 10 } },
                            React.createElement(Icon, { name: "house", size: 18, color: "#888" }),
                            React.createElement("div", null,
                                React.createElement("div", { style: { fontSize: 12, color: "#aaa", fontFamily: "sans-serif" } }, uiCopy(lang).propertyType),
                                React.createElement("div", { style: { fontSize: 14, fontWeight: 600, color: "#111", fontFamily: "sans-serif" } }, getCategoryLabel(p.category, lang)))))),
                React.createElement("div", { style: { background: "#fff", border: "1px solid #eee", borderRadius: 12, padding: "32px" } },
                    React.createElement("h3", { style: { fontFamily: "Georgia, serif", fontSize: 24, fontWeight: 700, color: "#111", margin: "0 0 24px" } }, t(lang, "features")),
                    React.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12 } }, safeFeatures.map((f, i) => (React.createElement("div", { key: i, style: { display: "flex", alignItems: "center", gap: 10 } },
                        React.createElement("div", { style: { width: 22, height: 22, background: "#f0f7eb", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 } },
                            React.createElement(Icon, { name: "check", size: 12, color: G })),
                        React.createElement("span", { style: { fontFamily: "sans-serif", fontSize: 14, color: "#444" } }, f))))))),
            React.createElement("div", { style: { maxWidth: 1200, margin: "0 auto", padding: "0 48px 60px" } },
                React.createElement("h3", { style: { fontFamily: "Georgia, serif", fontSize: 24, fontWeight: 700, color: "#111", margin: "0 0 12px" } }, uiCopy(lang).locationTitle),
                React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 6, color: "#888", fontFamily: "sans-serif", fontSize: 14, marginBottom: 16 } },
                    React.createElement(Icon, { name: "pin", size: 14, color: "#888" }),
                    p.location),
                React.createElement("div", { style: { background: "#e8f5e0", borderRadius: 12, height: 240, display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid #ddd", overflow: "hidden", position: "relative" } },
                    React.createElement("iframe", { title: lang === "en" ? `Map of ${p.location || ""}` : `Mapa de ${p.location || ""}`, src: `https://maps.google.com/maps?q=${encodeURIComponent(p.location || "")}&output=embed`, loading: "lazy", referrerPolicy: "no-referrer-when-downgrade", style: { width: "100%", height: "100%", border: "none" } }),
                    React.createElement("a", { href: `https://maps.google.com/?q=${encodeURIComponent(p.location)}`, target: "_blank", rel: "noopener noreferrer", style: { position: "absolute", top: 12, right: 12, background: "#fff", border: "1px solid #ddd", borderRadius: 8, padding: "8px 14px", fontFamily: "sans-serif", fontSize: 13, color: "#333", textDecoration: "none", display: "flex", alignItems: "center", gap: 6 } }, uiCopy(lang).openMaps))),
            similar.length > 0 && (React.createElement("div", { style: { maxWidth: 1200, margin: "0 auto", padding: isMobile ? "0 16px 56px" : "0 48px 80px" } },
                React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 } },
                    React.createElement("h3", { style: { fontFamily: "Georgia, serif", fontSize: 28, fontWeight: 700, color: "#111", margin: 0 } }, t(lang, "similar_properties")),
                    React.createElement("button", { onClick: () => navigate("propiedades"), style: { background: "none", border: "none", cursor: "pointer", color: G, fontFamily: "sans-serif", fontSize: 14, fontWeight: 600 } }, uiCopy(lang).viewAll)),
                isMobile ? (React.createElement("div", null, similar.map(sp => React.createElement(PropCard, { key: sp.id, p: sp, navigate: navigate, list: true, lang: lang })))) : (React.createElement("div", { style: { display: "grid", gridTemplateColumns: isTablet ? "repeat(2,1fr)" : "repeat(3,1fr)", gap: 24 } }, similar.map(sp => React.createElement(PropCard, { key: sp.id, p: sp, navigate: navigate, lang: lang }))))))),
        React.createElement(Footer, { navigate: navigate, lang: lang })));
}
// === [CAMBIO ERROR 404] Página segura para rutas inexistentes o propiedades no encontradas ===
function NotFoundPage({ navigate, lang = "es", route = "" }) {
    const copy = lang === "en" ? {
        eyebrow: "404",
        title: "Page not found",
        text: "The page or property you are trying to open does not exist, was moved, or is no longer available.",
        button: "Go to home",
        properties: "View properties"
    } : {
        eyebrow: "404",
        title: "Página no encontrada",
        text: "La página o propiedad que intentas abrir no existe, fue movida o ya no está disponible.",
        button: "Ir al inicio",
        properties: "Ver propiedades"
    };
    return (React.createElement("main", { style: { minHeight: "calc(100vh - 90px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "120px 20px 70px", background: "linear-gradient(135deg, #f8f5ef 0%, #ffffff 55%, #edf6e8 100%)" } },
        React.createElement("section", { style: { maxWidth: 720, width: "100%", textAlign: "center", background: "rgba(255,255,255,0.92)", border: "1px solid rgba(42,92,20,0.12)", borderRadius: 28, padding: "46px 28px", boxShadow: "0 24px 70px rgba(0,0,0,0.10)" } },
            React.createElement("div", { style: { display: "inline-flex", alignItems: "center", justifyContent: "center", width: 82, height: 82, borderRadius: "50%", background: "rgba(200,144,10,0.12)", color: GOLD, fontWeight: 900, fontSize: 28, marginBottom: 18, fontFamily: "sans-serif" } }, copy.eyebrow),
            React.createElement("h1", { style: { fontFamily: "Georgia, serif", fontSize: "clamp(34px, 6vw, 58px)", lineHeight: 1.05, color: "#1d1d1d", margin: "0 0 14px" } }, copy.title),
            React.createElement("p", { style: { maxWidth: 560, margin: "0 auto 28px", color: "#555", fontSize: 17, lineHeight: 1.65, fontFamily: "sans-serif" } }, copy.text),
            route && React.createElement("p", { style: { margin: "0 auto 28px", color: "#888", fontSize: 13, fontFamily: "monospace", wordBreak: "break-all" } }, route),
            React.createElement("div", { style: { display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" } },
                React.createElement("button", { onClick: () => navigate("home", null, { replace: true, scrollTop: true }), style: { border: "none", background: G, color: "#fff", padding: "14px 24px", borderRadius: 999, cursor: "pointer", fontWeight: 800, boxShadow: "0 12px 26px rgba(42,92,20,0.20)" } }, copy.button),
                React.createElement("button", { onClick: () => navigate("propiedades", null, { replace: true, scrollTop: true }), style: { border: "1px solid #2A5C14", background: "#fff", color: G, padding: "14px 24px", borderRadius: 999, cursor: "pointer", fontWeight: 800 } }, copy.properties)))));
}
// ─── MAIN APP ─────────────────────────────────────────────────────────────────
function App() {
    // === [CAMBIO URL DINÁMICA + PERSISTENCIA] Helpers seguros para GitHub Pages ===
    const ROUTE_STORAGE_KEY = "naturalhomes:lastRoute";
    const FILTER_STORAGE_KEY = "naturalhomes:filters";
    const LANGUAGE_STORAGE_KEY = "naturalhomes:lang";
    const normalizeRoute = (rawRoute = "") => {
        // === [BUGFIX DEFINITIVO PROPIEDADES 25+] Normalizador robusto ===
        // Soporta: #/propiedad/25, /index.html#/propiedad/25, /propiedad/25/,
        // parámetros (?x=1) y hashes generados por Live Server/GitHub Pages.
        let route = String(rawRoute || "").trim();
        if (route.includes("#"))
            route = route.slice(route.indexOf("#") + 1);
        route = route.replace(/^#/, "").trim();
        try {
            route = decodeURIComponent(route);
        }
        catch { /* almacenamiento no disponible: no es crítico */ }
        route = route.replace(/^\/index\.html/i, "");
        route = route.replace(/^index\.html/i, "");
        if (!route || route === "#")
            return "/";
        return route.startsWith("/") ? route : `/${route}`;
    };
    const getCurrentRoute = () => {
        // El hash route manda siempre. Esto evita 404 falsos en Live Server:
        // http://127.0.0.1:5500/index.html#/propiedad/25
        if (window.location.hash)
            return normalizeRoute(window.location.hash);
        const pathname = normalizeRoute(window.location.pathname || "/");
        const baseSafePath = pathname.replace(/\/index\.html\/?$/i, "") || "/";
        if (baseSafePath === "/")
            return "/";
        return baseSafePath;
    };
    const getPageFromRoute = (route) => {
        // === [BUGFIX RUTAS PROPIEDAD 25+]
        // Extrae el ID con regex robusta. Así #/propiedad/25, #/propiedad/25/ o rutas con parámetros
        // no terminan en 404 cuando la propiedad sí existe en PROPERTIES.
        const path = normalizeRoute(route).split("?")[0].replace(/\/+$/, "") || "/";
        if (path === "/")
            return { page: "home", selected: null, notFoundRoute: null };
        if (path === "/propiedades")
            return { page: "propiedades", selected: null, notFoundRoute: null };
        if (path === "/agregar")
            return { page: "agregar", selected: null, notFoundRoute: null };
        if (path === "/nosotros")
            return { page: "nosotros", selected: null, notFoundRoute: null };
        if (path === "/servicios")
            return { page: "servicios", selected: null, notFoundRoute: null };
        if (path === "/testimonios")
            return { page: "testimonios", selected: null, notFoundRoute: null };
        if (path === "/contacto")
            return { page: "contacto", selected: null, notFoundRoute: null };
        const propertyMatch = path.match(/^\/propiedad\/([^\/?#]+)\/?$/);
        if (propertyMatch) {
            // === [BUGFIX DEFINITIVO PROPIEDADES 25+] Busca por índice normalizado, no por posición del array. ===
            const property = getPropertyById(propertyMatch[1]);
            return property
                ? { page: "propiedad", selected: property, notFoundRoute: null }
                : { page: "notfound", selected: null, notFoundRoute: path };
        }
        return { page: "notfound", selected: null, notFoundRoute: path };
    };
    const routeForPage = (pageName, property = null) => {
        if (pageName === "home")
            return "/";
        if (pageName === "propiedad") {
            const id = (property && property.id) != null ? property.id : (selected && selected.id);
            return id !== undefined && id !== null ? `/propiedad/${String(id).trim()}` : "/propiedades";
        }
        if (["propiedades", "agregar", "nosotros", "servicios", "testimonios", "contacto"].includes(pageName))
            return `/${pageName}`;
        return "/";
    };
    const setDynamicURL = (route, replace = false) => {
        const cleanRoute = normalizeRoute(route);
        const hashRoute = `#${cleanRoute}`;
        if (window.location.hash !== hashRoute) {
            const method = replace ? "replaceState" : "pushState";
            window.history[method]({}, "", hashRoute);
        }
        localStorage.setItem(ROUTE_STORAGE_KEY, cleanRoute);
    };
    const initialRoute = getCurrentRoute();
    const initialState = getPageFromRoute(initialRoute);
    const [page, setPage] = useState(initialState.page);
    const [selected, setSelected] = useState(initialState.selected);
    const [notFoundRoute, setNotFoundRoute] = useState(initialState.notFoundRoute || null);
    const [lang, setLang] = useState(() => {
        try {
            return localStorage.getItem(LANGUAGE_STORAGE_KEY) || detectLang();
        }
        catch {
            return detectLang();
        }
    });
    const [languageChosen, setLanguageChosen] = useState(() => {
        try {
            return !!localStorage.getItem(LANGUAGE_STORAGE_KEY);
        }
        catch {
            return false;
        }
    });
    const chooseLanguage = (code) => {
        const safeCode = code === "en" ? "en" : "es";
        setLang(safeCode);
        setLanguageChosen(true);
        try {
            localStorage.setItem(LANGUAGE_STORAGE_KEY, safeCode);
        }
        catch { /* almacenamiento no disponible: no es crítico */ }
    };
    // Título, descripción y URL canónica según la página abierta.
    // Antes todas las vistas compartían el mismo título, así que una ficha compartida
    // en WhatsApp o Facebook no decía de qué propiedad se trataba.
    useEffect(() => {
        try {
            if (languageChosen)
                localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
        }
        catch { /* almacenamiento no disponible: no es crítico */ }
        document.documentElement.lang = lang;
        const meta = getPageMeta(page, selected, lang);
        document.title = meta.title;
        setMetaContent('meta[name="description"]', meta.description);
        setMetaContent('meta[property="og:title"]', meta.title);
        setMetaContent('meta[property="og:description"]', meta.description);
        setMetaContent('meta[property="og:url"]', meta.url);
        setMetaContent('meta[property="og:image"]', meta.image);
        setMetaContent('meta[name="twitter:title"]', meta.title);
        setMetaContent('meta[name="twitter:description"]', meta.description);
        setMetaContent('meta[name="twitter:image"]', meta.image);
        const canonical = document.querySelector('link[rel="canonical"]');
        if (canonical)
            canonical.setAttribute("href", meta.url);
    }, [lang, languageChosen, page, selected]);
    // Normaliza la URL visible al abrir el sitio. Si la ruta no existe se conserva
    // tal cual para poder mostrarla en la página de error.
    useEffect(() => {
        const route = initialState.page === "notfound"
            ? (initialState.notFoundRoute || getCurrentRoute())
            : routeForPage(initialState.page, initialState.selected);
        setDynamicURL(route, true);
        // Limpia filtros guardados por versiones anteriores del sitio.
        try {
            localStorage.removeItem(FILTER_STORAGE_KEY);
        }
        catch { /* almacenamiento no disponible: no es crítico */ }
    }, []);
    // Cada página y cada ficha se abren desde arriba.
    useEffect(() => {
        window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    }, [page, selected && selected.id]);
    // === [CAMBIO URL DINÁMICA] Soporte para botón atrás/adelante del navegador ===
    useEffect(() => {
        const syncFromBrowserURL = () => {
            const route = normalizeRoute(window.location.hash || "/");
            const next = getPageFromRoute(route);
            setPage(next.page);
            setSelected(next.selected);
            setNotFoundRoute(next.notFoundRoute || null);
            localStorage.setItem(ROUTE_STORAGE_KEY, route);
            // === [BUGFIX SCROLL TOP POR PÁGINA]
            // Atrás/adelante del navegador también abre cada página desde arriba.
            setTimeout(() => window.scrollTo({ top: 0, left: 0, behavior: "auto" }), 0);
        };
        window.addEventListener("popstate", syncFromBrowserURL);
        window.addEventListener("hashchange", syncFromBrowserURL);
        return () => {
            window.removeEventListener("popstate", syncFromBrowserURL);
            window.removeEventListener("hashchange", syncFromBrowserURL);
        };
    }, []);
    const navigate = (p, prop = null, options = {}) => {
        const route = routeForPage(p, prop);
        setPage(p);
        setSelected(prop);
        setNotFoundRoute(null);
        setDynamicURL(route, Boolean(options.replace));
        // Toda navegación interna inicia desde arriba, no solo Inicio.
        window.scrollTo({ top: 0, left: 0, behavior: options.instant ? "auto" : "smooth" });
    };
    return (React.createElement("div", { style: { minHeight: "100vh", background: "#fff", overflowX: "hidden" } },
        React.createElement("style", null, `
        * { margin: 0; padding: 0; box-sizing: border-box; }
        html, body, #root { width: 100%; overflow-x: hidden; }
        @keyframes bounce { 0%,100%{transform:translateX(-50%) translateY(0)} 50%{transform:translateX(-50%) translateY(8px)} }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: #f1f1f1; }
        ::-webkit-scrollbar-thumb { background: #2A5C14; border-radius: 3px; }
        input::placeholder, textarea::placeholder { color: #aaa; }
        select option { color: #000; background: #fff; }
        img { max-width: 100%; }
        body { font-family: Arial, sans-serif; }
        button, input, select, textarea { font: inherit; }
        .property-description {
          white-space: pre-line;
        }
      `),
        !languageChosen && React.createElement(LanguageWelcome, { onSelect: chooseLanguage }),
        React.createElement(Navbar, { page: page, navigate: navigate, lang: lang, onChangeLang: chooseLanguage }),
        page === "home" && React.createElement(PropiedadesPage, { navigate: navigate, lang: lang, welcomeHome: true }),
        page === "propiedades" && React.createElement(PropiedadesPage, { navigate: navigate, lang: lang }),
        page === "agregar" && React.createElement(AgregarPropiedadPage, { navigate: navigate, lang: lang }),
        page === "nosotros" && React.createElement(NosotrosPage, { navigate: navigate, lang: lang }),
        page === "servicios" && React.createElement(ServiciosPage, { navigate: navigate, lang: lang }),
        page === "testimonios" && React.createElement(TestimoniosPage, { navigate: navigate, lang: lang }),
        page === "contacto" && React.createElement(ContactoPage, { navigate: navigate, lang: lang }),
        page === "propiedad" && selected && React.createElement(PropiedadPage, { property: selected, navigate: navigate, lang: lang }),
        page === "propiedad" && !selected && React.createElement(NotFoundPage, { navigate: navigate, lang: lang, route: getCurrentRoute() }),
        page === "notfound" && React.createElement(NotFoundPage, { navigate: navigate, lang: lang, route: notFoundRoute || getCurrentRoute() })));
}
// === [CAMBIO ESTABILIDAD] Error Boundary evita pantalla blanca si un componente falla en producción ===
class AppErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }
    static getDerivedStateFromError() {
        return { hasError: true };
    }
    componentDidCatch(error, info) {
        console.error("Natural Homes render error:", error, info);
    }
    render() {
        if (this.state.hasError) {
            return (React.createElement("div", { style: { minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, fontFamily: "Arial, sans-serif", background: "#f8f5ef" } },
                React.createElement("div", { style: { maxWidth: 620, background: "#fff", borderRadius: 24, padding: 32, textAlign: "center", boxShadow: "0 18px 50px rgba(0,0,0,0.12)" } },
                    React.createElement("h1", { style: { color: "#1d1d1d", marginBottom: 12 } }, "La p\u00E1gina no pudo cargarse"),
                    React.createElement("p", { style: { color: "#666", marginBottom: 24 } }, "Ocurri\u00F3 un error inesperado. Puedes regresar al inicio y continuar navegando."),
                    React.createElement("button", { onClick: () => { try {
                            localStorage.removeItem("naturalhomes:lastRoute");
                            localStorage.removeItem("naturalhomes:filters");
                        }
                        catch { /* almacenamiento no disponible: no es crítico */ } window.location.href = window.location.pathname.replace(/\/?$/, "") + "#/"; window.location.reload(); }, style: { background: "#2A5C14", color: "#fff", border: "none", borderRadius: 999, padding: "14px 24px", cursor: "pointer", fontWeight: 800 } }, "Ir al inicio"))));
        }
        return this.props.children;
    }
}
// ─── ARRANQUE ────────────────────────────────────────────────────────────────
const container = document.getElementById('root');
if (container) {
    ReactDOM.createRoot(container).render(React.createElement(AppErrorBoundary, null, React.createElement(App, null)));
}

})();
