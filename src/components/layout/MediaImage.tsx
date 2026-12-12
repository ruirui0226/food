import React, {useState} from 'react';
import {Utensils} from 'lucide-react';
import {useMediaObjectUrl} from '../../hooks/useMediaObjectUrl';

interface MediaImageProps {
  mediaId?: string;
  alt: string;
  className?: string;
  aspectClassName?: string;
  fallbackTitle?: string;
}

export const MediaImage: React.FC<MediaImageProps> = ({
  mediaId,
  alt,
  className = '',
  aspectClassName = 'aspect-[4/3]',
  fallbackTitle,
}) => {
  const objectUrl = useMediaObjectUrl(mediaId);
  const [failed, setFailed] = useState(false);

  if (!objectUrl || failed) {
    return (
      <div
        className={`${aspectClassName} flex flex-col items-center justify-center gap-2 rounded-xl border border-[#E8DED0] bg-gradient-to-br from-[#F7F2E9] via-[#EFE8DC] to-[#E9DFD0] px-4 text-center ${className}`}
      >
        <Utensils className="h-6 w-6 text-[#80654F]/70" strokeWidth={1.5} />
        {fallbackTitle && (
          <span className="line-clamp-2 font-serif-display text-sm font-medium text-[#46382F]/80">
            {fallbackTitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`${aspectClassName} overflow-hidden rounded-xl bg-[#EFE8DC] ${className}`}>
      <img
        src={objectUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />
    </div>
  );
};
