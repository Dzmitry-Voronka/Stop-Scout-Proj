import {
  buildMapHtml,
  MAP_MAX_ZOOM,
  MAP_MOVED_DELAY_MS,
  MAP_PAGE_SCRIPT,
  MAP_START_LATITUDE,
  MAP_START_LONGITUDE,
  MAP_START_ZOOM,
  MAP_USER_ZOOM,
  MapMarker,
  showStopsCommand,
  showUserLocationCommand,
} from '../mapPage';
import { MapMessage, parseMapMessage } from '../parseMapMessage';

// The page script runs in a WebView, so here it runs against a small fake of the browser and of
// Leaflet. The tests check what the page does and what it sends, not how Leaflet draws.

interface FakeElement {
  tag: string;
  textContent: string;
  src?: string;
  alt?: string;
  className?: string;
  children: FakeElement[];
  onclick: (() => void) | null;
  appendChild: (child: FakeElement) => void;
}

interface FakeLayer {
  layers: FakeMarker[];
  addTo: () => FakeLayer;
  clearLayers: () => void;
  removeLayer: (marker: FakeMarker) => void;
}

interface FakeIconOptions {
  html: FakeElement;
  className: string;
  iconSize: number[];
  iconAnchor: number[];
  popupAnchor: number[];
}

interface FakeMarker {
  position: number[];
  icon: FakeIconOptions | null;
  popup: FakeElement | null;
  bindPopup: (popup: FakeElement) => FakeMarker;
  addTo: (layer: FakeLayer) => FakeMarker;
}

interface Bounds {
  south: number;
  north: number;
  west: number;
  east: number;
}

interface FakePage {
  posted: string[];
  bounds: Bounds;
  zoom: number;
  view: { position: number[]; zoom: number } | null;
  tileLayer: { url: string; options: { maxZoom: number; attribution: string } } | null;
  moveEnd: () => void;
  stopsLayer: FakeLayer;
  userLayer: FakeLayer;
  window: {
    ReactNativeWebView: { postMessage: (text: string) => void };
    setStops?: (markers: MapMarker[]) => void;
    showUserLocation?: (latitude: number, longitude: number) => void;
  };
}

function createElement(tag: string): FakeElement {
  const element: FakeElement = {
    tag,
    textContent: '',
    children: [],
    onclick: null,
    appendChild: (child) => {
      element.children.push(child);
    },
  };
  // Setting innerHTML would turn text into live HTML, so any use of it fails the test.
  Object.defineProperty(element, 'innerHTML', {
    set: () => {
      throw new Error('innerHTML must not be used');
    },
  });
  return element;
}

function createMarker(position: number[], options?: { icon?: FakeIconOptions }): FakeMarker {
  const marker: FakeMarker = {
    position,
    icon: options?.icon ?? null,
    popup: null,
    bindPopup: (popup) => {
      marker.popup = popup;
      return marker;
    },
    addTo: (layer) => {
      layer.layers.push(marker);
      return marker;
    },
  };
  return marker;
}

function createLayer(): FakeLayer {
  const layer: FakeLayer = {
    layers: [],
    addTo: () => layer,
    clearLayers: () => {
      layer.layers = [];
    },
    removeLayer: (marker) => {
      layer.layers = layer.layers.filter((existing) => existing !== marker);
    },
  };
  return layer;
}

const START_BOUNDS: Bounds = { south: 54.34, north: 54.36, west: 18.63, east: 18.66 };

// Runs the page script once. withLeaflet false simulates a page where the CDN file did not load.
function runPage(withLeaflet = true): FakePage {
  const page: FakePage = {
    posted: [],
    bounds: { ...START_BOUNDS },
    zoom: MAP_START_ZOOM,
    view: null,
    tileLayer: null,
    moveEnd: () => undefined,
    stopsLayer: createLayer(),
    userLayer: createLayer(),
    window: { ReactNativeWebView: { postMessage: () => undefined } },
  };
  page.window.ReactNativeWebView.postMessage = (text) => {
    page.posted.push(text);
  };

  const layers = [page.stopsLayer, page.userLayer];
  const map = {
    setView: (position: number[], zoom: number) => {
      page.view = { position, zoom };
      page.zoom = zoom;
      return map;
    },
    on: (_event: string, handler: () => void) => {
      page.moveEnd = handler;
    },
    getBounds: () => ({
      getSouth: () => page.bounds.south,
      getNorth: () => page.bounds.north,
      getWest: () => page.bounds.west,
      getEast: () => page.bounds.east,
    }),
    getZoom: () => page.zoom,
  };
  const leaflet = {
    map: () => map,
    tileLayer: (url: string, options: { maxZoom: number; attribution: string }) => {
      page.tileLayer = { url, options };
      return { addTo: () => undefined };
    },
    layerGroup: () => layers.shift() ?? createLayer(),
    marker: createMarker,
    divIcon: (options: FakeIconOptions) => options,
    circleMarker: createMarker,
  };
  const document = { createElement };

  new Function('window', 'document', 'L', MAP_PAGE_SCRIPT)(
    page.window,
    document,
    withLeaflet ? leaflet : undefined,
  );
  return page;
}

function parsed(page: FakePage): (MapMessage | null)[] {
  return page.posted.map(parseMapMessage);
}

// Built from its code so no invisible character sits in the source file.
const LINE_SEPARATOR = String.fromCharCode(0x2028);

const MARKER: MapMarker = {
  stopId: 42,
  title: 'Dworzec Główny 02',
  latitude: 54.356,
  longitude: 18.643,
  vehicleType: 'bus',
  code: '02',
};
const SECOND_MARKER: MapMarker = {
  stopId: 43,
  title: 'Brama Wyżynna',
  latitude: 54.4,
  longitude: 18.7,
  vehicleType: 'tram',
  code: '07',
};

// Calls the page function and fails if it does not exist (an optional call would skip it quietly).
function callSetStops(page: FakePage, markers: MapMarker[]): void {
  if (page.window.setStops === undefined) {
    throw new Error('setStops is not defined');
  }
  page.window.setStops(markers);
}

function callShowUserLocation(page: FakePage, latitude: number, longitude: number): void {
  if (page.window.showUserLocation === undefined) {
    throw new Error('showUserLocation is not defined');
  }
  page.window.showUserLocation(latitude, longitude);
}

describe('map page script', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  describe('the map', () => {
    it('uses the values from the handout', () => {
      expect([MAP_START_LATITUDE, MAP_START_LONGITUDE, MAP_START_ZOOM]).toEqual([
        54.352, 18.646, 14,
      ]);
      expect(MAP_MAX_ZOOM).toBe(19);
      expect(MAP_USER_ZOOM).toBe(16);
      expect(MAP_MOVED_DELAY_MS).toBe(300);
    });

    it('starts over Gdańsk at the start zoom', () => {
      expect(runPage().view).toEqual({
        position: [MAP_START_LATITUDE, MAP_START_LONGITUDE],
        zoom: MAP_START_ZOOM,
      });
    });

    it('uses OpenStreetMap tiles, the maximum zoom and the licence text', () => {
      const tiles = runPage().tileLayer;

      expect(tiles?.url).toBe('https://tile.openstreetmap.org/{z}/{x}/{y}.png');
      expect(tiles?.options.maxZoom).toBe(MAP_MAX_ZOOM);
      expect(tiles?.options.attribution).toContain('OpenStreetMap');
    });
  });

  describe('reporting the visible area', () => {
    it('reports the starting area once, in a form the app accepts', () => {
      const page = runPage();

      const [message, ...rest] = parsed(page);

      expect(rest).toEqual([]);
      expect(message?.type).toBe('MAP_MOVED');
      expect(message?.type === 'MAP_MOVED' ? message.box : undefined).toMatchObject({
        minLat: 54.34,
        maxLat: 54.36,
        minLon: 18.63,
        maxLon: 18.66,
        zoomLevel: MAP_START_ZOOM,
      });
    });

    it('waits for the map to stop moving, then reports only the last position', () => {
      const page = runPage();
      page.posted.length = 0;

      page.bounds = { ...START_BOUNDS, south: 54.1, north: 54.2 };
      page.moveEnd();
      jest.advanceTimersByTime(MAP_MOVED_DELAY_MS - 1);
      page.bounds = { ...START_BOUNDS, south: 54.3, north: 54.4 };
      page.moveEnd();
      jest.advanceTimersByTime(MAP_MOVED_DELAY_MS - 1);
      expect(page.posted).toEqual([]);

      jest.advanceTimersByTime(1);

      const messages = parsed(page);
      expect(messages).toHaveLength(1);
      expect(messages[0]?.type === 'MAP_MOVED' ? messages[0].box?.minLat : undefined).toBe(54.3);
    });

    it('reports a longitude beyond 180 as it is; the app turns it into "no markers"', () => {
      const page = runPage();
      page.posted.length = 0;

      page.bounds = { ...START_BOUNDS, east: 200 };
      page.moveEnd();
      jest.advanceTimersByTime(MAP_MOVED_DELAY_MS);

      expect(parsed(page)).toEqual([{ type: 'MAP_MOVED', box: null }]);
    });
  });

  describe('stop markers', () => {
    it('puts a marker on each stop', () => {
      const page = runPage();

      page.window.setStops?.([MARKER, SECOND_MARKER]);

      expect(page.stopsLayer.layers.map((m) => m.position)).toEqual([
        [54.356, 18.643],
        [54.4, 18.7],
      ]);
    });

    it('removes only the markers whose stops left the list', () => {
      const page = runPage();
      page.window.setStops?.([MARKER, SECOND_MARKER]);
      const [, secondOnMap] = page.stopsLayer.layers;

      page.window.setStops?.([SECOND_MARKER]);

      expect(page.stopsLayer.layers).toEqual([secondOnMap]);
    });

    it('keeps the marker of a stop that is still in the list (an open popup stays open)', () => {
      const page = runPage();
      page.window.setStops?.([MARKER]);
      const [firstOnMap] = page.stopsLayer.layers;

      page.window.setStops?.([MARKER, SECOND_MARKER]);
      page.window.setStops?.([MARKER, SECOND_MARKER]);

      expect(page.stopsLayer.layers).toHaveLength(2);
      expect(page.stopsLayer.layers[0]).toBe(firstOnMap);
    });

    it('draws a stop again when it comes back into view', () => {
      const page = runPage();
      page.window.setStops?.([MARKER]);
      page.window.setStops?.([]);

      page.window.setStops?.([MARKER]);

      expect(page.stopsLayer.layers.map((m) => m.position)).toEqual([[54.356, 18.643]]);
    });

    it('clears all markers when the list is empty', () => {
      const page = runPage();
      page.window.setStops?.([MARKER]);

      page.window.setStops?.([]);

      expect(page.stopsLayer.layers).toEqual([]);
    });

    describe('the pin on the map', () => {
      function pinOf(marker: MapMarker) {
        const page = runPage();
        page.window.setStops?.([marker]);
        return page.stopsLayer.layers[0]?.icon;
      }

      // The drawing of the pin, as text: the pin is an SVG image in a data address.
      function drawingOf(marker: MapMarker): string {
        const image = pinOf(marker)?.html.children.find((child) => child.tag === 'img');
        return decodeURIComponent(
          (image?.src ?? '').replace('data:image/svg+xml;charset=utf-8,', ''),
        );
      }

      it.each([
        ['bus', 'id="bus"'],
        ['tram', 'id="tram"'],
        ['bus-and-tram', 'id="bus"'],
        [null, 'id="bus"'],
      ] as const)('draws the right pictogram for the vehicle type %p', (vehicleType, marked) => {
        const drawing = drawingOf({ ...MARKER, vehicleType });

        expect(drawing).toContain(marked);
        expect(drawing).toContain('<svg');
      });

      it('draws exactly one pictogram', () => {
        expect(drawingOf({ ...MARKER, vehicleType: 'tram' })).not.toContain('id="bus"');
        expect(drawingOf({ ...MARKER, vehicleType: 'bus' })).not.toContain('id="tram"');
      });

      it('draws a bus for a vehicle type it does not know, and never the strange text itself', () => {
        const hostile = JSON.parse(
          JSON.stringify({ ...MARKER, vehicleType: '<img src=x onerror=alert(1)>' }),
        ) as MapMarker;

        expect(drawingOf(hostile)).toContain('id="bus"');
        expect(drawingOf(hostile)).not.toContain('onerror');
      });

      it('is an image from a data address, so the pins need nothing from the internet', () => {
        const image = pinOf(MARKER)?.html.children.find((child) => child.tag === 'img');

        expect(image?.src?.startsWith('data:image/svg+xml')).toBe(true);
        // Nothing is fetched: the address is the image itself (the svg namespace text is not a link).
        expect(image?.src?.startsWith('http')).toBe(false);
        expect(decodeURIComponent(image?.src ?? '')).not.toMatch(/href|url\(/);
        expect(image?.alt).toBe('');
      });

      it('shows the post number in a badge', () => {
        const badge = pinOf({ ...MARKER, code: '01' })?.html.children.find(
          (child) => child.tag === 'span',
        );

        expect(badge?.textContent).toBe('01');
        expect(badge?.className).toBe('stop-code');
      });

      it('shows no badge for a post without a number', () => {
        const children = pinOf({ ...MARKER, code: null })?.html.children ?? [];

        expect(children.map((child) => child.tag)).toEqual(['img']);
      });

      it('keeps a number that looks like HTML as plain text', () => {
        const hostile = '<b onclick="alert(1)">9</b>';
        const badge = pinOf({ ...MARKER, code: hostile })?.html.children.find(
          (child) => child.tag === 'span',
        );

        // createElement fakes throw on innerHTML, so this fails if the script ever uses it.
        expect(badge?.textContent).toBe(hostile);
      });

      it('uses its own class, so Leaflet does not draw its white square behind the pin', () => {
        expect(pinOf(MARKER)?.className).toBe('stop-pin');
      });

      it('has its tip on the stop and opens the popup above the pin', () => {
        const icon = pinOf(MARKER);

        expect(icon?.iconSize).toEqual([40, 50]);
        expect(icon?.iconAnchor).toEqual([20, 50]);
        expect(icon?.popupAnchor).toEqual([0, -50]);
      });

      it('gives every stop its own pin', () => {
        const page = runPage();

        page.window.setStops?.([MARKER, SECOND_MARKER]);

        const [first, second] = page.stopsLayer.layers;
        expect(first?.icon?.html).not.toBe(second?.icon?.html);
        expect(drawingOfIcon(second?.icon)).toContain('id="tram"');
      });

      function drawingOfIcon(icon: FakeIconOptions | null | undefined): string {
        const image = icon?.html.children.find((child) => child.tag === 'img');
        return decodeURIComponent(
          (image?.src ?? '').replace('data:image/svg+xml;charset=utf-8,', ''),
        );
      }
    });

    it('shows the title and two buttons in the popup', () => {
      const page = runPage();
      page.window.setStops?.([MARKER]);

      const popup = page.stopsLayer.layers[0]?.popup;

      expect(popup?.children.map((child) => child.textContent)).toEqual([
        'Dworzec Główny 02',
        '☆ Ulubione',
        'Odjazdy',
      ]);
    });

    it('sends only the type and the stop id when a popup button is pressed', () => {
      const page = runPage();
      page.window.setStops?.([MARKER]);
      page.posted.length = 0;
      const [, favoriteButton, departuresButton] = page.stopsLayer.layers[0]?.popup?.children ?? [];

      favoriteButton?.onclick?.();
      departuresButton?.onclick?.();

      expect(page.posted.map((text) => JSON.parse(text))).toEqual([
        { type: 'ADD_FAVORITE', stopId: 42 },
        { type: 'OPEN_STOP', stopId: 42 },
      ]);
      expect(parsed(page)).toEqual([
        { type: 'ADD_FAVORITE', stopId: 42 },
        { type: 'OPEN_STOP', stopId: 42 },
      ]);
    });

    it('keeps a stop name that looks like HTML as plain text', () => {
      const page = runPage();
      const hostile = '<img src=x onerror="alert(1)"> & "quotes"';

      // createElement fakes throw on innerHTML, so this fails if the script ever uses it.
      page.window.setStops?.([{ ...MARKER, title: hostile }]);

      expect(page.stopsLayer.layers[0]?.popup?.children[0]?.textContent).toBe(hostile);
    });
  });

  describe('user location', () => {
    it('shows a point and moves the map to it at the user zoom', () => {
      const page = runPage();

      page.window.showUserLocation?.(54.37, 18.61);

      expect(page.userLayer.layers.map((m) => m.position)).toEqual([[54.37, 18.61]]);
      expect(page.view).toEqual({ position: [54.37, 18.61], zoom: MAP_USER_ZOOM });
    });

    it('keeps only the newest point', () => {
      const page = runPage();

      page.window.showUserLocation?.(54.37, 18.61);
      page.window.showUserLocation?.(54.38, 18.62);

      expect(page.userLayer.layers.map((m) => m.position)).toEqual([[54.38, 18.62]]);
    });
  });

  describe('when Leaflet did not load', () => {
    it('tells the app that the map is unavailable, and only that', () => {
      expect(parsed(runPage(false))).toEqual([{ type: 'MAP_UNAVAILABLE' }]);
    });

    it('still accepts the commands without failing', () => {
      const page = runPage(false);

      expect(() => callSetStops(page, [MARKER])).not.toThrow();
      expect(() => callShowUserLocation(page, 54.37, 18.61)).not.toThrow();
    });
  });
});

describe('buildMapHtml', () => {
  const html = buildMapHtml();

  it('loads Leaflet 1.9.4 from unpkg, with integrity hashes', () => {
    expect(html).toContain('href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"');
    expect(html).toContain('src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"');
    expect(html.match(/integrity="sha256-[A-Za-z0-9+/]+=*"/g)).toHaveLength(2);
  });

  it('has the map container and the page script', () => {
    expect(html).toContain('<div id="map"></div>');
    expect(html).toContain(MAP_PAGE_SCRIPT);
  });

  it('styles the pin and its number badge', () => {
    expect(html).toContain('.stop-pin img');
    expect(html).toContain('.stop-code');
  });

  it('fits the phone screen', () => {
    expect(html).toContain('name="viewport"');
    expect(html).toContain('height: 100%');
  });
});

// Each command is run the way the WebView runs it, against a fake window.
function runCommand(command: string): { name: string; args: unknown[] }[] {
  const calls: { name: string; args: unknown[] }[] = [];
  const window = {
    setStops: (...args: unknown[]) => calls.push({ name: 'setStops', args }),
    showUserLocation: (...args: unknown[]) => calls.push({ name: 'showUserLocation', args }),
  };
  new Function('window', command)(window);
  return calls;
}

describe('commands from the app to the page', () => {
  it('showStopsCommand hands the markers to setStops unchanged', () => {
    expect(runCommand(showStopsCommand([MARKER]))).toEqual([
      { name: 'setStops', args: [[MARKER]] },
    ]);
  });

  it('showStopsCommand survives a title that tries to break out of the text', () => {
    const tricky: MapMarker = {
      ...MARKER,
      title: `'"</script>\\\n${LINE_SEPARATOR} alert(1); //`,
    };

    expect(runCommand(showStopsCommand([tricky]))).toEqual([
      { name: 'setStops', args: [[tricky]] },
    ]);
  });

  it('showStopsCommand with no markers clears the map', () => {
    expect(runCommand(showStopsCommand([]))).toEqual([{ name: 'setStops', args: [[]] }]);
  });

  it('showUserLocationCommand passes the two numbers', () => {
    expect(runCommand(showUserLocationCommand(54.37, 18.61))).toEqual([
      { name: 'showUserLocation', args: [54.37, 18.61] },
    ]);
  });

  it.each([
    ['showStopsCommand', showStopsCommand([MARKER])],
    ['showUserLocationCommand', showUserLocationCommand(54.37, 18.61)],
  ])('%s ends with "true;" (the Android WebView needs it)', (_name, command) => {
    expect(command.endsWith(' true;')).toBe(true);
  });
});
