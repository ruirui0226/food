import {useEffect, useState} from 'react';
import {mediaRepo} from '../db/repositories';

export function useMediaObjectUrl(mediaId?: string): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!mediaId) {
      setUrl(null);
      return;
    }

    let cancelled = false;
    let activeUrl: string | null = null;

    mediaRepo
      .get(mediaId)
      .then((asset) => {
        if (cancelled || !asset?.blob) return;
        activeUrl = URL.createObjectURL(asset.blob);
        setUrl(activeUrl);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });

    return () => {
      cancelled = true;
      if (activeUrl) {
        URL.revokeObjectURL(activeUrl);
      }
    };
  }, [mediaId]);

  return url;
}
