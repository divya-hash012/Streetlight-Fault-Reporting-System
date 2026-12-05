import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';

interface AuthenticatedImageProps {
  filename: string;
  token: string;
  alt: string;
  className?: string;
}

export function AuthenticatedImage({
  filename,
  token,
  alt,
  className = 'h-56 w-full object-cover rounded-lg',
}: AuthenticatedImageProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    async function load() {
      try {
        setFailed(false);
        const res = await fetch(`/api/uploads/${encodeURIComponent(filename)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error('Unable to load image');
        const blob = await res.blob();
        objectUrl = URL.createObjectURL(blob);
        if (active) setSrc(objectUrl);
      } catch {
        if (active) setFailed(true);
      }
    }

    load();
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [filename, token]);

  if (failed) {
    return (
      <div className="flex h-48 w-full flex-col items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-100 text-slate-500">
        <ImageOff className="h-6 w-6" aria-hidden="true" />
        <span className="text-xs font-medium">Uploaded image unavailable</span>
      </div>
    );
  }

  if (!src) {
    return (
      <div className="h-48 w-full animate-pulse rounded-lg border border-slate-200 bg-slate-100" />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      className={className}
      onError={() => setFailed(true)}
    />
  );
}
