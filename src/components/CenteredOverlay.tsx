import React, { ReactNode, useEffect } from 'react';
import { createPortal } from 'react-dom';

interface CenteredOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  ariaLabel: string;
  children: ReactNode;
  panelClassName?: string;
  layerClassName?: string;
}

export const CenteredOverlay: React.FC<CenteredOverlayProps> = ({
  isOpen,
  onClose,
  ariaLabel,
  children,
  panelClassName = '',
  layerClassName = ''
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className={`fixed inset-0 z-[100] flex items-center justify-center bg-stone-950/70 backdrop-blur-sm p-4 ${layerClassName}`}
      onMouseDown={event => {
        event.stopPropagation();
        if (event.target === event.currentTarget) onClose();
      }}
      onTouchStart={event => event.stopPropagation()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        className={`w-full max-w-[calc(100vw-2rem)] max-h-[85dvh] overflow-y-auto overscroll-contain rounded-2xl shadow-2xl ${panelClassName}`}
        onMouseDown={event => event.stopPropagation()}
      >
        {children}
      </div>
    </div>,
    document.body
  );
};
