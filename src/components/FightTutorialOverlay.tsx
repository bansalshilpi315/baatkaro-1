import { Check, FastForward, GraduationCap } from 'lucide-react';
import type { DeviceMode } from '../game/deviceMode';
import {
  getTutorialStepCopy,
  TUTORIAL_STEP_ORDER,
  type TutorialState,
} from '../game/tutorialState';

interface FightTutorialOverlayProps {
  tutorial: TutorialState;
  deviceMode: DeviceMode | null;
  completionToastVisible: boolean;
  hiddenForCutscene: boolean;
  onSkip: () => void;
}

export function FightTutorialOverlay({
  tutorial,
  deviceMode,
  completionToastVisible,
  hiddenForCutscene,
  onSkip,
}: FightTutorialOverlayProps) {
  if (completionToastVisible) {
    return (
      <div
        role="status"
        aria-live="polite"
        data-testid="tutorial-complete-banner"
        className="pointer-events-none fixed top-[3.6rem] left-1/2 z-40 -translate-x-1/2 sm:top-[5.3rem]"
      >
        <div className="arcade-glass flex items-center gap-2 rounded-xl !border-[#4ade80]/75 px-4 py-1.5 font-display text-sm font-extrabold uppercase italic tracking-wider text-[#dcfce7] sm:text-base">
          <Check className="h-4 w-4 text-[#4ade80]" aria-hidden="true" />
          <span>TUTORIAL COMPLETE! FIGHT ON!</span>
        </div>
      </div>
    );
  }

  if (!tutorial.active || tutorial.step === 'complete' || hiddenForCutscene) {
    return null;
  }

  const copy = getTutorialStepCopy(tutorial.step, deviceMode);

  return (
    <div
      data-testid="fight-tutorial-overlay"
      data-step={tutorial.step}
      className="tutorial-overlay-wrap pointer-events-none fixed inset-x-0 top-[3.35rem] z-35 flex justify-center px-3 sm:top-[5.15rem]"
    >
      <div className="tutorial-overlay-card arcade-glass-accent pointer-events-auto flex max-w-2xl flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-xl px-3.5 py-1.5 text-white">
        {/* Step Pill + Progress Pips */}
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-md bg-[#dc2626] px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-white sm:text-[11px]">
            <GraduationCap className="h-3 w-3 text-[var(--theme-primary)]" aria-hidden="true" />
            <span>
              {copy.stepNumber}/{copy.totalSteps}
            </span>
          </span>

          <div className="hidden items-center gap-0.5 sm:flex" aria-hidden="true">
            {TUTORIAL_STEP_ORDER.map((stepId, idx) => {
              const done = idx + 1 < copy.stepNumber;
              const current = stepId === tutorial.step;
              return (
                <span
                  key={stepId}
                  className={`h-1.5 w-3 rounded-full transition-colors ${
                    done ? 'bg-[#4ade80]' : current ? 'bg-[var(--theme-primary)]' : 'bg-white/20'
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* Step Title */}
        <span
          data-testid="tutorial-step-title"
          className="tutorial-step-title font-display text-sm font-extrabold uppercase italic leading-none tracking-wide text-[var(--theme-primary)] sm:text-base"
        >
          {copy.title}
        </span>

        {/* Step 1 Compact Inline Left/Right Checkmarks */}
        {tutorial.step === 'move' && (
          <div className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider">
            <span
              data-testid="tutorial-check-left"
              className={`inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 leading-none ${
                tutorial.movedLeft
                  ? 'border-[#4ade80] bg-[#14532d]/85 text-[#bbf7d0]'
                  : 'border-white/25 bg-[#0b101d] text-white/70'
              }`}
            >
              {tutorial.movedLeft && <Check className="h-2.5 w-2.5" aria-hidden="true" />}
              <span>← L</span>
            </span>
            <span
              data-testid="tutorial-check-right"
              className={`inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 leading-none ${
                tutorial.movedRight
                  ? 'border-[#4ade80] bg-[#14532d]/85 text-[#bbf7d0]'
                  : 'border-white/25 bg-[#0b101d] text-white/70'
              }`}
            >
              {tutorial.movedRight && <Check className="h-2.5 w-2.5" aria-hidden="true" />}
              <span>R →</span>
            </span>
          </div>
        )}

        {/* Control Hint Badge */}
        <span
          data-testid="tutorial-control-hint"
          className="tutorial-control-pill rounded-md border border-[var(--theme-primary)]/70 bg-[#0b101d]/85 px-2 py-0.5 font-mono-num text-[10px] font-extrabold leading-tight tracking-wide text-[var(--theme-primary)] sm:text-[11px]"
        >
          {copy.controlHint}
        </span>

        {/* Skip Tutorial Action */}
        <button
          type="button"
          data-testid="skip-tutorial-btn"
          onClick={(e) => {
            e.stopPropagation();
            onSkip();
          }}
          className="arcade-glass-btn inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-white/90 hover:text-[var(--theme-primary)] active:scale-[0.95] sm:text-[11px]"
        >
          <span>Skip</span>
          <FastForward className="h-2.5 w-2.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
