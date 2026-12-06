import { ArrowLeft, Monitor, RotateCcw, Smartphone, Tv } from 'lucide-react';
import type { DeviceMode, DeviceModeSource } from '../game/deviceMode';
import { GameLogoBadge } from './GameLogoBadge';

interface DeviceSelectScreenProps {
  currentDevice: DeviceMode | null;
  deviceSource?: DeviceModeSource;
  onSelectDevice: (mode: DeviceMode) => void;
  onResetAutoDetect?: () => void;
  onCancel?: () => void;
}

interface DeviceOption {
  mode: DeviceMode;
  title: string;
  subtitle: string;
  detail: string;
  keyBadge: string;
  Icon: typeof Tv;
}

const DEVICE_OPTIONS: readonly DeviceOption[] = [
  {
    mode: 'tv',
    title: 'TV',
    subtitle: 'Remote Controls',
    detail: 'D-Pad menus, number-key combat & instant TV Guest play.',
    keyBadge: '4/6 MOVE · 5 PUNCH · 0 SUPER',
    Icon: Tv,
  },
  {
    mode: 'pc',
    title: 'PC / Laptop',
    subtitle: 'Keyboard',
    detail: 'WASD / Arrow movement, J/K/I/E/L combat & Account sync.',
    keyBadge: 'WASD · J K I E L',
    Icon: Monitor,
  },
  {
    mode: 'mobile',
    title: 'Mobile',
    subtitle: 'Touch Controls',
    detail: 'Floating left joystick, 5 arcade thumb buttons & quick Guest play.',
    keyBadge: 'TOUCH STICK + 5 BUTTONS',
    Icon: Smartphone,
  },
];

export function DeviceSelectScreen({
  currentDevice,
  deviceSource = 'auto',
  onSelectDevice,
  onResetAutoDetect,
  onCancel,
}: DeviceSelectScreenProps) {
  return (
    <div
      data-testid="device-select-screen"
      className="safe-pad-modal fixed inset-0 z-[65] flex h-[100dvh] w-[100dvw] items-center justify-center overflow-hidden bg-[#0a0807]/90 px-3 backdrop-blur-xs select-none"
    >
      <div className="device-select-shell preloader-fade-in flex max-h-[96dvh] w-full max-w-4xl flex-col border-3 border-[#facc15] bg-[#14100d]/96 text-white shadow-[0_24px_64px_rgba(0,0,0,0.9),8px_8px_0_#dc2626]">
        {/* Arcade Broadcast Header */}
        <div className="device-select-header flex items-center justify-between gap-3 bg-[#dc2626] px-5 py-3">
          <div className="flex items-center gap-3">
            <GameLogoBadge
              testId="device-select-logo"
              shape="rounded"
              variant="corner"
              sizeClass="h-9 w-9 sm:h-11 sm:w-11"
            />
            <div>
              <div className="font-display text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#fef08a]">
                OG SHERU: STREET BRAWL · SWITCH DEVICE
              </div>
              <h1 className="device-select-heading font-display text-2xl font-extrabold uppercase italic leading-none tracking-wider text-white sm:text-3xl">
                Choose Control Mode
              </h1>
            </div>
          </div>

          {onCancel && (
            <button
              type="button"
              data-testid="device-select-back-btn"
              onClick={onCancel}
              className="flex cursor-pointer items-center gap-1.5 border-2 border-white/60 bg-[#0f0a06]/85 px-3 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-white transition-colors hover:border-[#facc15] hover:text-[#facc15] sm:text-sm"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back</span>
            </button>
          )}
        </div>

        {/* 3 Large High-Contrast Device Cards */}
        <div className="device-select-body flex flex-1 flex-col justify-center p-4 sm:p-6">
          <p className="device-select-sub mb-4 text-center text-xs font-semibold text-[#d6d3d1] sm:text-sm">
            Device mode is detected automatically on launch. Override controls manually below or reset to Auto-Detect anytime.
          </p>

          <div className="device-select-grid grid grid-cols-3 gap-3 sm:gap-5">
            {DEVICE_OPTIONS.map((opt) => {
              const isSelected = currentDevice === opt.mode;
              const isDefaultFocus = currentDevice ? isSelected : opt.mode === 'tv';
              const IconComp = opt.Icon;
              return (
                <button
                  key={opt.mode}
                  type="button"
                  data-testid={`device-card-${opt.mode}`}
                  data-tv-autofocus={isDefaultFocus ? 'true' : undefined}
                  aria-pressed={isSelected}
                  onClick={() => onSelectDevice(opt.mode)}
                  className={`tv-focus-card device-select-card group relative flex cursor-pointer flex-col items-center justify-between border-3 p-4 text-center transition-all duration-150 hover:-translate-y-1 sm:p-6 ${
                    isSelected
                      ? 'border-[#facc15] bg-gradient-to-b from-[#2b1e10] to-[#17110c] shadow-[0_0_24px_rgba(250,204,21,0.35),5px_5px_0_#dc2626]'
                      : 'border-white/25 bg-[#1b1511] shadow-[4px_4px_0_#0a0705] hover:border-[#facc15] hover:bg-[#241b13]'
                  }`}
                >
                  {isSelected && (
                    <span className="device-select-current absolute top-2 right-2 bg-[#facc15] px-2 py-0.5 font-display text-[10px] font-extrabold uppercase tracking-wider text-[#120d0a]">
                      {deviceSource === 'auto' ? 'AUTO' : 'ACTIVE'}
                    </span>
                  )}

                  <div className="device-select-icon-wrap mb-3 flex h-14 w-14 items-center justify-center border-2 border-[#facc15]/70 bg-[#110c09] text-[#facc15] transition-colors group-hover:bg-[#facc15] group-hover:text-[#110c09] sm:h-16 sm:w-16">
                    <IconComp className="h-7 w-7 sm:h-9 sm:w-9" aria-hidden="true" />
                  </div>

                  <div className="w-full">
                    <div className="device-select-card-title font-display text-xl font-extrabold uppercase italic leading-tight tracking-wider text-white sm:text-3xl">
                      {opt.title}
                    </div>
                    <div className="device-select-card-sub mt-0.5 font-display text-xs font-extrabold uppercase tracking-[0.16em] text-[#facc15] sm:text-sm">
                      {opt.subtitle}
                    </div>
                    <p className="device-select-card-detail mt-2 text-[11px] leading-snug text-[#d6d3d1] sm:text-xs">
                      {opt.detail}
                    </p>
                  </div>

                  <div className="device-select-keybadge mt-3 w-full border border-white/15 bg-[#0f0b08] px-2 py-1 font-mono-num text-[10px] font-bold tracking-wider text-[#fef08a]">
                    {opt.keyBadge}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="device-select-footer mt-4 flex flex-wrap items-center justify-center gap-3 text-center">
            {onResetAutoDetect && deviceSource === 'manual' && (
              <button
                type="button"
                data-testid="device-reset-auto-btn"
                onClick={onResetAutoDetect}
                className="flex cursor-pointer items-center gap-1.5 border border-[#facc15]/60 bg-[#1f1812] px-3 py-1 font-display text-xs font-extrabold uppercase tracking-wider text-[#fde047] transition-colors hover:bg-[#facc15] hover:text-[#120d0a]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset to Auto-Detect</span>
              </button>
            )}
            <span className="font-mono-num text-[11px] font-semibold tracking-wide text-[#a8a29e]">
              Use Arrow Keys + Enter / OK, Mouse, or Tap to select
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
