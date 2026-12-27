import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useGamepadUINavigation } from '../hooks/useGamepadUINavigation';
import { languages, t } from '../i18n';
import { useGameStore } from '../store/gameStore';
import type { GameSettings, Language } from '../types/game';
import { defaultSettings } from '../utils/localStorage';
import { buildResetSettings } from '../utils/settingsReset';
import { soundEngine } from '../utils/soundEngine';

interface SettingsPanelProps {
  settings: GameSettings;
  onUpdateSettings: (newSettings: GameSettings) => void;
  onClose: () => void;
}

type KeysOfType<T> = {
  [K in keyof GameSettings]-?: NonNullable<GameSettings[K]> extends T ? K : never;
}[keyof GameSettings];

interface SliderOption {
  type: 'slider';
  key: KeysOfType<number>;
  labelKey: string;
  min: number;
  max: number;
}
interface SwitchOption {
  type: 'switch';
  key: KeysOfType<boolean>;
  labelKey: string;
}
interface SelectorOption {
  type: 'selector';
  key: 'controlsMode' | 'virtualStickScale' | 'language' | 'contentIntensity';
  labelKey: string;
  /** Valor salvo e chave do texto dele, na ordem do ciclo. */
  choices: readonly { value: string; labelKey: string }[];
}
type Option = SliderOption | SwitchOption | SelectorOption;

const LANGUAGE_LABELS: Record<Language, string> = {
  'pt-BR': 'settings.languagePtBR',
  'en-US': 'settings.languageEnUS',
};

const GROUPS: readonly { labelKey: string; options: readonly Option[] }[] = [
  {
    labelKey: 'settings.audio',
    options: [
      { type: 'slider', key: 'sfxVolume', labelKey: 'settings.sfxVolume', min: 0, max: 1 },
      { type: 'slider', key: 'bgmVolume', labelKey: 'settings.bgmVolume', min: 0, max: 1 },
      { type: 'switch', key: 'tinnitusEnabled', labelKey: 'settings.tinnitus' },
    ],
  },
  {
    labelKey: 'settings.controls',
    options: [
      {
        type: 'selector',
        key: 'controlsMode',
        labelKey: 'settings.controlsMode',
        choices: [
          { value: 'auto', labelKey: 'settings.controlsModeAuto' },
          { value: 'touch', labelKey: 'settings.controlsModeTouch' },
          { value: 'keyboard', labelKey: 'settings.controlsModeKeyboard' },
        ],
      },
      { type: 'slider', key: 'touchSensitivity', labelKey: 'settings.touchSensitivity', min: 0.5, max: 2 },
      { type: 'slider', key: 'virtualControlsOpacity', labelKey: 'settings.virtualControlsOpacity', min: 0.2, max: 1 },
      {
        type: 'selector',
        key: 'virtualStickScale',
        labelKey: 'settings.virtualStickScale',
        choices: [
          { value: 'small', labelKey: 'settings.virtualStickScaleSmall' },
          { value: 'medium', labelKey: 'settings.virtualStickScaleMedium' },
          { value: 'large', labelKey: 'settings.virtualStickScaleLarge' },
        ],
      },
      { type: 'switch', key: 'floatingStick', labelKey: 'settings.floatingStick' },
      { type: 'switch', key: 'leftHandedMode', labelKey: 'settings.leftHandedMode' },
    ],
  },
  {
    labelKey: 'settings.groupImage',
    options: [
      {
        type: 'selector',
        key: 'language',
        labelKey: 'settings.language',
        choices: languages.map((value) => ({ value, labelKey: LANGUAGE_LABELS[value] })),
      },
      {
        type: 'selector',
        key: 'contentIntensity',
        labelKey: 'settings.contentIntensity',
        choices: [
          { value: 'full', labelKey: 'settings.contentIntensityFull' },
          { value: 'reduced', labelKey: 'settings.contentIntensityReduced' },
        ],
      },
      { type: 'switch', key: 'crtFilter', labelKey: 'settings.crtFilter' },
      { type: 'switch', key: 'fearDistortionEnabled', labelKey: 'settings.fearDistortion' },
      { type: 'switch', key: 'postProcessingEnabled', labelKey: 'settings.postProcessing' },
      { type: 'switch', key: 'lowPerformanceParticles', labelKey: 'settings.lowPerformanceParticles' },
      { type: 'switch', key: 'minimapVisible', labelKey: 'settings.minimapVisible' },
    ],
  },
];

const NOTICE_MS = 2_500;

const ROW = 'flex min-h-[48px] items-center gap-3 border-b border-[#2a2229] py-1 last:border-b-0';

const FOCUS_RING = 'outline-2 outline-transparent hover:outline-[#f0d8a8] focus:outline-[#f0d8a8]';
const BUTTON = `min-h-[48px] rounded cursor-pointer touch-manipulation font-cinzel font-bold text-sm leading-tight ${FOCUS_RING}`;

interface ControlProps {
  id: string;
  labelId: string;
}

interface SliderProps extends ControlProps {
  option: SliderOption;
  value: number;
  /** A cada passo do arrasto; não grava. */
  onPreview: (value: number) => void;
  /** Ao soltar (ou desmontar), só se o valor mudou. */
  onCommit: (value: number) => void;
  /** Fim do gesto, gravado ou não: o valor provisório deixa de valer. */
  onPreviewEnd: () => void;
}

const SettingSlider: React.FC<SliderProps> = ({ id, labelId, option, value, onPreview, onCommit, onPreviewEnd }) => {
  const [draft, setDraft] = useState<number | null>(null);
  const draftRef = useRef<number | null>(null);
  const shown = draft ?? value;
  const percent = `${Math.round(((shown - option.min) / (option.max - option.min)) * 100)}%`;

  // `cancelled`: o gesto virou rolagem, então vale o valor anterior a ele.
  const finish = (cancelled: boolean) => {
    const next = draftRef.current;
    if (next === null) return;
    draftRef.current = null;
    setDraft(null);
    if (!cancelled && next !== value) onCommit(next);
    onPreviewEnd();
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  // Ponteiro que começou o gesto neste slider; os outros dedos não o encerram.
  const pointerRef = useRef<number | null>(null);

  // Na window: o ponteiro pode ser solto fora do slider.
  useEffect(() => {
    const release = (e: PointerEvent) => {
      if (e.pointerId !== pointerRef.current) return;
      pointerRef.current = null;
      finishRef.current(e.type === 'pointercancel');
    };
    window.addEventListener('pointerup', release, true);
    window.addEventListener('pointercancel', release, true);
    return () => {
      window.removeEventListener('pointerup', release, true);
      window.removeEventListener('pointercancel', release, true);
      finishRef.current(false);
    };
  }, []);

  return (
    <>
      <input
        id={id}
        type="range"
        min={option.min}
        max={option.max}
        step={0.01}
        value={shown}
        aria-labelledby={labelId}
        aria-valuetext={percent}
        onChange={(e) => {
          const next = Number(e.target.value);
          draftRef.current = next;
          setDraft(next);
          onPreview(next);
        }}
        onPointerDown={(e) => {
          pointerRef.current = e.pointerId;
        }}
        onKeyUp={() => finish(false)}
        className={`h-12 min-w-0 flex-1 cursor-pointer rounded accent-[#C0282D] touch-pan-y ${FOCUS_RING}`}
      />
      <span className="w-12 shrink-0 text-right tabular-nums text-[#E8C25E]">{percent}</span>
    </>
  );
};

export const SettingsPanel: React.FC<SettingsPanelProps> = ({ settings, onUpdateSettings, onClose }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const baseId = useId();
  const [noticeCount, setNoticeCount] = useState(0);

  // Última versão enviada: dois sliders gravados ao desmontar não se sobrescrevem.
  const latestRef = useRef(settings);
  useEffect(() => {
    latestRef.current = settings;
  }, [settings]);

  const save = (next: GameSettings) => {
    latestRef.current = next;
    onUpdateSettings(next);
  };
  const change = (patch: Partial<GameSettings>) => save({ ...latestRef.current, ...patch });

  // Volumes no meio do arrasto: ouvidos na hora, gravados só ao soltar.
  const volumesRef = useRef<Partial<Pick<GameSettings, 'sfxVolume' | 'bgmVolume'>>>({});
  const preview = (key: SliderOption['key'], value: number | null) => {
    if (key !== 'sfxVolume' && key !== 'bgmVolume') return;
    if (value === null) delete volumesRef.current[key];
    else volumesRef.current[key] = value;
    const { sfxVolume, bgmVolume } = { ...latestRef.current, ...volumesRef.current };
    soundEngine.setVolumes(sfxVolume, bgmVolume);
  };

  useEffect(() => {
    if (noticeCount === 0) return;
    const timer = setTimeout(() => setNoticeCount(0), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [noticeCount]);

  // Som e Teste de Áudio não são parte de `GameSettings`: vivem na store.
  const isMuted = useGameStore((s) => s.isMuted);
  const isSoundTestOpen = useGameStore((s) => s.isSoundTestOpen);
  const soundTestRef = useRef<HTMLDivElement>(null);
  const [resumeIndex, setResumeIndex] = useState(0);
  const openSoundTest = (opener: HTMLButtonElement) => {
    const store = useGameStore.getState();
    if (store.isSoundTestOpen) return;
    // O foco do gamepad volta ao botão que abriu, não ao começo do painel.
    const focusable = [...(containerRef.current?.querySelectorAll('button, input') ?? [])];
    setResumeIndex(Math.max(0, focusable.indexOf(opener)));
    soundEngine.playButtonClick();
    store.setSoundTestOpen(true);
  };

  useGamepadUINavigation({ containerRef, onClose, isActive: !isSoundTestOpen, defaultIndex: resumeIndex });
  // O Teste de Áudio não trata gamepad: por cima deste painel, o B dele é daqui
  // (o único botão ao alcance é o que o abriu).
  useGamepadUINavigation({
    containerRef: soundTestRef,
    isActive: isSoundTestOpen,
    onClose: () => useGameStore.getState().setSoundTestOpen(false),
    startClicks: false,
  });

  const language = settings.language ?? defaultSettings.language;
  const tr = (key: string) => t(key, undefined, language);
  const withClick = (action: () => void) => () => {
    soundEngine.playButtonClick();
    action();
  };

  const renderControl = (option: Option, ids: ControlProps) => {
    if (option.type === 'slider') {
      const { key } = option;
      return (
        <SettingSlider
          {...ids}
          option={option}
          value={settings[key] ?? defaultSettings[key] ?? option.min}
          onPreview={(value) => preview(key, value)}
          onCommit={(value) => change({ [key]: value })}
          onPreviewEnd={() => preview(key, null)}
        />
      );
    }

    if (option.type === 'switch') {
      const { key } = option;
      const isOn = settings[key] ?? defaultSettings[key] ?? false;
      return renderSwitch(ids, isOn, () => change({ [key]: !isOn }));
    }

    const { key, choices } = option;
    const current = settings[key] ?? defaultSettings[key];
    const index = choices.findIndex((choice) => choice.value === current);
    const valueId = `${ids.id}-value`;
    return (
      <button
        id={ids.id}
        type="button"
        aria-labelledby={`${ids.labelId} ${valueId}`}
        onClick={withClick(() => change({ [key]: choices[(index + 1) % choices.length].value }))}
        className={`${BUTTON} flex w-full items-center justify-between gap-2 border border-[#6b5a3a] bg-[#17131A] px-3`}
      >
        <span aria-hidden="true" className="text-xl">‹</span>
        <span id={valueId} className="min-w-0 break-words text-center">
          {tr(choices[Math.max(0, index)].labelKey)}
        </span>
        <span aria-hidden="true" className="text-xl">›</span>
      </button>
    );
  };

  const renderRow = (key: string, labelKey: string, control: (ids: ControlProps) => React.ReactNode) => {
    const id = `${baseId}-${key}`;
    const labelId = `${id}-label`;
    return (
      <div key={key} className={ROW}>
        <label id={labelId} htmlFor={id} className="min-w-0 flex-1 text-sm break-words">
          {tr(labelKey)}
        </label>
        <div className="flex w-[48%] shrink-0 items-center gap-2 text-sm">{control({ id, labelId })}</div>
      </div>
    );
  };

  const renderSwitch = (ids: ControlProps, isOn: boolean, toggle: () => void) => (
    <button
      id={ids.id}
      type="button"
      role="switch"
      aria-checked={isOn}
      aria-labelledby={ids.labelId}
      onClick={withClick(toggle)}
      className={`${BUTTON} ml-auto flex items-center justify-end gap-2 px-2`}
    >
      <span>{tr(isOn ? 'common.on' : 'common.off')}</span>
      <span
        aria-hidden="true"
        className={`relative h-6 w-11 shrink-0 rounded-full border ${isOn ? 'border-[#E8C25E] bg-[#8C1F22]' : 'border-[#8f8a76] bg-[#1d1920]'}`}
      >
        <span
          className={`absolute top-[3px] left-[3px] h-4 w-4 rounded-full transition-transform ${isOn ? 'translate-x-5 bg-[#FFF1D6]' : 'bg-[#8f8a76]'}`}
        />
      </span>
    </button>
  );

  return (
    <div
      ref={containerRef}
      // Na partida pausada, o Phaser cancela setas e espaço que chegam à window.
      onKeyDown={(e) => {
        if (e.key === ' ' || e.key.startsWith('Arrow')) e.stopPropagation();
      }}
      className="absolute inset-0 flex flex-col text-[#E8E2D4] [container-type:size]"
    >
      <header className="relative flex h-[22%] shrink-0 flex-col items-center justify-center">
        <button
          type="button"
          onClick={withClick(onClose)}
          className={`${BUTTON} absolute top-2 left-2 flex min-w-[48px] items-center gap-1 border border-[#6b5a3a] bg-[#17131A] pr-3 pl-1`}
        >
          <ChevronLeft aria-hidden="true" className="h-5 w-5 shrink-0" />
          {tr('common.back')}
        </button>
        <h2 className="max-w-[42%] text-center font-cinzel text-[2.6cqw] leading-tight font-bold text-[#E8C25E]">
          {tr('settings.title')}
        </h2>
        <p
          role="status"
          className="pointer-events-none absolute bottom-0 rounded bg-[#0E0B10] px-2 text-xs font-bold text-[#E8C25E] empty:hidden"
        >
          {noticeCount > 0 ? tr('settings.defaultsRestored') : ''}
        </p>
      </header>

      <div
        data-testid="settings-list"
        className="mx-[3%] min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain rounded border border-[#3a2d1d] bg-[#0E0B10] px-3"
      >
        {GROUPS.map((group) => (
          <section key={group.labelKey} aria-labelledby={`${baseId}-${group.labelKey}`} className="py-2">
            <h3
              id={`${baseId}-${group.labelKey}`}
              className="border-b border-[#6b5a3a] py-1 font-cinzel text-base font-bold text-[#E8C25E]"
            >
              {tr(group.labelKey)}
            </h3>
            {group.labelKey === 'settings.audio' &&
              renderRow('sound', 'settings.sound', (ids) =>
                renderSwitch(ids, !isMuted, () => useGameStore.getState().toggleMute()),
              )}
            {group.options.map((option) =>
              renderRow(option.key, option.labelKey, (ids) => renderControl(option, ids)),
            )}
            {group.labelKey === 'settings.audio' && (
              <div ref={soundTestRef} className={ROW}>
                <button
                  type="button"
                  onClick={(e) => openSoundTest(e.currentTarget)}
                  className={`${BUTTON} w-full border border-[#6b5a3a] bg-[#17131A] px-3`}
                >
                  {tr('settings.soundTest')}
                </button>
              </div>
            )}
          </section>
        ))}
      </div>

      <footer className="mx-[3%] mb-[3%] grid shrink-0 grid-cols-3 gap-3 bg-[#0E0B10] pt-2">
        <button
          type="button"
          onClick={withClick(() => {
            save(latestRef.current);
            onClose();
          })}
          className={`${BUTTON} border border-[#D4AF37] bg-[#8C1F22] px-2 text-[#FFF1D6]`}
        >
          {tr('settings.apply')}
        </button>
        <button
          type="button"
          onClick={withClick(() => {
            save(buildResetSettings(latestRef.current));
            setNoticeCount((count) => count + 1);
          })}
          className={`${BUTTON} border border-[#E8C25E] bg-[#0E0B10] px-2`}
        >
          {tr('settings.resetDefaults')}
        </button>
        <button type="button" onClick={withClick(onClose)} className={`${BUTTON} px-2`}>
          {tr('settings.exit')}
        </button>
      </footer>
    </div>
  );
};
