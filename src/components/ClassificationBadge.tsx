import React from 'react';
import { CLASSIFICATION_META, type MoveClassification } from '../types/chess';

interface ClassificationBadgeProps {
  classification: MoveClassification;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  xs: { box: 'w-4 h-4', text: 'text-[9px]', icon: 9 },
  sm: { box: 'w-5 h-5', text: 'text-[10px]', icon: 11 },
  md: { box: 'w-6 h-6', text: 'text-[11px]', icon: 13 },
  lg: { box: 'w-7 h-7', text: 'text-[12px]', icon: 16 },
};

export const ClassificationBadge: React.FC<ClassificationBadgeProps> = ({
  classification,
  size = 'sm',
  className = '',
}) => {
  const meta = CLASSIFICATION_META[classification];
  const dims = SIZE_MAP[size];

  return (
    <span
      title={`${meta.label}: ${meta.description}`}
      aria-label={meta.label}
      className={`inline-flex items-center justify-center rounded-full font-extrabold text-white select-none shrink-0 leading-none shadow-sm ${dims.box} ${className}`}
      style={{ backgroundColor: meta.color }}
    >
      {classification === 'book' ? (
        <svg viewBox="0 0 24 24" width={dims.icon} height={dims.icon} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      ) : classification === 'best' ? (
        <svg viewBox="0 0 24 24" width={dims.icon} height={dims.icon} fill="currentColor">
          <path d="M12 2.5l2.85 5.77 6.37.93-4.61 4.49 1.09 6.34L12 17.04l-5.7 2.99 1.09-6.34-4.61-4.49 6.37-.93L12 2.5z" />
        </svg>
      ) : classification === 'excellent' ? (
        <svg viewBox="0 0 24 24" width={dims.icon} height={dims.icon} fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      ) : classification === 'good' ? (
        <svg viewBox="0 0 24 24" width={dims.icon} height={dims.icon} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 12.5l4 4L18 8" />
        </svg>
      ) : classification === 'miss' ? (
        <svg viewBox="0 0 24 24" width={dims.icon} height={dims.icon} fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round">
          <path d="M7 7l10 10M17 7L7 17" />
        </svg>
      ) : (
        <span className={`${dims.text} tracking-tighter font-mono font-bold`}>{meta.symbol}</span>
      )}
    </span>
  );
};
