import { useState, type CSSProperties } from 'react';
import { ArrowDownRight, ArrowUpRight, Check, Monitor, RotateCcw } from 'lucide-react';
import {
  CHART_SCHEMES, DEFAULT_WORKSPACE_APPEARANCE, WORKSPACE_THEMES, getWorkspacePalette, parseAccent,
  type ChartScheme, type WorkspaceAppearance, type WorkspaceTheme,
} from '../../lib/workspaceAppearance';
import { useUIStore } from '../../stores/uiStore';
import { cn } from '../../lib/cn';
import { Button } from '../ui/Button';

const themeChoices: WorkspaceTheme[] = ['light', 'dark', 'midnight', 'warm', 'system'];
const chartChoices = Object.keys(CHART_SCHEMES) as ChartScheme[];
const accents = [
  { name: 'Emerald', hex: '#047857' },
  { name: 'Blue', hex: '#2563EB' },
  { name: 'Purple', hex: '#7C3AED' },
  { name: 'Amber', hex: '#B45309' },
  { name: 'Teal', hex: '#0F766E' },
];

function WorkspacePreview({ palette }: { palette: ReturnType<typeof getWorkspacePalette> }) {
  const colors = {
    backgroundColor: palette.canvas,
    color: palette.text,
    colorScheme: palette.mode,
  } satisfies CSSProperties;

  return (
    <figure className="overflow-hidden rounded-xl border border-border bg-surface xl:sticky xl:top-0">
      <figcaption className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 text-sm font-semibold text-primary sm:px-5">
        Workspace preview <span className="text-xs font-normal text-secondary">{palette.name}</span>
      </figcaption>
      <div className="p-4 text-sm sm:p-5" style={colors}>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">Session review</span>
          <span className="rounded-md px-2.5 py-1.5 text-xs font-semibold" style={{ backgroundColor: palette.action, color: palette.actionText }}>
            Log trade
          </span>
        </div>
        <div className="rounded-md border p-3" style={{ backgroundColor: palette.surface, borderColor: palette.edge }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium">Nifty 50</span>
            <span className="text-xs" style={{ color: palette.secondary }}>Sample market data</span>
          </div>
          <div className="mt-3 flex h-20 items-end gap-2 overflow-hidden border-b pb-1" aria-hidden="true" style={{ borderColor: palette.edge }}>
            {[32, 43, 34, 51, 45, 57, 51, 61, 54, 64].map((height, index, values) => (
              <div key={index} className="flex-1 rounded-t-sm" style={{
                height,
                backgroundColor: height >= (values[index - 1] ?? 0) ? palette.chart.up : palette.chart.down,
              }} />
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold">
            <span className="inline-flex items-center gap-1" style={{ color: palette.chart.up }}><ArrowUpRight size={14} aria-hidden="true" /> Up</span>
            <span className="inline-flex items-center gap-1" style={{ color: palette.chart.down }}><ArrowDownRight size={14} aria-hidden="true" /> Down</span>
          </div>
        </div>
      </div>
    </figure>
  );
}

export default function AppearanceSettings() {
  const appearance = useUIStore(state => state.appearance);
  const systemDark = useUIStore(state => state.systemDark);
  const saveAppearance = useUIStore(state => state.saveAppearance);
  const [hexInput, setHexInput] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const rawAccent = hexInput ?? appearance.accent ?? '';
  const customAccent = parseAccent(rawAccent);
  const invalid = rawAccent.trim() !== '' && !customAccent;
  const currentPalette = getWorkspacePalette(appearance, systemDark);
  const preview = hexInput !== null && customAccent && customAccent !== appearance.accent
    ? getWorkspacePalette({ ...appearance, accent: customAccent }, systemDark)
    : currentPalette;
  const adjusted = customAccent && customAccent !== preview.accent;

  function apply(changes: Partial<WorkspaceAppearance>, label: string) {
    const saved = saveAppearance({ ...useUIStore.getState().appearance, ...changes });
    if ('accent' in changes) setHexInput(null);
    setStatus(saved ? `${label} saved for this browser` : `${label} applied for this session. Browser storage is unavailable.`);
  }

  return (
    <section aria-labelledby="appearance-title" className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="appearance-title" className="text-xl font-semibold text-primary">Appearance</h2>
          <p className="mt-1 text-sm text-secondary">Choose a theme, accent, or chart palette to switch immediately.</p>
        </div>
        <Button type="button" variant="ghost" onClick={() => apply(DEFAULT_WORKSPACE_APPEARANCE, 'Default appearance')}><RotateCcw size={15} aria-hidden="true" /> Restore default</Button>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(280px,1fr)]">
        <div className="space-y-5 rounded-xl border border-border bg-surface p-4 sm:p-5">
          <fieldset>
            <legend className="mb-3 text-sm font-semibold text-primary">Workspace theme</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {themeChoices.map(theme => {
                const palette = getWorkspacePalette({ ...DEFAULT_WORKSPACE_APPEARANCE, theme }, systemDark);
                const selected = appearance.theme === theme;
                return (
                  <label key={theme} className="relative min-w-0 cursor-pointer">
                    <input type="radio" className="peer sr-only" name="workspace-theme" checked={selected}
                      onChange={() => apply({ theme }, 'Theme')} />
                    <span className={cn(
                      'flex min-h-12 items-center gap-3 rounded-lg border px-3 py-2 text-sm font-medium text-primary hover:bg-surface-1 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent',
                      selected ? 'border-accent bg-surface-1' : 'border-border',
                    )}>
                      {theme === 'system' ? <Monitor size={20} className="shrink-0 text-secondary" aria-hidden="true" /> : (
                        <span aria-hidden="true" className="flex h-6 w-8 shrink-0 items-end justify-end rounded border p-1"
                          style={{ backgroundColor: palette.canvas, borderColor: palette.edge }}>
                          <span className="h-2 w-3 rounded-sm" style={{ backgroundColor: palette.action }} />
                        </span>
                      )}
                      <span className="flex-1">{theme === 'system' ? 'Match system' : palette.name}</span>
                      {selected && <Check size={16} className="shrink-0 text-accent" aria-hidden="true" />}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="space-y-2 border-t border-border pt-4">
            <legend className="sr-only">Accent color</legend>
            <p className="text-sm font-semibold text-primary">Accent color</p>
            <div className="flex flex-wrap items-center gap-2">
              {accents.map(({ name, hex }) => (
                <button key={hex} type="button" aria-label={name} aria-pressed={appearance.accent === hex}
                  className={cn('grid size-11 place-items-center rounded-md border border-border p-1.5 hover:bg-surface-2', appearance.accent === hex && 'border-accent bg-surface-1')}
                  onClick={() => apply({ accent: hex }, 'Accent')}>
                  <span className="grid size-full place-items-center rounded-sm text-white" style={{ backgroundColor: hex }} aria-hidden="true">
                    {appearance.accent === hex && <Check size={14} />}
                  </span>
                </button>
              ))}
              <button type="button" aria-pressed={appearance.accent === null} className="min-h-11 rounded-md px-2 text-xs font-medium text-accent hover:bg-surface-1"
                onClick={() => apply({ accent: null }, 'Preset accent')}>
                Use preset accent
              </button>
            </div>
            <details className="text-sm text-secondary">
              <summary className="w-fit cursor-pointer rounded-md py-2 font-medium">Custom accent</summary>
              <form className="space-y-2" onSubmit={event => {
                event.preventDefault();
                if (customAccent) apply({ accent: customAccent }, 'Custom accent');
              }}>
                <div className="flex flex-wrap items-center gap-2">
                  <input id="appearance-accent" aria-label="Custom hex color" type="text" spellCheck={false} autoComplete="off" maxLength={7}
                    aria-invalid={invalid} aria-describedby="appearance-accent-help" value={rawAccent} placeholder={currentPalette.accent}
                    onChange={event => { setHexInput(event.target.value); setStatus(''); }}
                    className="h-11 w-28 rounded-md border border-border bg-canvas px-2 font-mono text-sm text-primary" />
                  <input type="color" aria-label="Choose accent color" value={customAccent ?? currentPalette.accent}
                    onChange={event => { setHexInput(event.target.value.toUpperCase()); setStatus(''); }}
                    className="h-11 w-12 cursor-pointer rounded-md border border-border bg-surface p-1" />
                  <Button type="submit" variant="secondary" disabled={!customAccent || customAccent === appearance.accent}>Set color</Button>
                </div>
                <p id="appearance-accent-help" className={cn('text-xs', invalid ? 'text-danger' : 'text-secondary')}>
                  {invalid ? 'Enter a hex color like #2563EB.' : adjusted ? `Adjusted to ${preview.accent} for better contrast.` : 'Choose a color or enter a hex code.'}
                </p>
              </form>
            </details>
          </fieldset>

          <fieldset className="border-t border-border pt-4">
            <legend className="sr-only">Market chart colors</legend>
            <p className="text-sm font-semibold text-primary">Market chart colors</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {chartChoices.map(chart => {
                const scheme = CHART_SCHEMES[chart];
                const colors = scheme[currentPalette.mode];
                const selected = appearance.chart === chart;
                return <button key={chart} type="button" aria-pressed={selected} onClick={() => apply({ chart }, 'Chart palette')}
                  className={cn('inline-flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm font-medium hover:bg-surface-2', selected ? 'border-accent bg-surface-1 text-primary' : 'border-border text-secondary')}>
                  <span className="flex gap-0.5" aria-hidden="true">
                    <span className="size-2 rounded-full" style={{ backgroundColor: colors.up }} />
                    <span className="size-2 rounded-full" style={{ backgroundColor: colors.down }} />
                  </span>
                  {scheme.name}
                </button>;
              })}
            </div>
            <p id="appearance-chart-help" className="mt-2 text-xs text-secondary">Colors are listed in up / down order. Ledger and risk colors keep their usual meaning.</p>
          </fieldset>
          <p role="status" className="text-sm text-secondary empty:sr-only">{status}</p>
        </div>

        <WorkspacePreview palette={preview} />
      </div>

    </section>
  );
}
