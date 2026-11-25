import React from 'react';
import { useFarm, FarmIconData } from '../context/FarmContext';

interface FarmBadgeIconProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  customIcon?: FarmIconData;
  customName?: string;
}

const PRESET_EMBLEMS: Record<string, string> = {
  Tractor: '🚜',
  Bull: '🐂',
  Cattle: '🐄',
  Wheat: '🌾',
  Scissors: '✂️',
  Compass: '🧩',
  HeartPulse: '🩺',
  Barn: '🛖',
  Shield: '🛡️',
  Sun: '☀️',
  Tree: '🌲',
  Crown: '👑',
  Mountain: '⛰️'
};

export const OFFICIAL_QK_LOGO = `${import.meta.env.BASE_URL}assets/aistudio/qklabs-logo-precision-hex-1024px__1__5b1b9ea4.png`;

export const FarmBadgeIcon: React.FC<FarmBadgeIconProps> = ({
  className = '',
  size = 'md',
  customIcon,
  customName
}) => {
  const { farmName, farmIcon } = useFarm();

  const iconToUse = customIcon || farmIcon;
  const nameToUse = customName || farmName;

  const sizeClasses = {
    sm: 'w-7 h-7 text-xs rounded-lg',
    md: 'w-9 h-9 sm:w-10 sm:h-10 text-sm rounded-xl',
    lg: 'w-12 h-12 text-lg rounded-2xl',
    xl: 'w-16 h-16 text-xl rounded-2xl'
  }[size];

  // If user uploaded a custom image or specifically requested an image
  if (iconToUse.type === 'image' && iconToUse.value) {
    return (
      <img
        src={iconToUse.value}
        alt={`${nameToUse} Logo`}
        className={`${sizeClasses} border border-emerald-500/40 shadow-sm object-cover bg-stone-950 shrink-0 ${className}`}
        onError={(e) => {
          (e.target as HTMLImageElement).src = OFFICIAL_QK_LOGO;
        }}
      />
    );
  }

  // If user chose a preset emoji
  if (iconToUse.type === 'preset' && PRESET_EMBLEMS[iconToUse.value]) {
    return (
      <div
        className={`${sizeClasses} bg-stone-950 text-emerald-400 border border-emerald-500/40 shadow-sm flex items-center justify-center font-bold select-none shrink-0 ${className}`}
      >
        <span>{PRESET_EMBLEMS[iconToUse.value]}</span>
      </div>
    );
  }

  if (iconToUse.type === 'text') {
    return (
      <div
        className={`${sizeClasses} bg-stone-950 text-emerald-400 border border-emerald-500/40 shadow-sm flex items-center justify-center font-bold font-mono select-none shrink-0 ${className}`}
        title={`${nameToUse} Logo`}
      >
        {iconToUse.value.trim().slice(0, 4).toUpperCase() || nameToUse.slice(0, 3).toUpperCase()}
      </div>
    );
  }

  // Default / Standard: Render official QK Labs precision hexagon logo!
  return (
    <div
      className={`${sizeClasses} bg-stone-950 border border-emerald-500/40 shadow-sm flex items-center justify-center overflow-hidden shrink-0 group-hover:border-cyan-400/80 transition-all ${className}`}
      title={`${nameToUse} Logo`}
    >
      <img 
        src={OFFICIAL_QK_LOGO} 
        alt="QK Labs Logo" 
        className="w-full h-full object-cover"
        onError={(e) => {
          // If relative path fails in any context, fallback to root icon.svg
          (e.target as HTMLImageElement).src = `${import.meta.env.BASE_URL}icon.svg`;
        }}
      />
    </div>
  );
};
