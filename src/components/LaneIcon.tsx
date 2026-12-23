import type { Lane } from '../engine/types';

interface LaneIconProps {
  lane: Lane;
  className?: string;
}

export function LaneIcon({ lane, className = 'w-4 h-4' }: LaneIconProps) {
  switch (lane) {
    case 'baron':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M4 19V5a1 1 0 0 1 1-1h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M19 9v10a1 1 0 0 1-1 1H8" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.32" strokeLinecap="round" />
          <rect x="9" y="9" width="6" height="6" rx="1" fill="currentColor" fillOpacity="0.28" />
        </svg>
      );
    case 'jungle':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3c-2.5 4.2-6 7.5-6 11.5a6 6 0 0 0 12 0C18 10.5 14.5 7.2 12 3Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M12 8v10M8.5 13.5 12 16l3.5-2.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'mid':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M5 19 19 5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M4 12V4h8" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.32" strokeLinecap="round" />
          <path d="M20 12v8h-8" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.32" strokeLinecap="round" />
        </svg>
      );
    case 'dragon':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M20 5v14a1 1 0 0 1-1 1H5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M5 15V5a1 1 0 0 1 1-1h10" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.32" strokeLinecap="round" />
          <path d="M9 9h6v6H9z" fill="currentColor" fillOpacity="0.28" />
        </svg>
      );
    case 'support':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3 5 6v5.5C5 16.4 8 20.1 12 21c4-.9 7-4.6 7-9.5V6l-7-3Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M12 8v8M8.5 11.5h7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
}
