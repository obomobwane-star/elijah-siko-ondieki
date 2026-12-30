import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Link } from 'react-router-dom';
import { Info } from 'lucide-react';
import { usePortal } from '../contexts/PortalContext';
import { BORABU_APPROX_VIEW_CENTER, BORABU_APPROX_VIEW_ZOOM } from '../lib/baselineData';

type LayerType = 'locations' | 'pollingCentres' | 'projects' | 'activities' | 'news';

interface MarkerEntry {
  id: string;
  layer: LayerType;
  title: string;
  subtitle: string;
  lat: number;
  lng: number;
  href: string;
  verified: boolean;
}

const LAYER_CONFIG: Record<LayerType, { label: string; color: string; short: string }> = {
  locations: { label: 'Locations', color: '#071B63', short: 'L' },
  pollingCentres: { label: 'Polling Centres', color: '#68738A', short: 'P' },
  projects: { label: 'Projects', color: '#E6007E', short: 'PR' },
  activities: { label: 'Activities', color: '#7025D6', short: 'A' },
  news: { label: 'News', color: '#1554C7', short: 'N' },
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function makeIcon(layer: LayerType): L.DivIcon {
  const cfg = LAYER_CONFIG[layer];
  return L.divIcon({
    className: 'custom-esise-marker',
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -26],
    html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${cfg.color};border:2px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;">
      <span style="transform:rotate(45deg);color:#fff;font-size:9px;font-weight:700;font-family:'DM Sans',sans-serif;">${cfg.short}</span>
    </div>`,
  });
}

export const EsiseWardMap: React.FC<{
  heightClass?: string;
  focusLocationSlug?: string;
}> = ({ heightClass = 'h-[460px]', focusLocationSlug }) => {
  const { locations, pollingCentres, projects, activities, newsArticles, locationNameBySlug } =
    usePortal();
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const [activeLayers, setActiveLayers] = useState<Record<LayerType, boolean>>({
    locations: true,
    pollingCentres: true,
    projects: true,
    activities: true,
    news: true,
  });

  const markers = useMemo<MarkerEntry[]>(() => {
    const out: MarkerEntry[] = [];
    const matchesFocus = (slug?: string) =>
      !focusLocationSlug || slug === focusLocationSlug;

    locations.forEach((loc) => {
      if (typeof loc.lat === 'number' && typeof loc.lng === 'number' && matchesFocus(loc.slug)) {
        const pCount = projects.filter((p) => p.locationSlug === loc.slug).length;
        const aCount = activities.filter((a) => a.locationSlug === loc.slug).length;
        out.push({
          id: `loc-${loc.id}`,
          layer: 'locations',
          title: loc.name,
          subtitle: `${pCount} projects · ${aCount} activities`,
          lat: loc.lat,
          lng: loc.lng,
          href: `/esise-ward/${loc.slug}`,
          verified: loc.verified,
        });
      }
    });

    pollingCentres.forEach((pc) => {
      if (
        typeof pc.lat === 'number' &&
        typeof pc.lng === 'number' &&
        pc.coordinatesVerified &&
        matchesFocus(pc.locationSlug)
      ) {
        out.push({
          id: `pc-${pc.id}`,
          layer: 'pollingCentres',
          title: pc.name,
          subtitle: locationNameBySlug(pc.locationSlug),
          lat: pc.lat,
          lng: pc.lng,
          href: pc.locationSlug ? `/esise-ward/${pc.locationSlug}` : '/esise-ward',
          verified: true,
        });
      }
    });

    projects.forEach((p) => {
      if (
        typeof p.lat === 'number' &&
        typeof p.lng === 'number' &&
        matchesFocus(p.locationSlug)
      ) {
        out.push({
          id: `proj-${p.id}`,
          layer: 'projects',
          title: p.title,
          subtitle: `${p.status.toUpperCase()} · ${locationNameBySlug(p.locationSlug)}`,
          lat: p.lat,
          lng: p.lng,
          href: `/projects/${p.id}`,
          verified: Boolean(p.coordinatesVerified),
        });
      }
    });

    activities.forEach((a) => {
      if (
        typeof a.lat === 'number' &&
        typeof a.lng === 'number' &&
        matchesFocus(a.locationSlug)
      ) {
        out.push({
          id: `act-${a.id}`,
          layer: 'activities',
          title: a.title,
          subtitle: `${a.activityDate} · ${locationNameBySlug(a.locationSlug)}`,
          lat: a.lat,
          lng: a.lng,
          href: `/activities`,
          verified: Boolean(a.coordinatesVerified),
        });
      }
    });

    newsArticles.forEach((n) => {
      if (
        typeof n.lat === 'number' &&
        typeof n.lng === 'number' &&
        matchesFocus(n.primaryLocationSlug)
      ) {
        out.push({
          id: `news-${n.id}`,
          layer: 'news',
          title: n.title,
          subtitle: `${n.category} · ${locationNameBySlug(n.primaryLocationSlug)}`,
          lat: n.lat,
          lng: n.lng,
          href: `/news/${n.slug}`,
          verified: Boolean(n.coordinatesVerified),
        });
      }
    });

    return out;
  }, [locations, pollingCentres, projects, activities, newsArticles, focusLocationSlug, locationNameBySlug]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, {
      center: BORABU_APPROX_VIEW_CENTER,
      zoom: BORABU_APPROX_VIEW_ZOOM,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = markersLayerRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const visible = markers.filter((m) => activeLayers[m.layer]);

    visible.forEach((m) => {
      const marker = L.marker([m.lat, m.lng], { icon: makeIcon(m.layer) });
      const popupHtml = `
        <div style="min-width:190px;font-family:'DM Sans',sans-serif;">
          <p style="font-size:10px;text-transform:uppercase;letter-spacing:0.12em;color:${LAYER_CONFIG[m.layer].color};font-weight:700;margin:0 0 4px 0;">
            ${escapeHtml(LAYER_CONFIG[m.layer].label)}${m.verified ? ' · Verified' : ' · Preliminary'}
          </p>
          <p style="font-size:14px;font-weight:600;color:#071B63;margin:0 0 4px 0;">
            ${escapeHtml(m.title)}
          </p>
          <p style="font-size:12px;color:#68738A;margin:0 0 10px 0;">
            ${escapeHtml(m.subtitle)}
          </p>
          <a href="${escapeHtml(m.href)}" style="font-size:12px;font-weight:600;color:#1554C7;text-decoration:none;">
            Open record →
          </a>
        </div>`;
      marker.bindPopup(popupHtml);
      marker.addTo(group);
    });

    if (visible.length > 0) {
      const bounds = L.latLngBounds(visible.map((m) => [m.lat, m.lng] as [number, number]));
      map.fitBounds(bounds.pad(0.25), { maxZoom: 15 });
    } else {
      map.setView(BORABU_APPROX_VIEW_CENTER, BORABU_APPROX_VIEW_ZOOM);
    }
  }, [markers, activeLayers]);

  const toggleLayer = (layer: LayerType) => {
    setActiveLayers((prev) => ({ ...prev, [layer]: !prev[layer] }));
  };

  return (
    <div className="bg-white border border-[#E4E9F2] rounded-xl overflow-hidden shadow-sm">
      <div className="p-4 border-b border-[#E4E9F2] flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-[#F5F7FC]">
        <div className="flex flex-wrap items-center gap-2">
          {(Object.keys(LAYER_CONFIG) as LayerType[]).map((key) => {
            const cfg = LAYER_CONFIG[key];
            const active = activeLayers[key];
            const count = markers.filter((m) => m.layer === key).length;
            return (
              <button
                key={key}
                type="button"
                onClick={() => toggleLayer(key)}
                className={`px-3 py-1.5 text-xs font-medium border rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                  active
                    ? 'bg-[#071B63] text-white border-[#071B63]'
                    : 'bg-white text-[#68738A] border-[#E4E9F2] hover:border-[#1554C7] hover:text-[#1554C7]'
                }`}
              >
                <span
                  className="inline-block w-2 h-2 rounded-full"
                  style={{ backgroundColor: active ? '#E6007E' : cfg.color }}
                />
                {cfg.label}
                <span className="tabular-nums opacity-80">({count})</span>
              </button>
            );
          })}
        </div>

        <p className="text-xs text-[#68738A] flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-[#1554C7] shrink-0" />
          <span>
            Approximate Borabu / Esise area view — official ward boundary polygons are not fabricated.
          </span>
        </p>
      </div>

      <div className={`relative w-full ${heightClass}`}>
        <div ref={mapContainerRef} className="w-full h-full" />
        {markers.length === 0 && (
          <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:max-w-md bg-white/95 backdrop-blur-sm border border-[#E4E9F2] rounded-xl p-4 z-30 shadow-md">
            <p className="text-xs uppercase tracking-[0.14em] text-[#E6007E] font-semibold mb-1">
              Awaiting Verified Coordinates
            </p>
            <p className="text-xs text-[#68738A] leading-relaxed">
              No verified GPS pins are stored yet. Administrators can enter exact coordinates for locations, polling centres, projects, and activities in the{' '}
              <Link to="/admin/login" className="text-[#1554C7] underline font-semibold">
                Admin Dashboard
              </Link>
              .
            </p>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E9F2] border-t border-[#E4E9F2] bg-[#F5F7FC]">
        {locations.map((loc) => {
          const pCount = projects.filter((p) => p.locationSlug === loc.slug).length;
          const aCount = activities.filter((a) => a.locationSlug === loc.slug).length;
          const nCount = newsArticles.filter(
            (n) => n.primaryLocationSlug === loc.slug || n.locationSlugs?.includes(loc.slug)
          ).length;
          return (
            <Link
              key={loc.id}
              to={`/esise-ward/${loc.slug}`}
              className="p-4 hover:bg-white transition-colors block"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="font-semibold text-sm text-[#071B63]">{loc.name}</span>
                <span className="text-[11px] uppercase tracking-wider text-[#1554C7] font-medium">
                  {loc.verified ? 'Verified' : 'Preliminary'}
                </span>
              </div>
              <p className="text-xs text-[#68738A] tabular-nums">
                {pCount} projects · {aCount} activities · {nCount} news
              </p>
            </Link>
          );
        })}
      </div>
    </div>
  );
};
