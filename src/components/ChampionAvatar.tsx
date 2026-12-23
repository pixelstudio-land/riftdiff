import { useState } from 'react';
import { getChampionAvatarUrl } from '../config/brand';
import { CHAMPION_BY_ID } from '../data';
import type { Champion } from '../engine/types';

interface ChampionAvatarProps {
  championId?: string | null;
  champion?: Champion | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  ring?: 'gold' | 'edge' | 'danger' | 'none';
  rounded?: 'square' | 'circle';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<ChampionAvatarProps['size']>, string> = {
  xs: 'w-[18px] h-[18px] text-[8px]',
  sm: 'w-6 h-6 text-[9px]',
  md: 'w-10 h-10 text-xs',
  lg: 'w-12 h-12 text-sm',
  xl: 'w-16 h-16 text-base',
};

const RING_CLASSES: Record<NonNullable<ChampionAvatarProps['ring']>, string> = {
  gold: 'ring-2 ring-[#D4A94E]',
  edge: 'ring-2 ring-[#10B981]',
  danger: 'ring-2 ring-[#F43F5E]',
  none: 'ring-1 ring-white/10',
};

export function ChampionAvatar({
  championId,
  champion,
  size = 'md',
  ring = 'none',
  rounded = 'square',
  className = '',
}: ChampionAvatarProps) {
  const [failed, setFailed] = useState(false);
  const champ = champion ?? (championId ? CHAMPION_BY_ID[championId] : null);
  const shape = rounded === 'circle' ? 'rounded-full' : 'rounded-md';

  if (!champ) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} ${shape} bg-[#181B22] ring-1 ring-white/10 flex items-center justify-center text-slate-500 font-bold shrink-0 ${className}`}
      >
        ?
      </div>
    );
  }

  const initials = champ.name
    .replace(/[^A-Za-zÀ-ÿ\s]/g, '')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className={`${SIZE_CLASSES[size]} ${RING_CLASSES[ring]} ${shape} overflow-hidden shrink-0 bg-[#181B22] flex items-center justify-center font-telemetry font-bold text-slate-200 ${className}`}
      title={champ.name}
    >
      {!failed ? (
        <img
          src={champ.avatarUrl || getChampionAvatarUrl(champ.ddragonKey)}
          alt={champ.name}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover scale-[1.1]"
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}
