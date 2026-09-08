# Natural Homes HN

Sitio web de la inmobiliaria Natural Homes HN (Tegucigalpa, Honduras).
Es un sitio estático publicado con GitHub Pages en <https://homes.naturallhn.com>.

## Estructura

```
index.html                 Cabecera (SEO, metadatos) y carga de scripts
assets/
  css/styles.css           Estilos base y marca de agua de las fotos
  data/properties.js       Catálogo de propiedades (window.PROPERTIES)
  js/app.js                Aplicación React: utilidades, componentes, páginas y rutas
  vendor/                  React y Leaflet alojados aquí mismo (sin CDN externo)
img/                       Fotografías de las propiedades
```

No hay proceso de compilación: se editan los archivos y se publican tal cual.

## Ver el sitio en local

Hace falta un servidor web (abrir el archivo con doble clic no funciona porque
el navegador bloquea la carga de los scripts locales):

```bash
python3 -m http.server 8000
# luego abrir http://localhost:8000
```

## Agregar o editar una propiedad

Todo el catálogo está en `assets/data/properties.js`. Cada propiedad es un objeto:

| Campo | Descripción |
| --- | --- |
| `id` | Número único. Es el que aparece en la URL (`#/propiedad/25`). No reutilizar ids. |
| `title` | Título del anuncio |
| `location` / `locationShort` | Dirección completa y zona (la zona alimenta el filtro de ubicación) |
| `price` / `priceNote` | Precio tal cual se muestra (`"L. 2,900,000"`, `"$700"`, `"Consultar"`) y nota (`"/mes"`) |
| `type` | `"En Venta"` o `"Alquiler"` (solo esos dos valores) |
| `availability` | `"Disponible"`, `"Reservado"`, `"Vendido"` o `"Alquilado"` |
| `category` | `Casa`, `Apartamento`, `Terreno`, `Local Comercial`, `Oficina`, `Bodega`, `Edificio`, `Townhouse`, `Finca` |
| `beds`, `baths`, `parking` | Números (o `null` si no aplica) |
| `areaLabel` | Área en texto (`"294.86 m²"`) |
| `image`, `images[]` | Foto principal y galería, dentro de `img/` |
| `description`, `features[]`, `tags[]` | Texto de la ficha y viñetas de características |

Notas útiles:

- Los precios en dólares se convierten a lempiras solo para comparar en los filtros
  de presupuesto, usando el tipo de cambio de `CONFIG.usdToHnl` en `assets/js/app.js`.
- Los precios sin número (`"Consultar"`) quedan fuera cuando se aplica un rango de
  precio y se ordenan al final.
- Las coordenadas del mapa se deducen del nombre de la zona con la tabla
  `ZONE_COORDINATES` de `assets/js/app.js`; para una zona nueva basta con
  agregarle una fila.

## Datos de contacto

Teléfono, WhatsApp, correo, Instagram y el destino de los formularios están
centralizados en el objeto `CONFIG`, al inicio de `assets/js/app.js`.

## Dependencias

React 18 y Leaflet 1.9.4 están guardados en `assets/vendor/` en lugar de cargarse
desde un CDN, para que el sitio no dependa de un servicio externo. Leaflet se
carga únicamente al abrir la vista de mapa. Para actualizarlos hay que reemplazar
los archivos de esa carpeta.
