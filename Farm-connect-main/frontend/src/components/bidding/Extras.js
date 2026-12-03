import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Upload, X, History } from 'lucide-react';
import { toast } from 'sonner';

import { API_URL, BACKEND_URL } from '../../config';
export const fileUrl = (id) => `${BACKEND_URL}/api/files/${id}`;

export const ImageUpload = ({ images, onChange, max = 3 }) => {
  const [uploading, setUploading] = useState(false);

  const handleFiles = async (e) => {
    const files = Array.from(e.target.files || []).slice(0, max - images.length);
    if (!files.length) return;
    setUploading(true);
    try {
      const ids = [];
      for (const f of files) {
        const fd = new FormData();
        fd.append('file', f);
        const r = await axios.post(`${API_URL}/uploads/image`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        ids.push(r.data.id);
      }
      onChange([...images, ...ids]);
      toast.success(`${ids.length} photo(s) uploaded`);
    } catch (err) {
      toast.error(err.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  return (
    <div data-testid="image-upload">
      <div className="flex gap-3 flex-wrap">
        {images.map((id) => (
          <div key={id} className="relative w-20 h-20 rounded-lg overflow-hidden border border-[#E2E2DC]">
            <img src={fileUrl(id)} alt="produce" className="w-full h-full object-cover" />
            <button type="button" onClick={() => onChange(images.filter((i) => i !== id))} className="absolute top-0.5 right-0.5 bg-white/90 rounded-full p-0.5" data-testid={`remove-image-${id}`}>
              <X className="w-3 h-3" />
            </button>
          </div>
        ))}
        {images.length < max && (
          <label className="w-20 h-20 rounded-lg border-2 border-dashed border-[#E2E2DC] flex flex-col items-center justify-center text-xs text-[#71717A] cursor-pointer hover:border-[#1A4D2E] hover:text-[#1A4D2E] transition-colors">
            <Upload className="w-5 h-5 mb-1" />
            {uploading ? 'Uploading…' : 'Add photo'}
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={handleFiles} disabled={uploading} data-testid="image-file-input" />
          </label>
        )}
      </div>
      <p className="text-xs text-[#71717A] mt-2">Up to {max} photos · JPG/PNG/WEBP · max 5MB each</p>
    </div>
  );
};

export const AuditTimeline = ({ requestId }) => {
  const [items, setItems] = useState([]);
  useEffect(() => {
    if (!requestId) return;
    axios.get(`${API_URL}/audit/request/${requestId}`).then((r) => setItems(r.data)).catch(() => {});
  }, [requestId]);
  if (!items.length) return null;
  return (
    <div className="bg-white rounded-xl border border-[#E2E2DC] p-6" data-testid="audit-timeline">
      <div className="flex items-center gap-2 mb-4">
        <History className="w-5 h-5 text-[#1A4D2E]" />
        <h3 className="font-semibold text-[#1A1A1A]" style={{ fontFamily: "'Playfair Display', serif" }}>Transaction History</h3>
        <span className="text-xs text-[#71717A] ml-auto">Blockchain-ready audit log (stored in database)</span>
      </div>
      <ol className="relative border-l border-[#E2E2DC] ml-2 space-y-4">
        {items.map((t) => (
          <li key={t.id} className="ml-4" data-testid={`audit-item-${t.action}`}>
            <span className="absolute -left-1.5 w-3 h-3 rounded-full bg-[#1A4D2E]" />
            <p className="text-sm font-medium text-[#1A1A1A]">{t.action.replace(/_/g, ' ')}</p>
            <p className="text-xs text-[#71717A]">
              {new Date(t.timestamp).toLocaleString()} · Txn {t.id.slice(0, 8)}
              {t.previous_status || t.new_status ? ` · ${t.previous_status || '—'} → ${t.new_status || '—'}` : ''}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
};
