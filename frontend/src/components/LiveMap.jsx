import { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import 'leaflet.heat';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const PRIORITY_COLOR = {
  low: '#64748b',
  medium: '#1F6F54',
  high: '#D97706',
  critical: '#E85D4C',
};

function ClusterLayer({ points }) {
  const map = useMap();

  useEffect(() => {
    const group = L.markerClusterGroup();
    points.forEach((p) => {
      const marker = L.circleMarker([p.lat, p.lng], {
        radius: 9,
        color: '#fff',
        weight: 2,
        fillColor: PRIORITY_COLOR[p.priority] || PRIORITY_COLOR.medium,
        fillOpacity: 0.9,
      });
      marker.bindPopup(
        `<strong>${p.title}</strong><br/>${p.public_id}<br/>${p.status} · ${p.priority}`
      );
      group.addLayer(marker);
    });
    map.addLayer(group);
    return () => map.removeLayer(group);
  }, [map, points]);

  return null;
}

function HeatLayer({ points, enabled }) {
  const map = useMap();
  useEffect(() => {
    if (!enabled || !points.length) return;
    const heat = L.heatLayer(
      points.map((p) => [p.lat, p.lng, p.priority === 'critical' ? 1 : p.priority === 'high' ? 0.7 : 0.4]),
      { radius: 28, blur: 22, maxZoom: 17 }
    );
    map.addLayer(heat);
    return () => map.removeLayer(heat);
  }, [map, points, enabled]);
  return null;
}

export default function LiveMap({ complaints = [], className, height = '420px' }) {
  const [heat, setHeat] = useState(false);
  const points = useMemo(
    () => complaints.filter((c) => c.lat != null && c.lng != null),
    [complaints]
  );
  const center = points.length ? [points[0].lat, points[0].lng] : [28.6139, 77.209];

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2 text-xs">
          {Object.entries(PRIORITY_COLOR).map(([k, color]) => (
            <span key={k} className="inline-flex items-center gap-1.5 capitalize">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
              {k}
            </span>
          ))}
        </div>
        <Button size="sm" variant={heat ? 'default' : 'secondary'} onClick={() => setHeat((h) => !h)}>
          {heat ? 'Heatmap on' : 'Heatmap'}
        </Button>
      </div>
      <div style={{ height }} className="overflow-hidden rounded-2xl border border-forest/10 dark:border-white/10">
        <MapContainer center={center} zoom={13} style={{ height: '100%', width: '100%' }} scrollWheelZoom>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {!heat && <ClusterLayer points={points} />}
          <HeatLayer points={points} enabled={heat} />
          {heat &&
            points.map((p) => (
              <CircleMarker
                key={p.id}
                center={[p.lat, p.lng]}
                radius={4}
                pathOptions={{ color: PRIORITY_COLOR[p.priority], fillOpacity: 0.2 }}
              >
                <Popup>
                  <div className="space-y-1">
                    <strong>{p.title}</strong>
                    <div>
                      <Badge>{p.status}</Badge>
                    </div>
                  </div>
                </Popup>
              </CircleMarker>
            ))}
        </MapContainer>
      </div>
      <p className="text-[11px] text-ink/45 dark:text-white/40">
        Leaflet + OSM tiles (free). No Mapbox key required.
      </p>
    </div>
  );
}
