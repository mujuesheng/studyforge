import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, X, ZoomIn } from 'lucide-react';
import { QuizImageItem } from '../types/study';
import { assetUrl } from '../utils/assetUrl';

export const StemFiguresStrip: React.FC<{ images?: QuizImageItem[] }> = ({ images }) => {
  const [zoomed, setZoomed] = useState<QuizImageItem | null>(null);

  useEffect(() => {
    if (!zoomed) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomed(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomed]);

  if (!images || images.length === 0) return null;

  return (
    <>
      <div className="mt-3 space-y-2.5">
        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500">
          <ImageIcon className="w-3.5 h-3.5 text-stone-400" />
          题目附图（点击放大）
        </div>
        <div className="space-y-3">
          {images.map((img, i) => (
            <figure key={i} className="space-y-1.5">
              <button
                type="button"
                onClick={() => setZoomed(img)}
                className="group relative block w-full overflow-hidden rounded-lg border border-stone-200 bg-white hover:border-stone-400 transition cursor-zoom-in text-left"
              >
                <img
                  src={assetUrl(img.src)}
                  alt={img.caption || '题目附图'}
                  loading="lazy"
                  className="w-full max-h-[520px] object-contain mx-auto bg-white p-2.5"
                />
                <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-stone-900/75 text-white text-[11px] font-medium opacity-80 group-hover:opacity-100 transition">
                  <ZoomIn className="w-3 h-3" />
                  放大
                </span>
              </button>
              {img.caption && (
                <figcaption className="text-[11.5px] text-stone-500 text-center">
                  {img.caption}
                </figcaption>
              )}
            </figure>
          ))}
        </div>
      </div>

      {zoomed && (
        <div
          className="fixed inset-0 z-50 bg-stone-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setZoomed(null)}
        >
          <div
            className="relative max-w-5xl w-full max-h-[90vh] bg-white rounded-xl border border-stone-200 p-3 flex flex-col gap-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-1">
              <span className="text-xs font-medium text-stone-600 truncate">
                {zoomed.caption || '题目附图预览'}
              </span>
              <button
                type="button"
                onClick={() => setZoomed(null)}
                className="p-1 rounded-md text-stone-500 hover:text-stone-900 hover:bg-stone-100 cursor-pointer"
                aria-label="关闭大图"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-auto flex-1 flex items-center justify-center bg-[#FAF9F6] rounded-lg p-2">
              <img
                src={assetUrl(zoomed.src)}
                alt={zoomed.caption || '题目附图'}
                className="max-w-full max-h-[78vh] object-contain bg-white rounded"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
