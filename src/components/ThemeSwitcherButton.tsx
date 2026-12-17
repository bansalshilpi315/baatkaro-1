import { getThemeConfig, type ThemeId } from '../game/theme';

interface ThemeSwitcherButtonProps {
  themeId: ThemeId;
  onCycleTheme: () => void;
  compact?: boolean;
  showLabel?: boolean;
  testId?: string;
  extraClassName?: string;
}

export function ThemeSwitcherButton({
  themeId,
  onCycleTheme,
  compact = false,
  showLabel = false,
  testId = 'theme-switcher-btn',
  extraClassName = '',
}: ThemeSwitcherButtonProps) {
  const theme = getThemeConfig(themeId);
  const titleText = `Theme: ${theme.name} (Click to Switch)`;

  if (showLabel) {
    return (
      <button
        type="button"
        data-testid={testId}
        data-theme-id={theme.id}
        onClick={(e) => {
          e.currentTarget.blur();
          onCycleTheme();
        }}
        title={titleText}
        aria-label={titleText}
        className={`arcade-glass-pill group inline-flex h-8 cursor-pointer items-center gap-2 rounded-full px-2.5 text-[11px] font-bold tracking-wide text-white/90 transition-transform duration-150 hover:scale-[1.03] active:scale-[0.95] sm:h-9 sm:px-3 sm:text-xs ${extraClassName}`}
      >
        <span
          aria-hidden="true"
          className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-white/40 shadow-inner"
          style={{
            background: `linear-gradient(135deg, ${theme.primary} 0%, ${theme.secondary} 100%)`,
            boxShadow: `0 0 10px ${theme.glow}`,
          }}
        />
        <span className="hidden whitespace-nowrap sm:inline">{theme.shortName}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      data-testid={testId}
      data-theme-id={theme.id}
      onClick={(e) => {
        e.currentTarget.blur();
        onCycleTheme();
      }}
      title={titleText}
      aria-label={titleText}
      className={`arcade-glass-btn group relative flex shrink-0 cursor-pointer items-center justify-center rounded-full transition-transform duration-150 hover:scale-105 active:scale-[0.94] ${
        compact ? 'h-7 w-7 sm:h-8 sm:w-8' : 'h-8 w-8 sm:h-9 sm:w-9'
      } ${extraClassName}`}
    >
      <span
        aria-hidden="true"
        className={`rounded-full border border-white/45 transition-transform duration-200 group-hover:rotate-45 ${
          compact ? 'h-3.5 w-3.5 sm:h-4 sm:w-4' : 'h-4 w-4 sm:h-[18px] sm:w-[18px]'
        }`}
        style={{
          background: `linear-gradient(135deg, ${theme.primary} 0%, ${theme.secondary} 100%)`,
          boxShadow: `0 0 10px ${theme.glow}`,
        }}
      />
    </button>
  );
}
