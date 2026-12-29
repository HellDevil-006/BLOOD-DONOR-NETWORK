'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { NearbyDonorSummary } from '@blood-donor/shared';

interface DonorMapProps {
  centerLat: number;
  centerLng: number;
  radiusKm?: number;
  centerLabel?: string;
  donors?: NearbyDonorSummary[];
}

export default function DonorMap({
  centerLat,
  centerLng,
  radiusKm = 30,
  centerLabel = 'Search Center',
  donors = [],
}: DonorMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    if (!mapRef.current) {
      mapRef.current = L.map(containerRef.current).setView([centerLat, centerLng], 12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(mapRef.current);
    }

    const map = mapRef.current;
    map.setView([centerLat, centerLng], radiusKm >= 30 ? 9 : radiusKm >= 15 ? 10 : 12);

    // Clear existing non-tile layers before redrawing
    map.eachLayer((layer) => {
      if (!(layer instanceof L.TileLayer)) {
        map.removeLayer(layer);
      }
    });

    // Center marker (hospital / search point)
    L.circleMarker([centerLat, centerLng], {
      radius: 9,
      color: '#991b1b',
      fillColor: '#dc2626',
      fillOpacity: 0.9,
      weight: 2,
    })
      .bindPopup(`<strong>${centerLabel}</strong>`)
      .addTo(map);

    // Search radius ring
    L.circle([centerLat, centerLng], {
      radius: radiusKm * 1000,
      color: '#dc2626',
      fillColor: '#fecaca',
      fillOpacity: 0.12,
      weight: 1.5,
      dashArray: '6 4',
    }).addTo(map);

    // Privacy-safe approximate donor zones
    donors.forEach((donor) => {
      L.circle([donor.approxLat, donor.approxLng], {
        radius: 600,
        color: '#0284c7',
        fillColor: '#38bdf8',
        fillOpacity: 0.35,
        weight: 1.5,
      })
        .bindPopup(
          `<div>
            <strong>${donor.displayName} (${donor.bloodGroup})</strong><br/>
            ~${donor.distanceKm} km away &middot; ${donor.city}<br/>
            <small>Exact location hidden for privacy</small>
          </div>`,
        )
        .addTo(map);
    });
  }, [centerLat, centerLng, radiusKm, centerLabel, donors]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="h-80 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
    />
  );
}
