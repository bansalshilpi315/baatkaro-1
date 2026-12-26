import { getFighterPortraitDataUrl } from '../game/characters';
import type { FighterId } from '../game/types';

interface FighterPortraitProps {
  id: FighterId;
  alt: string;
  className?: string;
}

/**
 * Renders 100% code-generated stylized cartoon arcade portraits via HTML5 Canvas
 * for all fighters (zero external face photos, zero network requests).
 */
export function FighterPortrait({ id, alt, className }: FighterPortraitProps) {
  return (
    <img
      src={getFighterPortraitDataUrl(id)}
      alt={alt}
      className={className?.trim()}
    />
  );
}
