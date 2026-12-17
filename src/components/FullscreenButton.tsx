import type { MouseEvent, PointerEvent, TouchEvent } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';

interface FullscreenButtonProps {
  isFullscreen: boolean;
  isSupported: boolean;
  onToggle: () => void;
  variant: 'title' | 'select' | 'hud';
}

export function FullscreenButton({
  isFullscreen,
  isSupported,
  onToggle,
  variant,
}: FullscreenButtonProps) {
  // Always keep Exit Fullscreen visible if the browser is currently in fullscreen
  if (!isSupported && !isFullscreen) return null;

  const label = isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen';

  const handlePointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
  };

  const handleTouchStart = (e: TouchEvent<HTMLButtonElement>) => {
    e.stopPropagation();
  };

  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.blur();
    onToggle();
  };

  if (variant === 'hud') {
    return (
      <button
        type="button"
        tabIndex={-1}
        data-testid="fullscreen-toggle"
        aria-label={label}
        aria-pressed={isFullscreen}
        title={label}
        onPointerDown={handlePointerDown}
        onTouchStart={handleTouchStart}
        onClick={handleClick}
        className={`hud-util-btn arcade-glass-btn flex h-7 w-7 cursor-pointer items-center justify-center rounded-full active:scale-[0.94] ${
          isFullscreen
            ? 'border-[var(--theme-primary)] text-[var(--theme-primary)]'
            : 'text-white/90 hover:text-[var(--theme-primary)]'
        }`}
      >
        {isFullscreen ? (
          <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>
    );
  }

  if (variant === 'select') {
    return (
      <button
        type="button"
        data-testid="fullscreen-toggle"
        aria-label={label}
        aria-pressed={isFullscreen}
        title={label}
        onPointerDown={handlePointerDown}
        onTouchStart={handleTouchStart}
        onClick={handleClick}
        className={`select-util-btn arcade-glass-btn flex h-9 w-9 cursor-pointer shrink-0 items-center justify-center rounded-xl active:scale-[0.94] ${
          isFullscreen
            ? 'border-[var(--theme-primary)] text-[var(--theme-primary)]'
            : 'text-[var(--theme-primary)]'
        }`}
      >
        {isFullscreen ? (
          <Minimize2 className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Maximize2 className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    );
  }

  // Title screen glass utility button
  return (
    <button
      type="button"
      data-testid="fullscreen-toggle"
      aria-label={label}
      aria-pressed={isFullscreen}
      title={label}
      onPointerDown={handlePointerDown}
      onTouchStart={handleTouchStart}
      onClick={handleClick}
      className={`title-util-btn arcade-glass-btn flex h-10 w-10 cursor-pointer shrink-0 items-center justify-center rounded-xl active:scale-[0.94] ${
        isFullscreen
          ? 'border-[var(--theme-primary)] text-[var(--theme-primary)]'
          : 'text-[var(--theme-primary)]'
      }`}
    >
      {isFullscreen ? (
        <Minimize2 className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
      ) : (
        <Maximize2 className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
      )}
    </button>
  );
}
