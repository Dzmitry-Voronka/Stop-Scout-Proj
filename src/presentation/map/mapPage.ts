import { StopVehicleType } from '../../domain/entities/Stop';

// The map is a small web page shown in a WebView. Leaflet draws it; the page and the app talk by
// text messages. This file holds the page and the two commands the app can send into it.
// Messages from the page to the app are described in parseMapMessage.ts.

export const MAP_START_LATITUDE = 54.352;
export const MAP_START_LONGITUDE = 18.646;
export const MAP_START_ZOOM = 14;
export const MAP_MAX_ZOOM = 19;
export const MAP_USER_ZOOM = 16;
// After the user stops moving the map, the page waits this long before it reports the new area.
export const MAP_MOVED_DELAY_MS = 300;

const LEAFLET_CSS_URL = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
const LEAFLET_JS_URL = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
// Integrity hashes: the browser refuses a Leaflet file that is not exactly the published one.
const LEAFLET_CSS_INTEGRITY = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=';
const LEAFLET_JS_INTEGRITY = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=';
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
// The OpenStreetMap licence requires this text on the map.
const TILE_ATTRIBUTION = '&copy; OpenStreetMap contributors';

const FAVORITE_BUTTON_LABEL = '☆ Ulubione';
const DEPARTURES_BUTTON_LABEL = 'Odjazdy';

// The radius of the blue dot that shows the user's position, in pixels.
const USER_MARKER_RADIUS = 8;
// The stop pin: a rounded square with a pointer at the bottom, drawn as an image so it looks the same
// on every phone. A white bus or tram on blue, and a dark badge with the post number over its corner.
const PIN_WIDTH = 40;
const PIN_HEIGHT = 50;
const PIN_COLOR = '#2f5fe3';
const PIN_BODY = `<path d="M6 1H34a5 5 0 0 1 5 5V32a5 5 0 0 1-5 5H24.5L20 47L15.5 37H6a5 5 0 0 1-5-5V6a5 5 0 0 1 5-5Z" fill="${PIN_COLOR}" stroke="#fff" stroke-width="2"/>`;
const WHEELS =
  '<rect x="12" y="28" width="4.5" height="4" rx="1"/><rect x="23.5" y="28" width="4.5" height="4" rx="1"/>';
const BUS_GLYPH = `<g id="bus" fill="#fff"><rect x="10" y="7" width="20" height="22" rx="4"/><rect x="12.5" y="10" width="15" height="8" rx="1.5" fill="${PIN_COLOR}"/><circle cx="15" cy="23.5" r="1.8" fill="${PIN_COLOR}"/><circle cx="25" cy="23.5" r="1.8" fill="${PIN_COLOR}"/>${WHEELS}</g>`;
const TRAM_GLYPH = `<g id="tram" fill="#fff"><rect x="10" y="10" width="20" height="19" rx="4"/><rect x="12" y="13" width="7" height="7" rx="1" fill="${PIN_COLOR}"/><rect x="21" y="13" width="7" height="7" rx="1" fill="${PIN_COLOR}"/><circle cx="15" cy="24.5" r="1.8" fill="${PIN_COLOR}"/><circle cx="25" cy="24.5" r="1.8" fill="${PIN_COLOR}"/>${WHEELS}<path d="M20 10V6M14 6H26" stroke="#fff" stroke-width="1.8" stroke-linecap="round" fill="none"/></g>`;

// The image as a data address, so the page needs nothing from the internet for its pins.
function pinImage(glyph: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PIN_WIDTH}" height="${PIN_HEIGHT}" viewBox="0 0 ${PIN_WIDTH} ${PIN_HEIGHT}">${PIN_BODY}${glyph}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// A stop post as the page needs it. The title, the vehicle type and the number are only shown;
// the id is the only thing sent back.
export interface MapMarker {
  stopId: number;
  title: string;
  latitude: number;
  longitude: number;
  vehicleType: StopVehicleType | null;
  // The number on the pole ("01"), shown on the pin. null when the post has none.
  code: string | null;
}

// Runs inside the WebView, where window, document and L (Leaflet) exist. Kept as a plain function
// body in a string, because it is not part of the app: it is part of the page.
// Texts of stops are put in with textContent, never as HTML, so a strange stop name stays text.
export const MAP_PAGE_SCRIPT = `
  // The pin images: a bus for bus stops and for mixed stops, a tram for tram stops. The image is
  // chosen from this fixed pair, so a strange value from outside can never turn into HTML.
  var PIN_IMAGES = { bus: ${JSON.stringify(pinImage(BUS_GLYPH))}, tram: ${JSON.stringify(pinImage(TRAM_GLYPH))} };

  function send(message) {
    window.ReactNativeWebView.postMessage(JSON.stringify(message));
  }

  window.setStops = function () {};
  window.showUserLocation = function () {};

  if (typeof L === 'undefined') {
    // Leaflet did not load (no internet or a blocked file): the app shows its own message.
    send({ type: 'MAP_UNAVAILABLE' });
  } else {
    var map = L.map('map').setView([${MAP_START_LATITUDE}, ${MAP_START_LONGITUDE}], ${MAP_START_ZOOM});
    L.tileLayer('${TILE_URL}', {
      maxZoom: ${MAP_MAX_ZOOM},
      attribution: '${TILE_ATTRIBUTION}'
    }).addTo(map);

    var stopsLayer = L.layerGroup().addTo(map);
    var userLayer = L.layerGroup().addTo(map);

    function makeIcon(vehicleType, code) {
      var box = document.createElement('div');
      var image = document.createElement('img');
      image.src = vehicleType === 'tram' ? PIN_IMAGES.tram : PIN_IMAGES.bus;
      image.alt = '';
      box.appendChild(image);
      if (code) {
        var label = document.createElement('span');
        label.className = 'stop-code';
        label.textContent = code;
        box.appendChild(label);
      }
      return L.divIcon({
        html: box,
        className: 'stop-pin',
        iconSize: [${PIN_WIDTH}, ${PIN_HEIGHT}],
        iconAnchor: [${PIN_WIDTH / 2}, ${PIN_HEIGHT}],
        popupAnchor: [0, -${PIN_HEIGHT}]
      });
    }

    function makeButton(label, type, stopId) {
      var button = document.createElement('button');
      button.textContent = label;
      button.onclick = function () {
        send({ type: type, stopId: stopId });
      };
      return button;
    }

    function makePopup(marker) {
      var box = document.createElement('div');
      var title = document.createElement('div');
      title.textContent = marker.title;
      box.appendChild(title);
      box.appendChild(makeButton('${FAVORITE_BUTTON_LABEL}', 'ADD_FAVORITE', marker.stopId));
      box.appendChild(makeButton('${DEPARTURES_BUTTON_LABEL}', 'OPEN_STOP', marker.stopId));
      return box;
    }

    // A marker that is still in the list is kept, not rebuilt. When the user opens a popup near the
    // edge, Leaflet moves the map to fit it and the app sends the list again: rebuilding every
    // marker would close the popup the user has just opened.
    var markersById = {};
    window.setStops = function (markers) {
      var wanted = {};
      markers.forEach(function (marker) {
        wanted[marker.stopId] = true;
        if (!markersById[marker.stopId]) {
          markersById[marker.stopId] = L.marker([marker.latitude, marker.longitude], {
            icon: makeIcon(marker.vehicleType, marker.code)
          })
            .bindPopup(makePopup(marker))
            .addTo(stopsLayer);
        }
      });
      Object.keys(markersById).forEach(function (stopId) {
        if (!wanted[stopId]) {
          stopsLayer.removeLayer(markersById[stopId]);
          delete markersById[stopId];
        }
      });
    };

    window.showUserLocation = function (latitude, longitude) {
      userLayer.clearLayers();
      L.circleMarker([latitude, longitude], { radius: ${USER_MARKER_RADIUS} }).addTo(userLayer);
      map.setView([latitude, longitude], ${MAP_USER_ZOOM});
    };

    var moveTimer = null;
    function reportArea() {
      var bounds = map.getBounds();
      send({
        type: 'MAP_MOVED',
        minLat: bounds.getSouth(),
        maxLat: bounds.getNorth(),
        minLon: bounds.getWest(),
        maxLon: bounds.getEast(),
        zoom: map.getZoom()
      });
    }
    // Moving the map fires many events; only the last one, after a short pause, is reported.
    map.on('moveend', function () {
      clearTimeout(moveTimer);
      moveTimer = setTimeout(reportArea, ${MAP_MOVED_DELAY_MS});
    });
    reportArea();
  }
`;

export function buildMapHtml(): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
  <link rel="stylesheet" href="${LEAFLET_CSS_URL}" integrity="${LEAFLET_CSS_INTEGRITY}" crossorigin="" />
  <script src="${LEAFLET_JS_URL}" integrity="${LEAFLET_JS_INTEGRITY}" crossorigin=""></script>
  <style>
    html, body, #map { height: 100%; margin: 0; padding: 0; }
    button { font-size: 16px; margin: 6px 6px 0 0; padding: 6px 10px; }
    .stop-pin img { display: block; width: ${PIN_WIDTH}px; height: ${PIN_HEIGHT}px;
      filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.35)); }
    .stop-code {
      position: absolute; right: -9px; bottom: 12px; min-width: 22px; box-sizing: border-box;
      padding: 0 5px; border: 1.5px solid #fff; border-radius: 9px; background: #1b2335;
      color: #fff; font: 700 12px/17px -apple-system, Roboto, sans-serif; text-align: center;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>${MAP_PAGE_SCRIPT}</script>
</body>
</html>`;
}

// The two commands the app sends into the page. Each ends with "true;" because the Android
// WebView needs a value as the last expression of injected code.
// JSON.stringify writes the data as a valid JavaScript literal, so nothing can break out of it.
export function showStopsCommand(markers: MapMarker[]): string {
  return `window.setStops(${JSON.stringify(markers)}); true;`;
}

export function showUserLocationCommand(latitude: number, longitude: number): string {
  return `window.showUserLocation(${JSON.stringify(latitude)}, ${JSON.stringify(longitude)}); true;`;
}
