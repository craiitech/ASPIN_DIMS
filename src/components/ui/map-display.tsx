
'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Manually configure Leaflet's default icon paths to fix an issue with webpack.
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// A simple mapping of barangay names to approximate coordinates for Odiongan.
// In a real application, this would ideally come from a GeoJSON file or an API.
const odionganBarangayCoordinates: { [key: string]: [number, number] } = {
    'Amatong': [12.410, 122.015],
    'Anahao': [12.420, 122.020],
    'Bangon': [12.400, 122.005],
    'Batiano': [12.390, 122.010],
    'Budiong': [12.380, 122.000],
    'Canduyong': [12.370, 121.990],
    'Dapawan': [12.430, 122.030],
    'Gabawan': [12.440, 122.040],
    'Libertad': [12.405, 122.008], // Close to Poblacion
    'Ligaya': [12.402, 122.003],  // Poblacion area
    'Liwanag': [12.398, 122.000], // Poblacion area
    'Liwayway': [12.395, 121.997],// Poblacion area
    'Malilico': [12.425, 121.980],
    'Mayha': [12.385, 122.025],
    'Panique': [12.375, 122.035],
    'Pato-o': [12.360, 122.045],
    'Poctoy': [12.399, 121.990], // Poblacion area
    'Progreso Este': [12.355, 122.015],
    'Progreso Weste': [12.350, 122.010],
    'Rizal': [12.365, 122.025],
    'Tabing Dagat': [12.397, 121.995], // Poblacion
    'Tabobo-an': [12.415, 121.995],
    'Tuburan': [12.408, 121.985],
    'Tumingad': [12.340, 122.030],
    'Tulay': [12.345, 122.005]
};

const odionganBounds: L.LatLngBoundsLiteral = [
    [12.33, 121.94], // Southwest corner
    [12.46, 122.06]  // Northeast corner
];

const getCoordinatesForLocation = (locationName: string): [number, number] | null => {
    const parts = locationName.split(',').map(part => part.trim());
    if (parts.length < 2) return null;
    const [city, barangay] = parts;
    
    // For now, we only have coordinates for Odiongan
    if (city.toLowerCase() === 'odiongan') {
        return odionganBarangayCoordinates[barangay] || null;
    }
    
    return null;
};


interface MapDisplayProps {
  position: [number, number];
  markers?: { [key: string]: { owners: number, dogs: number } } | null;
}

const MapDisplay: React.FC<MapDisplayProps> = ({ position, markers }) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<L.Map | null>(null);
  const markerLayer = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (mapRef.current && !mapInstance.current) {
      const map = L.map(mapRef.current, {
          center: position,
          zoom: 13,
          maxBounds: odionganBounds,
          minZoom: 12,
      });
      mapInstance.current = map;
      markerLayer.current = L.layerGroup().addTo(map);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
    }
  }, [position]);

  useEffect(() => {
    if (mapInstance.current && markerLayer.current) {
      // Clear existing markers before adding new ones
      markerLayer.current.clearLayers();

      if (markers) {
        Object.entries(markers).forEach(([locationName, stats]) => {
          const coords = getCoordinatesForLocation(locationName);
          if (coords) {
             const popupContent = `
              <b>${locationName.replace('Odiongan, ', '')}</b><br/>
              Owners: ${stats.owners}<br/>
              Dogs: ${stats.dogs}
            `;
            
            const customIcon = L.divIcon({
                className: 'custom-map-marker',
                html: `
                    <div style="background-color: hsla(221, 83%, 53%, 0.8); color: white; padding: 5px 8px; border-radius: 12px; font-size: 12px; font-weight: bold; border: 1px solid white; white-space: nowrap; text-align: center; display: flex; flex-direction: column;">
                        <span>${stats.dogs} 🐶 | ${stats.owners} 👤</span>
                        <span style="font-size: 10px; font-weight: normal; opacity: 0.8;">${locationName.replace('Odiongan, ', '')}</span>
                    </div>
                `
            });

            L.marker(coords, { icon: customIcon }).addTo(markerLayer.current!).bindPopup(popupContent);
          }
        });
      }
    }
  }, [markers]);

  return <div ref={mapRef} style={{ height: '300px', width: '100%', zIndex: 0 }} />;
};

export default MapDisplay;
