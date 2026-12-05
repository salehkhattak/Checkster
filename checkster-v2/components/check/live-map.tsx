"use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import type { LatLng } from "@/lib/geo";

export interface LivePin {
  id: string;
  lat: number;
  lng: number;
  label: string;
  color: string;
  name?: string;
  sublabel?: string;
  priceLabel?: string;
  approximate?: boolean;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

// Real street map (OpenStreetMap tiles) drawn with Leaflet.
// Leaflet is loaded only in the browser. If anything fails, onError lets the
// caller fall back to the drawn map.
export function LiveMap({
  home,
  homeLabel,
  homeIsReal,
  pins,
  selectedPinId,
  routeToId,
  onSelectPin,
  areaLabel,
  onError,
}: {
  home: LatLng;
  homeLabel: string;
  homeIsReal: boolean;
  pins: LivePin[];
  selectedPinId?: string | null;
  routeToId?: string | null;
  onSelectPin?: (id: string) => void;
  areaLabel: string;
  onError: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const state = useRef<{ L: any; map: any; layer: any } | null>(null);
  const selectRef = useRef(onSelectPin);
  selectRef.current = onSelectPin;
  const errRef = useRef(onError);
  errRef.current = onError;

  // Create the map once.
  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const L = (await import("leaflet")).default;
        if (dead || !box.current) return;
        const map = L.map(box.current, { zoomControl: true, attributionControl: true }).setView([home.lat, home.lng], 14);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        }).addTo(map);
        const layer = L.layerGroup().addTo(map);
        state.current = { L, map, layer };
        setTimeout(() => map.invalidateSize(), 50);
        draw();
      } catch {
        errRef.current();
      }
    })();
    return () => {
      dead = true;
      state.current?.map.remove();
      state.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function draw() {
    const s = state.current;
    if (!s) return;
    const { L, map, layer } = s;
    layer.clearLayers();
    const bounds: [number, number][] = [[home.lat, home.lng]];

    const homeIcon = L.divIcon({
      className: "",
      iconSize: [60, 44],
      iconAnchor: [30, 22],
      html: `<div style="display:flex;flex-direction:column;align-items:center">
        <div style="width:30px;height:30px;border-radius:50%;background:var(--brand);border:2.5px solid var(--ink);box-shadow:0 0 0 ${homeIsReal ? 8 : 0}px rgba(0,0,0,.08)"></div>
        <div style="margin-top:2px;background:var(--ink);color:#fff;font:800 10px system-ui;padding:1px 8px;border-radius:8px">${esc(homeLabel)}</div></div>`,
    });
    L.marker([home.lat, home.lng], { icon: homeIcon, keyboard: false }).addTo(layer);

    pins.forEach((p) => {
      const sel = p.id === selectedPinId;
      const icon = L.divIcon({
        className: "",
        iconSize: [56, 52],
        iconAnchor: [28, 40],
        html: `<div style="display:flex;flex-direction:column;align-items:center">
          ${p.priceLabel ? `<div style="background:var(--ink);color:#fff;font:800 9px system-ui;padding:1px 6px;border-radius:8px;margin-bottom:2px;white-space:nowrap">${esc(p.priceLabel)}</div>` : ""}
          <div style="width:${sel ? 34 : 30}px;height:${sel ? 34 : 30}px;border-radius:50%;background:${p.color};border:2.5px ${p.approximate ? "dashed" : "solid"} var(--ink);color:#fff;font:900 11px system-ui;display:flex;align-items:center;justify-content:center;${sel ? "box-shadow:0 0 0 6px rgba(255,200,0,.55)" : ""}">${esc(p.label)}</div></div>`,
      });
      const m = L.marker([p.lat, p.lng], { icon, title: p.name || p.label }).addTo(layer);
      const tip = [p.name, p.sublabel, p.approximate ? "Approximate area" : ""].filter(Boolean).map((x) => esc(String(x))).join("<br/>");
      if (tip) m.bindTooltip(tip, { direction: "top", offset: [0, -34] });
      m.on("click", () => selectRef.current?.(p.id));
      bounds.push([p.lat, p.lng]);
    });

    const route = pins.find((p) => p.id === (routeToId || selectedPinId));
    if (route) {
      L.polyline(
        [
          [route.lat, route.lng],
          [home.lat, home.lng],
        ],
        { color: "#2b7de9", weight: 5, dashArray: "2 10", lineCap: "round" },
      ).addTo(layer);
    }
    if (bounds.length > 1) map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
    else map.setView([home.lat, home.lng], 14);
  }

  useEffect(() => {
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pins, selectedPinId, routeToId, home.lat, home.lng, homeLabel, homeIsReal]);

  return (
    <div className="relative">
      <div ref={box} className="w-full h-[320px] rounded-3xl border-2 border-ink overflow-hidden z-0" role="application" aria-label={areaLabel} />
      <div className="absolute left-3 top-3 z-[400] rounded-full bg-white border-[1.5px] border-ink px-3 py-0.5 text-[11px] font-extrabold text-ink pointer-events-none">
        {areaLabel}
      </div>
    </div>
  );
}
