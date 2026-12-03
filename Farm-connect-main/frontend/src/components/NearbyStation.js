import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { TrainFront, MapPin } from 'lucide-react';

import { API_URL } from '../config';

export const NearbyStation = ({ city, mode }) => {
  const [points, setPoints] = useState([]);

  useEffect(() => {
    if (!city) return;
    axios.get(`${API_URL}/collection-points`, { params: { city } })
      .then((r) => setPoints(r.data))
      .catch((e) => console.error('Failed to fetch stations:', e));
  }, [city]);

  const label = mode === 'farmer' ? 'Drop-off Station Near You' : 'Pickup Station Near You';

  return (
    <div className="bg-[#1A4D2E] text-white rounded-xl p-6 relative overflow-hidden" data-testid="nearby-station-card">
      <TrainFront className="absolute -right-4 -bottom-4 w-32 h-32 text-white/10" />
      <div className="flex items-center gap-2 mb-3">
        <TrainFront className="w-5 h-5 text-[#FFD700]" />
        <h2 className="text-lg font-semibold" style={{ fontFamily: "'Playfair Display', serif" }}>{label}</h2>
      </div>
      {!city ? (
        <p className="text-white/70 text-sm" data-testid="nearby-station-empty">Add your city in your profile so we can suggest a railway station.</p>
      ) : points.length === 0 ? (
        <p className="text-white/70 text-sm" data-testid="nearby-station-empty">No station mapped for {city} yet. Admin will assign one on your request.</p>
      ) : (
        <div className="space-y-3 relative">
          {points.map((p) => (
            <div key={p.id} className="flex items-start gap-3" data-testid="nearby-station-item">
              <MapPin className="w-4 h-4 text-[#FFD700] mt-1 shrink-0" />
              <div>
                <p className="font-medium">{p.name}</p>
                <p className="text-sm text-white/70">{p.address}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
