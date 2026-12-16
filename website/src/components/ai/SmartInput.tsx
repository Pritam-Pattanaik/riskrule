import React, { useState, useRef, useEffect } from 'react';
import { Send, StopCircle, Command, Mic, MicOff, AlertCircle } from 'lucide-react';
import { cn } from '../../lib/cn';
import { notify } from '../../lib/notify';
import { useVoiceStore } from '../../stores/voiceStore';
import { VoiceOrb } from './VoiceOrb';

interface SlashCommand {
  command: string;
  label: string;
  description: string;
  message: string;
  aliases?: string[];
  insertDraft?: boolean;
}

const SLASH_COMMANDS: SlashCommand[] = [
  {
    command: '/review-trades',
    label: 'Review my trades',
    description: 'Review performance and rule adherence.',
    message: 'Review my recent closed trades. State the date range and number of trades covered, summarize recorded results and rule adherence, and give me one habit to improve. If there are no closed trades, tell me how to start with the trade journal.',
    aliases: ['/ovralmy trade', '/overallmytrade'],
    insertDraft: true,
  },
  {
    command: '/plan-trade',
    label: 'Plan my next trade',
    description: 'Turn your rules into a pre-trade checklist.',
    message: 'Help me plan my next trade. Build a checklist from my saved rules for setup criteria, invalidation, position sizing and daily risk. Ask what market and setup I am considering if that is missing. Flag missing inputs and keep it educational and independent of any buy or sell recommendation.',
    aliases: ['/plannext trade', '/plannexttrade'],
    insertDraft: true,
  },
  {
    command: '/review-last-trade',
    label: 'Review my last trade',
    description: 'Debrief your latest closed trade.',
    message: 'Debrief my latest closed trade. Identify it by symbol and date, review the recorded execution and rule adherence, and suggest one lesson for next time. Point out any execution details that are missing.',
    insertDraft: true,
  },
  {
    command: '/compare-setups',
    label: 'Compare my setups',
    description: 'Compare recorded strategies by their results.',
    message: 'Compare my recorded trading setups using the strategy results in my recent closed trades. Include sample sizes and net P&L, flag small samples, and suggest what I should track next. If the records lack strategy assignments, explain how tagging trades would help.',
    insertDraft: true,
  },
  { command: '/short',    label: 'Make it shorter',   description: 'Summarize the last response in 2 sentences',      message: 'Give me a 2-sentence summary of your last response.' },
  { command: '/detail',   label: 'Explain more',       description: 'Give a full detailed breakdown',                   message: 'Now give me the full detailed breakdown and analysis.' },
  { command: '/plan',     label: 'Pre-market plan',    description: 'Build my game plan for today',                     message: 'Build my pre-market game plan for today — bias, levels, risk limits, and A+ setups.' },
  { command: '/debrief',  label: 'Post-market debrief',description: 'Score my execution today',                         message: 'Score my execution today — plan adherence, best trade, worst decision, lesson for tomorrow.' },
  { command: '/risk',     label: 'Risk audit',         description: 'Audit my risk management',                         message: 'Run a complete risk audit on my recent trades. Where am I bleeding money?' },
  { command: '/psych',    label: 'Psychology check',   description: 'Diagnose emotional trading patterns',              message: 'Diagnose my psychological trading patterns. What emotional traps am I falling into?' },
  { command: '/perf',     label: 'Performance report', description: 'Full performance statistics',                      message: 'Give me a full performance report — expectancy, profit factor, win rate, and best setups.' },
  { command: '/rules',    label: 'Rules check',        description: 'Which rules am I breaking?',                       message: 'Which of my trading rules have I been breaking most often? Give specific examples.' },
];

const normalizeCommand = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

function commandNames(command: SlashCommand): string[] {
  return [command.command, ...(command.aliases ?? [])].map(normalizeCommand);
}

// Time-aware rotating placeholders
function getSmartPlaceholder(): string {
  const h = new Date().getHours();
  if (h < 9) return 'Type /plan for your pre-market game plan…';
  if (h < 10) return 'Markets opening — ask about setup criteria or watchlist…';
  if (h < 15) return 'Ask about a specific trade, setup, or market condition…';
  if (h < 16) return 'Type /debrief to review today\'s execution…';
  return 'Ask me anything — trading, finance, psychology, or general questions…';
}

interface Props {
  onSubmit: (content: string) => void;
  onStop: () => void;
  isTyping: boolean;
  hasMessages: boolean;
  disabled?: boolean;
  onMicToggle?: () => void;
  isListening?: boolean;
  isQuotaExhausted?: boolean;
}

export default function SmartInput({ onSubmit, onStop, isTyping, hasMessages, disabled, onMicToggle, isListening, isQuotaExhausted }: Props) {
  const [input, setInput] = useState('');
  const [slashOpen, setSlashOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const slashRef = useRef<HTMLDivElement>(null);
  const placeholder = getSmartPlaceholder();
  const { interimTranscript, isProcessing, error: voiceError } = useVoiceStore();

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (el) {
      el.style.height = 'auto';
      el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
    }
  }, [input]);

  const slashFilter = input.startsWith('/') ? normalizeCommand(input) : '';
  const matchingCommands = SLASH_COMMANDS.filter(
    command => commandNames(command).some(name => name.includes(slashFilter)) ||
      normalizeCommand(command.label).includes(slashFilter)
  );
  const exactCommand = matchingCommands.find(command => commandNames(command).includes(slashFilter));
  const filteredCommands = exactCommand
    ? [exactCommand, ...matchingCommands.filter(command => command !== exactCommand)]
    : matchingCommands;
  const showCommands = slashOpen && filteredCommands.length > 0 && !isTyping && !disabled;
  const activeCommand = filteredCommands[selectedIndex];

  useEffect(() => {
    if (showCommands) {
      slashRef.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
    }
  }, [showCommands, selectedIndex]);

  const applySlashCommand = (cmd: SlashCommand) => {
    if (isTyping || disabled) return;
    setSlashOpen(false);
    setInput(cmd.insertDraft ? cmd.message : '');
    textareaRef.current?.focus();
    if (!cmd.insertDraft) onSubmit(cmd.message);
  };

  const handleSubmit = () => {
    const trimmed = input.trim();
    if (!trimmed || isTyping || disabled) return;
    if (trimmed.startsWith('/')) {
      const command = SLASH_COMMANDS.find(item => commandNames(item).includes(normalizeCommand(trimmed)));
      if (command) {
        applySlashCommand(command);
        return;
      }
    }
    onSubmit(trimmed);
    setInput('');
    setSlashOpen(false);
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (showCommands) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setSelectedIndex(i => Math.min(i + 1, filteredCommands.length - 1)); return; }
      if (e.key === 'ArrowUp')   { e.preventDefault(); setSelectedIndex(i => Math.max(i - 1, 0)); return; }
      if ((e.key === 'Tab' || e.key === 'Enter') && !e.shiftKey && activeCommand) {
        e.preventDefault();
        applySlashCommand(activeCommand);
        return;
      }
      if (e.key === 'Escape') { e.preventDefault(); setSlashOpen(false); return; }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
    if (e.key === 'Escape' && isTyping) {
      e.preventDefault();
      onStop();
    }
  };

  return (
    <div className="relative w-full">
      {/* Slash command popover */}
      {showCommands && (
        <div
          ref={slashRef}
          className="absolute bottom-full left-0 right-0 mb-2 bg-surface-0 border border-border rounded-xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-150 z-50"
        >
          <div className="px-3 py-2 border-b border-border/50">
            <span className="text-xs font-medium text-secondary">Commands</span>
          </div>
          <div className="max-h-52 overflow-y-auto p-1">
            {filteredCommands.map((cmd, i) => (
              <button
                key={cmd.command}
                type="button"
                aria-current={i === selectedIndex ? 'true' : undefined}
                onFocus={() => setSelectedIndex(i)}
                onClick={() => applySlashCommand(cmd)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors",
                  i === selectedIndex ? "bg-accent/10 text-primary" : "hover:bg-surface-1 text-secondary"
                )}
              >
                <code className={cn("text-[11px] font-mono font-bold shrink-0", i === selectedIndex ? "text-accent" : "text-tertiary")}>
                  {cmd.command}
                </code>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-primary">{cmd.label}</div>
                  <div className="text-xs text-secondary">{cmd.description}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Main input container */}
      <div className={cn(
        "relative rounded-2xl border bg-surface-0 transition-all duration-200 overflow-hidden",

        input.length > 0 || isTyping
          ? "border-accent"
          : "border-border/60 hover:border-border"
      )}>
        <textarea
          ref={textareaRef}
          value={input}
          onChange={e => {
            const value = e.target.value;
            setInput(value);
            setSlashOpen(value.startsWith('/'));
            setSelectedIndex(0);
          }}
          onKeyDown={handleKeyDown}
          aria-label="Message Lunar AI" placeholder={placeholder}
          disabled={disabled}
          className="w-full bg-transparent px-4 pt-3.5 pb-3 pr-14 text-sm text-primary placeholder:text-tertiary/60 focus:outline-none resize-none min-h-[50px] max-h-[200px] leading-relaxed disabled:opacity-50"
          rows={1}
        />

        {/* Voice status bar */}
        {(isListening || isProcessing || interimTranscript || voiceError) && (
          <div className="flex items-center gap-2 px-4 pb-1.5">
            {isListening && (
              <div className="flex items-center gap-2 text-red-400">
                <VoiceOrb />
                <span className="text-[11px] font-semibold animate-pulse">Listening…</span>
              </div>
            )}
            {isProcessing && !isListening && (
              <div className="flex items-center gap-2 text-amber-400">
                <VoiceOrb />
                <span className="text-[11px] font-semibold">Transcribing…</span>
              </div>
            )}
            {interimTranscript && !isListening && !isProcessing && (
              <span className="text-[11px] text-secondary italic truncate">{interimTranscript}</span>
            )}
            {voiceError && (
              <span className="text-[11px] text-loss">{voiceError}</span>
            )}
          </div>
        )}

        {/* Hint row */}
        <div className="flex items-center justify-between px-4 pb-2.5">
          <div className="flex items-center gap-3 text-[10px] text-tertiary/50">
            <span className="hidden sm:flex items-center gap-1">
              <kbd className="px-1 py-0.5 bg-surface-1 border border-border rounded text-[9px] font-mono">Enter</kbd>
              <span>send</span>
            </span>
            <span className="hidden sm:flex items-center gap-1">
              <kbd className="px-1 py-0.5 bg-surface-1 border border-border rounded text-[9px] font-mono">Shift+Enter</kbd>
              <span>newline</span>
            </span>
            <button
              type="button"
              aria-expanded={showCommands}
              aria-label="Lunar commands"
              disabled={isTyping || disabled}
              onClick={() => {
                setSelectedIndex(0);
                setSlashOpen(!showCommands);
                if (!showCommands) {
                  if (!input.trim()) setInput('/');
                  textareaRef.current?.focus();
                }
              }}
              className="flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-secondary hover:bg-surface-1 focus-visible:outline-accent disabled:opacity-50"
            >
              <kbd className="px-1 py-0.5 bg-surface-1 border border-border rounded text-[9px] font-mono">/</kbd>
              <span>Commands</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {isQuotaExhausted && (
              <button
                onClick={() => notify.error("Please upgrade to use AI efficiently.")}
                className="flex items-center justify-center w-7 h-7 rounded-full bg-loss text-white shadow-lg shadow-loss/20 hover:scale-105 transition-transform"
                title="Quota Exhausted"
              >
                <AlertCircle className="w-4 h-4" />
              </button>
            )}

            {/* Microphone button */}
            {onMicToggle && (
              <button
                onClick={onMicToggle}
                disabled={isTyping || disabled}
                className={cn(
                  "flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all",
                  isListening
                    ? "bg-red-500/10 border border-red-500/30 text-red-400 hover:bg-red-500/20 shadow-[0_0_12px_rgba(239,68,68,0.15)]"
                    : "bg-surface-2 border border-border text-tertiary hover:text-primary hover:bg-surface-1"
                )}
                title={isListening ? "Stop recording" : "Voice input"}
              >
                {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{isListening ? 'Stop' : 'Mic'}</span>
              </button>
            )}

            {isTyping ? (
              <button
                onClick={onStop}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-surface-2 border border-border text-xs font-semibold text-tertiary hover:text-loss hover:bg-loss/5 hover:border-loss/30 transition-all"
                title="Stop generating (Esc)"
              >
                <StopCircle className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Stop</span>
              </button>
            ) : (
              <button
                onClick={handleSubmit}
                disabled={!input.trim() || disabled}
                className={cn(
                  "flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all",
                  input.trim() && !disabled
                    ? "bg-accent text-white shadow-sm shadow-accent/20 hover:bg-accent/90"
                    : "bg-surface-2 text-tertiary cursor-not-allowed opacity-40"
                )}
                title="Send message (Enter)"
              >
                <Send className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Send</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Disclaimer */}
      <p className="text-center text-[10px] text-tertiary/40 mt-2">
        Educational mentorship only · Not SEBI registered investment advice
      </p>
    </div>
  );
}
