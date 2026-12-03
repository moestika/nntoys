import { useEffect, useState } from 'react';
import { useStore } from '../contexts/StoreContext';

interface StoreLogoProps {
  className?: string;
  showTextFallback?: boolean;
}

/**
 * Urutan prioritas logo:
 * 1. logo_url yang diupload di Pengaturan Toko (Supabase Storage)
 * 2. ./logo.png jika kamu menaruh file logo.png di folder public/
 * 3. ./logo-default.svg (logo bawaan nntoys.id)
 */
export function StoreLogo({ className = 'h-10 w-auto', showTextFallback = false }: StoreLogoProps) {
  const { settings } = useStore();
  const [srcIndex, setSrcIndex] = useState(0);

  const candidates = [
    ...(settings.logo_url ? [settings.logo_url] : []),
    './logo.png',
    './logo-default.svg',
  ];

  useEffect(() => {
    setSrcIndex(0);
  }, [settings.logo_url]);

  const currentSrc = candidates[srcIndex] || './logo-default.svg';

  return (
    <div className="flex items-center gap-2.5">
      <img
        src={currentSrc}
        alt={settings.store_name}
        className={`${className} object-contain`}
        onError={() => {
          if (srcIndex < candidates.length - 1) {
            setSrcIndex((prev) => prev + 1);
          }
        }}
      />
      {showTextFallback && settings.logo_url && (
        <span className="font-extrabold tracking-tight text-slate-900 text-lg">
          {settings.store_name}
        </span>
      )}
    </div>
  );
}
