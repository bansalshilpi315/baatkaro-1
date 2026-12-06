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
        <div className="flex items-center gap-2 border-2 border-[#4ade80] bg-[#14532d]/95 px-4 py-1.5 font-display text-sm font-extrabold uppercase italic tracking-wider text-[#dcfce7] shadow-[4px_4px_0_#0f0a06] sm:text-base">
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
      <div className="tutorial-overlay-card pointer-events-auto flex max-w-2xl flex-wrap items-center justify-center gap-x-2.5 gap-y-1 border-2 border-[#facc15] bg-[#120d0a]/84 px-3 py-1.5 text-white shadow-[0_8px_22px_rgba(0,0,0,0.65),3px_3px_0_#dc2626] backdrop-blur-xs">
        {/* Step Pill + Progress Pips */}
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 bg-[#dc2626] px-1.5 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-white sm:text-[11px]">
            <GraduationCap className="h-3 w-3 text-[#facc15]" aria-hidden="true" />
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
                  className={`h-1.5 w-3 transition-colors ${
                    done ? 'bg-[#4ade80]' : current ? 'bg-[#facc15]' : 'bg-white/20'
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* Step Title */}
        <span
          data-testid="tutorial-step-title"
          className="tutorial-step-title font-display text-sm font-extrabold uppercase italic leading-none tracking-wide text-[#facc15] sm:text-base"
        >
          {copy.title}
        </span>

        {/* Step 1 Compact Inline Left/Right Checkmarks */}
        {tutorial.step === 'move' && (
          <div className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider">
            <span
              data-testid="tutorial-check-left"
              className={`inline-flex items-center gap-0.5 border px-1.5 py-0.5 leading-none ${
                tutorial.movedLeft
                  ? 'border-[#4ade80] bg-[#14532d]/85 text-[#bbf7d0]'
                  : 'border-white/25 bg-[#1a1410] text-[#a8a29e]'
              }`}
            >
              {tutorial.movedLeft && <Check className="h-2.5 w-2.5" aria-hidden="true" />}
              <span>← L</span>
            </span>
            <span
              data-testid="tutorial-check-right"
              className={`inline-flex items-center gap-0.5 border px-1.5 py-0.5 leading-none ${
                tutorial.movedRight
                  ? 'border-[#4ade80] bg-[#14532d]/85 text-[#bbf7d0]'
                  : 'border-white/25 bg-[#1a1410] text-[#a8a29e]'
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
          className="tutorial-control-pill border border-[#facc15]/80 bg-[#251b0e] px-2 py-0.5 font-mono-num text-[10px] font-extrabold leading-tight tracking-wide text-[#fef08a] sm:text-[11px]"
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
          className="inline-flex cursor-pointer items-center gap-1 border border-white/30 bg-[#1f1915] px-2 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-[#e7e5e4] transition-colors hover:border-[#facc15] hover:text-[#facc15] sm:text-[11px]"
        >
          <span>Skip</span>
          <FastForward className="h-2.5 w-2.5" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
