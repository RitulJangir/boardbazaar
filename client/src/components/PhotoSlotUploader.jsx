import React, { useMemo } from 'react';
import { Upload, X, Camera } from 'lucide-react';
import { getAssetUrl } from '../api';

export const PHOTO_SLOT_DEFS = [
  { key: 'day', label: 'Day View', hint: 'Main cover photo' },
  { key: 'night', label: 'Night Lit View', hint: 'Lighting / LED clarity' },
  { key: 'longshot', label: 'Long-Shot Traffic', hint: 'Road approach & sightline' }
];

export default function PhotoSlotUploader({
  files = {},
  existingUrls = {},
  onFileSelect,
  onClearSlot
}) {
  const previews = useMemo(() => {
    const map = {};
    for (const slot of PHOTO_SLOT_DEFS) {
      if (files[slot.key]) {
        map[slot.key] = URL.createObjectURL(files[slot.key]);
      } else if (existingUrls[slot.key]) {
        map[slot.key] = getAssetUrl(existingUrls[slot.key]);
      }
    }
    return map;
  }, [files, existingUrls]);

  return (
    <div>
      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
        <Camera className="h-3.5 w-3.5 text-brand-600" />
        Site Photos — Upload up to 3 Angles (JPG / PNG / WEBP, max 5MB each)
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {PHOTO_SLOT_DEFS.map((slot) => {
          const previewUrl = previews[slot.key];
          return (
            <div
              key={slot.key}
              className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
            >
              <div className="flex items-center justify-between border-b bg-white px-2.5 py-1.5">
                <div>
                  <div className="text-[11px] font-bold text-slate-800">{slot.label}</div>
                  <div className="text-[10px] text-slate-500">{slot.hint}</div>
                </div>
                {previewUrl && (
                  <button
                    type="button"
                    onClick={() => onClearSlot(slot.key)}
                    title="Remove photo"
                    className="rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {previewUrl ? (
                <div className="relative h-28 w-full bg-slate-200">
                  <img
                    src={previewUrl}
                    alt={slot.label}
                    className="h-full w-full object-cover"
                  />
                  <label className="absolute bottom-1.5 right-1.5 cursor-pointer rounded-md bg-slate-900/80 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-slate-900">
                    Replace
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) onFileSelect(slot.key, f);
                      }}
                    />
                  </label>
                </div>
              ) : (
                <label className="flex h-28 cursor-pointer flex-col items-center justify-center gap-1 p-2 text-center text-[11px] text-slate-500 hover:bg-slate-100">
                  <Upload className="h-4 w-4 text-brand-600" />
                  <span className="font-semibold text-slate-700">Upload Photo</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) onFileSelect(slot.key, f);
                    }}
                  />
                </label>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
