import React, { useEffect, useRef, useState } from 'react';
import { Crosshair, ExternalLink, MapPin } from 'lucide-react';
import { formatINR } from '../api';

export const CITY_COORDS = {
  'All India': [20.5937, 78.9629],
  Bengaluru: [12.9716, 77.5946],
  Mumbai: [19.076, 72.8777],
  'Delhi NCR': [28.6139, 77.209],
  Hyderabad: [17.385, 78.4867],
  Pune: [18.5204, 73.8567],
  Chennai: [13.0827, 80.2707],
  Kolkata: [22.5726, 88.3639],
  Ahmedabad: [23.0225, 72.5714]
};

let leafletPromise = null;

function loadLeaflet() {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.L) return Promise.resolve(window.L);
  if (leafletPromise) return leafletPromise;

  leafletPromise = new Promise((resolve, reject) => {
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    const existing = document.getElementById('leaflet-js');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.L));
      existing.addEventListener('error', reject);
      return;
    }

    const script = document.createElement('script');
    script.id = 'leaflet-js';
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.onload = () => resolve(window.L);
    script.onerror = () => reject(new Error('Could not load Leaflet map library.'));
    document.head.appendChild(script);
  });

  return leafletPromise;
}

export function getGoogleMapsUrl(board) {
  if (board.latitude && board.longitude) {
    return `https://www.google.com/maps/search/?api=1&query=${board.latitude},${board.longitude}`;
  }
  const query = [board.landmark, board.locality, board.city, 'India'].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

// Single-board map: mode="view" (Detail modal) or mode="pick" (Post/Edit modal)
export function BillboardMap({
  mode = 'view',
  city = 'Bengaluru',
  latitude = null,
  longitude = null,
  label = '',
  heightClass = 'h-56',
  onChange
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [mapError, setMapError] = useState('');

  const hasExactPin =
    latitude !== null && latitude !== '' && longitude !== null && longitude !== '' &&
    Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude));

  const fallbackCenter = CITY_COORDS[city] || CITY_COORDS.Bengaluru;
  const targetLat = hasExactPin ? Number(latitude) : fallbackCenter[0];
  const targetLng = hasExactPin ? Number(longitude) : fallbackCenter[1];

  useEffect(() => {
    let cancelled = false;
    loadLeaflet()
      .then((L) => {
        if (cancelled || !containerRef.current || mapRef.current) return;

        const map = L.map(containerRef.current, {
          center: [targetLat, targetLng],
          zoom: hasExactPin ? 15 : 12,
          scrollWheelZoom: mode === 'pick'
        });

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap contributors'
        }).addTo(map);

        const marker = L.marker([targetLat, targetLng], {
          draggable: mode === 'pick'
        }).addTo(map);

        if (label) marker.bindPopup(label);

        if (mode === 'pick') {
          map.on('click', (e) => {
            const lat = Number(e.latlng.lat.toFixed(6));
            const lng = Number(e.latlng.lng.toFixed(6));
            marker.setLatLng([lat, lng]);
            onChange?.(lat, lng);
          });

          marker.on('dragend', () => {
            const pos = marker.getLatLng();
            onChange?.(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
          });
        }

        mapRef.current = map;
        markerRef.current = marker;
        setReady(true);

        setTimeout(() => map.invalidateSize(), 250);
      })
      .catch((err) => {
        if (!cancelled) setMapError(err.message);
      });

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  // Re-center when city or coordinates change
  useEffect(() => {
    if (!ready || !mapRef.current || !markerRef.current) return;
    markerRef.current.setLatLng([targetLat, targetLng]);
    mapRef.current.setView([targetLat, targetLng], hasExactPin ? 15 : 12);
  }, [ready, targetLat, targetLng, hasExactPin]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) return;
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        onChange?.(lat, lng);
        setGpsLoading(false);
      },
      () => setGpsLoading(false),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  if (mapError) {
    return (
      <div className="rounded-xl border bg-slate-50 p-4 text-xs text-slate-600">
        Interactive map could not load ({mapError}). Use Google Maps link instead.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {mode === 'pick' && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-600">
            Click anywhere on the map (or drag the pin) to mark the exact hoarding junction.
          </span>
          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={gpsLoading}
            className="inline-flex items-center gap-1 rounded-lg border bg-white px-2.5 py-1 font-semibold text-brand-900 hover:bg-slate-50"
          >
            <Crosshair className="h-3.5 w-3.5 text-brand-600" />
            {gpsLoading ? 'Locating...' : 'Use Current GPS'}
          </button>
        </div>
      )}

      <div
        ref={containerRef}
        className={`w-full overflow-hidden rounded-xl border border-slate-200 ${heightClass}`}
        style={{ zIndex: 1 }}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5 text-brand-600" />
          {hasExactPin
            ? `Exact pin: ${Number(latitude).toFixed(5)}, ${Number(longitude).toFixed(5)}`
            : `Approximate city area (${city}) — pin not dropped yet`}
        </span>
        {mode === 'view' && (
          <a
            href={getGoogleMapsUrl({ latitude, longitude, city, locality: label })}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline"
          >
            Open in Google Maps <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
    </div>
  );
}

// Multi-board browse map for the main Browse All page
export function BillboardBrowseMap({ billboards = [], selectedCity = 'All India', onSelectBoard }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadLeaflet()
      .then((L) => {
        if (cancelled || !containerRef.current || mapRef.current) return;
        const center = CITY_COORDS[selectedCity] || CITY_COORDS['All India'];
        const zoom = selectedCity === 'All India' ? 5 : 11;

        const map = L.map(containerRef.current, { center, zoom });
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '&copy; OpenStreetMap contributors'
        }).addTo(map);

        layerRef.current = L.layerGroup().addTo(map);
        mapRef.current = map;
        setReady(true);
        setTimeout(() => map.invalidateSize(), 250);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!ready || !mapRef.current || !layerRef.current || !window.L) return;
    const L = window.L;
    layerRef.current.clearLayers();

    const bounds = [];

    billboards.forEach((b, idx) => {
      let lat = Number(b.latitude);
      let lng = Number(b.longitude);
      const hasExact = Number.isFinite(lat) && Number.isFinite(lng) && b.latitude !== null && b.longitude !== null;

      if (!hasExact) {
        const base = CITY_COORDS[b.city] || CITY_COORDS.Bengaluru;
        // Slight deterministic jitter so city-level markers do not stack identically
        const angle = (idx * 137.5 * Math.PI) / 180;
        const radius = 0.012 + (idx % 5) * 0.005;
        lat = base[0] + Math.cos(angle) * radius;
        lng = base[1] + Math.sin(angle) * radius;
      }

      const marker = L.marker([lat, lng]).addTo(layerRef.current);
      const popupEl = document.createElement('div');
      popupEl.style.minWidth = '180px';
      popupEl.innerHTML = `
        <div style="font-family:sans-serif;">
          <div style="font-weight:700;font-size:13px;color:#0f172a;margin-bottom:2px;">${b.title.replace(/</g, '&lt;')}</div>
          <div style="font-size:11px;color:#475569;">${b.locality.replace(/</g, '&lt;')}, ${b.city.replace(/</g, '&lt;')}</div>
          <div style="font-weight:800;font-size:13px;color:#0f172a;margin:4px 0;">${formatINR(b.monthly_price)}/mo • ${b.width_ft}×${b.height_ft} ft</div>
          <div style="font-size:10px;color:${hasExact ? '#047857' : '#b45309'};margin-bottom:6px;">
            ${hasExact ? 'Exact GPS Pin' : 'Approx. City Location'}
          </div>
          <button type="button" id="bb-open-${b.id}" style="background:#0f172a;color:#fff;border:none;border-radius:6px;padding:5px 10px;font-size:11px;font-weight:700;cursor:pointer;width:100%;">
            View Details &amp; Book
          </button>
        </div>
      `;

      marker.bindPopup(popupEl);
      marker.on('popupopen', () => {
        const btn = document.getElementById(`bb-open-${b.id}`);
        if (btn) btn.onclick = () => onSelectBoard?.(b);
      });

      bounds.push([lat, lng]);
    });

    if (bounds.length > 0) {
      mapRef.current.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
    } else {
      const center = CITY_COORDS[selectedCity] || CITY_COORDS['All India'];
      mapRef.current.setView(center, selectedCity === 'All India' ? 5 : 11);
    }
  }, [ready, billboards, selectedCity, onSelectBoard]);

  return (
    <div className="overflow-hidden rounded-2xl border bg-white p-3 shadow-sm">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-600">
        <span>
          Click any map pin to inspect monthly rent, dimensions, and book directly.
        </span>
        <span className="font-semibold text-brand-900">
          {billboards.length} {billboards.length === 1 ? 'billboard' : 'billboards'} shown
        </span>
      </div>
      <div
        ref={containerRef}
        className="h-[520px] w-full overflow-hidden rounded-xl border"
        style={{ zIndex: 1 }}
      />
    </div>
  );
}
