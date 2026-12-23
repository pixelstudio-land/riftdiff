import { Shield, Sparkles, Swords, Zap } from 'lucide-react';
import { useState } from 'react';

interface MediaIconProps {
  src: string;
  alt: string;
  category?: 'item' | 'boot' | 'enchant' | 'rune';
  className?: string;
  rounded?: 'square' | 'circle';
}

export function MediaIcon({
  src,
  alt,
  category = 'item',
  className = 'w-12 h-12',
  rounded = 'square',
}: MediaIconProps) {
  const [failed, setFailed] = useState(false);

  const shape = rounded === 'circle' ? 'rounded-full' : 'rounded-lg';

  if (failed || !src) {
    const FallbackIcon =
      category === 'boot'
        ? Zap
        : category === 'enchant'
          ? Sparkles
          : category === 'rune'
            ? Shield
            : Swords;
    return (
      <div
        className={`${className} ${shape} bg-[#181B22] border border-white/10 flex items-center justify-center text-[#D4A94E] shrink-0`}
        title={alt}
      >
        <FallbackIcon className="w-1/2 h-1/2" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${className} ${shape} object-cover bg-[#08090C] shrink-0`}
    />
  );
}
