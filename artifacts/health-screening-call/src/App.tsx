import { type ReactNode, useEffect, useRef, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  ArrowRight,
  Check,
  CircleHelp,
  Clock3,
  FileText,
  HeartPulse,
  Languages,
  LockKeyhole,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import {
  getHealthCheckQueryKey,
  useHealthCheck,
  useScreeningReport,
  useScreeningTurn,
  type HealthReport,
  type ScreeningMessage,
  type ScreeningTurnInputLanguage,
} from '@workspace/api-client-react';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, Router as WouterRouter, useLocation } from 'wouter';

const queryClient = new QueryClient();
type Language = ScreeningTurnInputLanguage;

interface SpeechRecognitionEventLike extends Event {
  results: { length: number; [key: number]: { [key: number]: { transcript: string } } };
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

const copy = {
  'en-IN': {
    greeting:
      'Hello, I’m Aro. Take a breath — this is a private, unhurried space to share what’s going on. Before we begin, what should I call you?',
    prompt: 'What would you like help with today?',
    placeholder: 'Speak or type what you are noticing…',
    start: 'Begin a private call',
    intro: 'A short, calm intake before you speak with a clinician.',
    language: 'Conversation language',
    listening: 'Listening now',
    ready: 'Ready when you are',
    sending: 'Aro is gathering your thoughts',
    end: 'End and make my report',
    reportTitle: 'Your screening snapshot',
    reportSub: 'Aro has gathered the details you shared into a simple handoff.',
    restart: 'Start a new screening',
    private: 'Private by design',
  },
  'hi-IN': {
    greeting:
      'नमस्ते, मैं आरो हूँ। एक गहरी सांस लें — यह अपनी बात साझा करने के लिए एक शांत और निजी जगह है। शुरू करने से पहले, मैं आपको किस नाम से बुलाऊँ?',
    prompt: 'आज आप किस बारे में मदद चाहते हैं?',
    placeholder: 'बोलें या लिखें कि आप क्या महसूस कर रहे हैं…',
    start: 'निजी कॉल शुरू करें',
    intro: 'क्लिनिशियन से बात करने से पहले एक शांत, छोटा इनटेक।',
    language: 'बातचीत की भाषा',
    listening: 'सुन रहा है',
    ready: 'जब आप तैयार हों',
    sending: 'आरो आपकी बात समझ रहा है',
    end: 'समाप्त करें और रिपोर्ट बनाएं',
    reportTitle: 'आपकी स्क्रीनिंग झलक',
    reportSub: 'आरो ने आपके साझा किए विवरण को एक आसान हैंडऑफ में तैयार किया है।',
    restart: 'नई स्क्रीनिंग शुरू करें',
    private: 'निजता को ध्यान में रखकर',
  },
} as const;

const fallbackReport: HealthReport = {
  patientName: 'Your screening',
  mainConcern: 'A concern shared during the screening',
  symptoms: ['Details captured in the conversation'],
  duration: 'Not specified',
  severity: 'Not specified',
  followUp: 'Please review this summary with a qualified clinician.',
  disclaimer:
    'This is a screening summary, not a diagnosis. If you feel seriously unwell or unsafe, seek urgent medical help.',
};

function Logo() {
  return (
    <div className="flex items-center gap-3" data-testid="brand-aro">
      <div className="relative grid size-10 place-items-center rounded-[14px] bg-primary text-primary-foreground shadow-[0_8px_20px_hsl(var(--primary)/.18)]">
        <Waves size={21} strokeWidth={2.5} />
        <span className="absolute -right-1 -top-1 size-2.5 rounded-full bg-accent" />
      </div>
      <div>
        <p className="font-display text-[1.4rem] leading-none tracking-[-.03em]">aro</p>
        <p className="mt-1 font-mono-custom text-[9px] uppercase tracking-[.22em] text-muted-foreground">health screen</p>
      </div>
    </div>
  );
}

function LanguagePicker({
  language,
  onChange,
  compact = false,
}: {
  language: Language;
  onChange: (language: Language) => void;
  compact?: boolean;
}) {
  return (
    <div className={compact ? 'flex items-center gap-2' : 'space-y-2'} data-testid="language-picker">
      {!compact && <p className="text-xs font-semibold uppercase tracking-[.15em] text-muted-foreground">{copy[language].language}</p>}
      <div className="inline-flex rounded-full border border-border bg-card p-1 shadow-sm">
        <button
          type="button"
          onClick={() => onChange('en-IN')}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${language === 'en-IN' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}
          data-testid="button-language-english"
        >
          English
        </button>
        <button
          type="button"
          onClick={() => onChange('hi-IN')}
          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${language === 'hi-IN' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted'}`}
          data-testid="button-language-hindi"
        >
          हिन्दी
        </button>
      </div>
    </div>
  );
}

function TrustNote() {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-primary/15 bg-primary/[.055] px-4 py-3 text-left" data-testid="note-privacy">
      <LockKeyhole className="mt-0.5 shrink-0 text-primary" size={16} />
      <p className="text-xs leading-5 text-muted-foreground">
        Your words stay in this screening session and are prepared only for your clinician handoff.
      </p>
    </div>
  );
}

function WaveMark({ active }: { active: boolean }) {
  return (
    <div className="relative grid size-[164px] place-items-center" aria-label={active ? 'Call is active' : 'Aro is ready'}>
      <div className={`absolute size-[164px] rounded-full border border-primary/20 ${active ? 'call-ring' : ''}`} />
      <div className={`absolute size-[125px] rounded-full border border-primary/20 ${active ? 'call-ring [animation-delay:.55s]' : ''}`} />
      <div className={`absolute size-[88px] rounded-full ${active ? 'animate-breathe bg-primary/10' : 'bg-secondary'}`} />
      <div className="relative grid size-[58px] place-items-center rounded-full bg-primary text-primary-foreground shadow-[0_10px_30px_hsl(var(--primary)/.25)]">
        {active ? <Waves size={27} /> : <HeartPulse size={26} />}
      </div>
    </div>
  );
}

function WelcomePanel({
  language,
  onChangeLanguage,
  onStart,
  healthIsOnline,
}: {
  language: Language;
  onChangeLanguage: (language: Language) => void;
  onStart: () => void;
  healthIsOnline: boolean;
}) {
  const t = copy[language];
  return (
    <main className="app-noise min-h-[100dvh] bg-background">
      <header className="mx-auto flex w-full max-w-[1240px] items-center justify-between px-5 py-6 sm:px-8 lg:px-12">
        <Logo />
        <div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex" data-testid="status-session-private">
          <ShieldCheck size={15} className="text-primary" />
          <span>Nothing to install · no account needed</span>
        </div>
      </header>
      <div className="mx-auto grid min-h-[calc(100dvh-92px)] w-full max-w-[1240px] items-center gap-10 px-5 pb-12 pt-6 sm:px-8 lg:grid-cols-[.86fr_1.14fr] lg:gap-20 lg:px-12 lg:pb-20 lg:pt-10">
        <section className="order-2 lg:order-1">
          <div className="mb-8 flex items-center gap-4 lg:mb-12">
            <WaveMark active={false} />
            <div className="hidden h-px w-24 bg-border lg:block" />
            <p className="max-w-[180px] text-xs leading-5 text-muted-foreground">A softer first step when something in your body feels different.</p>
          </div>
          <p className="mb-4 font-mono-custom text-[10px] font-bold uppercase tracking-[.28em] text-primary">01 / before the clinic</p>
          <h1 className="max-w-[620px] font-display text-[clamp(3rem,7vw,6.3rem)] leading-[.93] tracking-[-.055em] text-foreground">
            Start with<br /><span className="text-primary">what you feel.</span>
          </h1>
          <p className="mt-7 max-w-[470px] text-base leading-7 text-muted-foreground sm:text-lg">
            {t.intro} No forms to fill out, no pressure to have the right words.
          </p>
          <div className="mt-9 flex flex-wrap items-end justify-between gap-6 sm:mt-12">
            <LanguagePicker language={language} onChange={onChangeLanguage} />
            <button
              type="button"
              onClick={onStart}
              className="group inline-flex items-center gap-3 rounded-full bg-primary px-6 py-3.5 text-sm font-semibold text-primary-foreground shadow-[0_12px_26px_hsl(var(--primary)/.2)] transition-transform hover:-translate-y-0.5 active:translate-y-0"
              data-testid="button-start-call"
            >
              {t.start}
              <ArrowRight size={17} className="transition-transform group-hover:translate-x-1" />
            </button>
          </div>
          <div className="mt-8 max-w-[470px]"><TrustNote /></div>
          <div className="mt-8 flex items-center gap-2 font-mono-custom text-[10px] uppercase tracking-[.15em] text-muted-foreground" data-testid="status-api">
            <span className={`size-1.5 rounded-full ${healthIsOnline ? 'bg-primary' : 'bg-accent'}`} />
            {healthIsOnline ? 'Aro is ready' : 'Aro is warming up'}
          </div>
        </section>
        <section className="order-1 relative min-h-[260px] overflow-hidden rounded-[2rem] border border-border bg-[#e6f0eb] p-6 sm:min-h-[360px] sm:p-10 lg:order-2 lg:min-h-[580px]" data-testid="panel-welcome-art">
          <div className="absolute -right-24 -top-32 size-[430px] rounded-full border-[34px] border-[#c6e0d7] opacity-80" />
          <div className="absolute -bottom-28 -left-16 size-[350px] rounded-full border-[24px] border-[#f4c6a9] opacity-80" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_60%_35%,rgba(255,253,247,.8),transparent_36%)]" />
          <div className="relative flex h-full min-h-[220px] flex-col justify-between sm:min-h-[280px] lg:min-h-[500px]">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-[#fffdf7]/70 px-3 py-1.5 font-mono-custom text-[9px] uppercase tracking-[.2em] text-primary">A quiet room</span>
              <Sparkles size={19} className="text-primary/60" />
            </div>
            <div className="mx-auto max-w-[340px] text-center">
              <div className="animate-drift mb-6 flex items-end justify-center gap-2" aria-hidden="true">
                {[30, 48, 72, 42, 58, 35, 64, 44].map((height, index) => (
                  <span key={height + index} className="w-1.5 rounded-full bg-primary/45" style={{ height }} />
                ))}
              </div>
              <p className="font-display text-3xl leading-tight tracking-[-.03em] text-primary sm:text-4xl">A conversation that begins by listening.</p>
              <p className="mt-4 text-sm leading-6 text-primary/70">Take your time. Aro will keep the thread.</p>
            </div>
            <div className="flex items-center justify-between text-xs text-primary/65">
              <span className="flex items-center gap-2"><Clock3 size={14} /> Usually 4–6 minutes</span>
              <span className="flex items-center gap-2"><LockKeyhole size={14} /> Private session</span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function MessageBubble({ message, index }: { message: ScreeningMessage; index: number }) {
  const isAssistant = message.role === 'assistant';
  return (
    <div className={`animate-rise flex gap-3 ${isAssistant ? 'justify-start' : 'justify-end'}`} style={{ animationDelay: `${Math.min(index * 70, 350)}ms` }} data-testid={`message-${message.role}-${index}`}>
      {isAssistant && (
        <div className="mt-1 grid size-7 shrink-0 place-items-center rounded-[10px] bg-primary/10 text-primary">
          <Waves size={15} />
        </div>
      )}
      <div className={`max-w-[min(82%,540px)] rounded-[1.25rem] px-4 py-3.5 text-[15px] leading-6 ${isAssistant ? 'rounded-tl-sm bg-card text-foreground shadow-[0_5px_18px_rgba(56,73,63,.05)]' : 'rounded-tr-sm bg-primary text-primary-foreground'}`}>
        {message.content}
      </div>
    </div>
  );
}

function CallView({
  language,
  messages,
  listening,
  interimText,
  speaking,
  isSending,
  input,
  onInput,
  onSend,
  onToggleListening,
  onToggleSpeaking,
  onEnd,
}: {
  language: Language;
  messages: ScreeningMessage[];
  listening: boolean;
  interimText: string;
  speaking: boolean;
  isSending: boolean;
  input: string;
  onInput: (value: string) => void;
  onSend: () => void;
  onToggleListening: () => void;
  onToggleSpeaking: () => void;
  onEnd: () => void;
}) {
  const t = copy[language];
  return (
    <main className="app-noise min-h-[100dvh] bg-background">
      <header className="mx-auto flex w-full max-w-[1400px] items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
        <Logo />
        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-xs text-muted-foreground sm:flex" data-testid="status-call-duration">
            <span className={`size-1.5 rounded-full ${listening ? 'animate-pulse bg-accent' : 'bg-primary'}`} />
            {listening ? t.listening : t.ready}
          </div>
          <button type="button" onClick={onEnd} className="inline-flex items-center gap-2 rounded-full border border-destructive/25 px-3.5 py-2 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/5" data-testid="button-end-call-top">
            <Square size={12} fill="currentColor" /> End call
          </button>
        </div>
      </header>
      <div className="mx-auto grid w-full max-w-[1400px] gap-7 px-5 pb-8 sm:px-8 lg:grid-cols-[280px_1fr] lg:gap-12 lg:px-12 lg:pb-12">
        <aside className="hidden flex-col justify-between rounded-[1.75rem] border border-border bg-[#e6f0eb] p-6 lg:flex lg:min-h-[calc(100dvh-130px)]" data-testid="panel-call-guide">
          <div>
            <div className="mb-10 flex justify-center"><WaveMark active /></div>
            <p className="font-mono-custom text-[9px] uppercase tracking-[.25em] text-primary">The intake room</p>
            <h2 className="mt-3 font-display text-3xl leading-tight tracking-[-.04em] text-primary">You bring the story.<br />Aro keeps the shape.</h2>
            <p className="mt-5 text-sm leading-6 text-primary/70">There is no perfect way to explain a symptom. Start wherever feels natural.</p>
          </div>
          <div className="space-y-3">
            <div className="flex items-center gap-2 border-t border-primary/15 pt-4 text-xs text-primary/70"><LockKeyhole size={14} /> Session-level privacy</div>
            <div className="flex items-center gap-2 text-xs text-primary/70"><Languages size={14} /> {language === 'en-IN' ? 'English conversation' : 'हिन्दी बातचीत'}</div>
          </div>
        </aside>
        <section className="flex min-h-[calc(100dvh-120px)] min-w-0 flex-col rounded-[1.75rem] border border-border bg-[#f8f6ef] px-4 py-5 sm:px-7 lg:px-10 lg:py-8" data-testid="panel-active-call">
          <div className="mb-5 flex items-center justify-between border-b border-border pb-5">
            <div>
              <p className="font-mono-custom text-[9px] uppercase tracking-[.22em] text-primary">Screening · in progress</p>
              <h1 className="mt-1 font-display text-2xl tracking-[-.03em]">Tell me what’s happening.</h1>
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={onToggleSpeaking} className="grid size-9 place-items-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:text-primary" aria-label={speaking ? 'Mute Aro voice' : 'Enable Aro voice'} data-testid="button-toggle-voice">
                {speaking ? <Volume2 size={16} /> : <VolumeX size={16} />}
              </button>
              <div className="relative grid size-9 place-items-center rounded-full bg-primary/10 text-primary">
                <Mic size={16} />
                {listening && <span className="call-ring absolute inset-0 rounded-full border border-primary" />}
              </div>
            </div>
          </div>
          <div className="scrollbar-thin flex-1 space-y-4 overflow-y-auto py-2 pr-1 sm:space-y-5" data-testid="transcript-list">
            {messages.map((message, index) => <MessageBubble key={`${message.role}-${index}`} message={message} index={index} />)}
            {isSending && (
              <div className="flex items-center gap-3 text-sm text-muted-foreground animate-rise" data-testid="status-ai-thinking">
                <div className="grid size-7 place-items-center rounded-[10px] bg-primary/10 text-primary"><Waves size={15} /></div>
                <span>{t.sending}</span>
                <span className="flex gap-1"><i className="size-1 rounded-full bg-primary/50 animate-pulse" /><i className="size-1 rounded-full bg-primary/50 animate-pulse [animation-delay:.2s]" /><i className="size-1 rounded-full bg-primary/50 animate-pulse [animation-delay:.4s]" /></span>
              </div>
            )}
            {!isSending && messages.length < 2 && (
              <p className="ml-10 text-sm text-muted-foreground" data-testid="text-call-prompt">{t.prompt}</p>
            )}
          </div>
          <div className="mt-5 border-t border-border pt-5">
            {interimText && <p className="mb-2 px-3 text-xs italic text-primary/65" data-testid="text-interim-transcript">{interimText}</p>}
            <div className={`flex items-end gap-2 rounded-[1.2rem] border bg-card p-2 transition-colors ${listening ? 'border-primary/45 ring-2 ring-primary/10' : 'border-border'}`}>
              <textarea
                value={input}
                onChange={(event) => onInput(event.target.value)}
                onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); onSend(); } }}
                placeholder={t.placeholder}
                rows={2}
                className="min-h-[52px] flex-1 resize-none bg-transparent px-3 py-2 text-sm leading-6 outline-none placeholder:text-muted-foreground/70"
                data-testid="input-message"
              />
              <button type="button" onClick={onToggleListening} className={`mb-0.5 grid size-10 shrink-0 place-items-center rounded-full transition-colors ${listening ? 'bg-accent text-accent-foreground' : 'bg-secondary text-secondary-foreground hover:bg-secondary/70'}`} aria-label={listening ? 'Stop listening' : 'Start listening'} data-testid="button-toggle-listening">
                {listening ? <MicOff size={17} /> : <Mic size={17} />}
              </button>
              <button type="button" onClick={onSend} disabled={!input.trim() || isSending} className="mb-0.5 grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-opacity disabled:cursor-not-allowed disabled:opacity-35" aria-label="Send message" data-testid="button-send-message">
                <Send size={16} />
              </button>
            </div>
            <div className="mt-3 flex items-center justify-between px-1">
              <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><CircleHelp size={13} /> You can type instead of speaking</p>
              <p className="font-mono-custom text-[9px] uppercase tracking-[.14em] text-muted-foreground">{language === 'en-IN' ? 'English' : 'हिन्दी'}</p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function ReportView({ report, messages, language, onRestart }: { report: HealthReport; messages: ScreeningMessage[]; language: Language; onRestart: () => void }) {
  const t = copy[language];
  return (
    <main className="app-noise min-h-[100dvh] bg-background">
      <header className="mx-auto flex w-full max-w-[1140px] items-center justify-between px-5 py-6 sm:px-8 lg:px-0">
        <Logo />
        <div className="flex items-center gap-2 rounded-full bg-primary/10 px-3 py-2 text-xs font-semibold text-primary" data-testid="status-report-ready"><Check size={14} /> Report ready</div>
      </header>
      <div className="mx-auto grid w-full max-w-[1140px] gap-7 px-5 pb-16 sm:px-8 lg:grid-cols-[.78fr_1.22fr] lg:gap-14 lg:px-0">
        <section className="pt-5 lg:pt-16">
          <p className="font-mono-custom text-[10px] font-bold uppercase tracking-[.25em] text-primary">02 / your handoff</p>
          <h1 className="mt-5 max-w-[470px] font-display text-[clamp(3rem,6vw,5.6rem)] leading-[.94] tracking-[-.055em]">{t.reportTitle}</h1>
          <p className="mt-6 max-w-[390px] text-base leading-7 text-muted-foreground">{t.reportSub}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <button type="button" onClick={onRestart} className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-[0_10px_24px_hsl(var(--primary)/.18)] transition-transform hover:-translate-y-0.5" data-testid="button-new-screening"><RotateCcw size={16} /> {t.restart}</button>
            <div className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-3 text-xs text-muted-foreground" data-testid="text-transcript-count"><FileText size={15} /> {messages.length} moments captured</div>
          </div>
          <div className="mt-9 max-w-[410px]"><TrustNote /></div>
        </section>
        <section className="rounded-[1.75rem] border border-border bg-[#f8f6ef] p-5 sm:p-8 lg:mt-5 lg:p-10" data-testid="panel-health-report">
          <div className="flex items-start justify-between border-b border-border pb-6">
            <div>
              <p className="font-mono-custom text-[9px] uppercase tracking-[.2em] text-primary">Prepared for your care team</p>
              <h2 className="mt-2 font-display text-3xl tracking-[-.035em]">{report.patientName || 'Your screening'}</h2>
            </div>
            <div className="grid size-11 place-items-center rounded-2xl bg-secondary text-primary"><FileText size={20} /></div>
          </div>
          <div className="space-y-6 pt-7">
            <div data-testid="report-main-concern"><p className="mb-2 text-[10px] font-bold uppercase tracking-[.16em] text-muted-foreground">Main concern</p><p className="text-xl leading-8 text-foreground">{report.mainConcern || 'Not specified'}</p></div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div data-testid="report-duration"><p className="mb-2 text-[10px] font-bold uppercase tracking-[.16em] text-muted-foreground">Duration</p><p className="text-sm leading-6">{report.duration || 'Not specified'}</p></div>
              <div data-testid="report-severity"><p className="mb-2 text-[10px] font-bold uppercase tracking-[.16em] text-muted-foreground">How it feels</p><p className="text-sm leading-6">{report.severity || 'Not specified'}</p></div>
            </div>
            <div data-testid="report-symptoms"><p className="mb-3 text-[10px] font-bold uppercase tracking-[.16em] text-muted-foreground">Symptoms mentioned</p><div className="flex flex-wrap gap-2">{(report.symptoms?.length ? report.symptoms : ['No specific symptoms listed']).map((symptom, index) => <span key={`${symptom}-${index}`} className="rounded-full bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary">{symptom}</span>)}</div></div>
            <div className="rounded-2xl bg-secondary/55 p-4" data-testid="report-follow-up"><p className="mb-2 text-[10px] font-bold uppercase tracking-[.16em] text-secondary-foreground/65">Suggested next step</p><p className="text-sm leading-6 text-secondary-foreground">{report.followUp || 'Please discuss this summary with a clinician.'}</p></div>
          </div>
          <div className="mt-8 border-t border-border pt-5" data-testid="report-disclaimer"><p className="text-[11px] leading-5 text-muted-foreground">{report.disclaimer || fallbackReport.disclaimer}</p></div>
        </section>
      </div>
    </main>
  );
}

function Home() {
  const health = useHealthCheck({ query: { queryKey: getHealthCheckQueryKey(), retry: false, staleTime: 30000 } });
  const turn = useScreeningTurn();
  const reportMutation = useScreeningReport();
  const [language, setLanguage] = useState<Language>('en-IN');
  const [messages, setMessages] = useState<ScreeningMessage[]>([]);
  const [input, setInput] = useState('');
  const [interimText, setInterimText] = useState('');
  const [isCallActive, setIsCallActive] = useState(false);
  const [report, setReport] = useState<HealthReport | null>(null);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(true);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const languageRef = useRef(language);
  const messagesRef = useRef(messages);
  languageRef.current = language;
  messagesRef.current = messages;

  const say = (text: string, selectedLanguage: Language) => {
    if (!speaking || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = selectedLanguage;
    utterance.rate = .94;
    window.speechSynthesis.speak(utterance);
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setListening(false);
  };

  const startListening = () => {
    const browserWindow = window as unknown as { SpeechRecognition?: SpeechRecognitionConstructor; webkitSpeechRecognition?: SpeechRecognitionConstructor };
    const Recognition = browserWindow.SpeechRecognition ?? browserWindow.webkitSpeechRecognition;
    if (!Recognition) {
      setInput((current) => current || '');
      return;
    }
    stopListening();
    const recognition = new Recognition();
    recognition.lang = languageRef.current;
    recognition.interimResults = true;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      let transcript = '';
      for (let index = 0; index < event.results.length; index += 1) transcript += event.results[index][0].transcript;
      setInterimText(transcript);
      setInput(transcript);
    };
    recognition.onend = () => { setListening(false); setInterimText(''); };
    recognition.onerror = () => { setListening(false); setInterimText(''); };
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const toggleListening = () => {
    if (listening) stopListening();
    else startListening();
  };

  const sendMessage = () => {
    const userMessage = input.trim();
    if (!userMessage || turn.isPending || !isCallActive) return;
    stopListening();
    setInput('');
    setInterimText('');
    const nextMessages: ScreeningMessage[] = [...messagesRef.current, { role: 'user', content: userMessage }];
    setMessages(nextMessages);
    turn.mutate({ data: { language: languageRef.current, messages: messagesRef.current, userMessage } }, {
      onSuccess: (result) => {
        const assistantMessage: ScreeningMessage = { role: 'assistant', content: result.reply };
        setMessages((current) => [...current, assistantMessage]);
        say(result.reply, languageRef.current);
        if (result.complete) {
          setTimeout(() => endCall(), 450);
        }
      },
      onError: () => {
        setMessages((current) => [...current, { role: 'assistant', content: languageRef.current === 'hi-IN' ? 'मैं आपकी बात समझ रहा हूँ। कृपया थोड़ा और बताएं, या जब चाहें कॉल समाप्त कर सकते हैं।' : 'I’m still with you. Could you tell me a little more, or end the call whenever you feel ready?' }]);
      },
    });
  };

  const localReport = (): HealthReport => {
    const userText = messagesRef.current.filter((message) => message.role === 'user').map((message) => message.content).join(' ');
    return {
      ...fallbackReport,
      mainConcern: userText.slice(0, 140) || fallbackReport.mainConcern,
      symptoms: userText ? ['Shared in conversation'] : fallbackReport.symptoms,
    };
  };

  function endCall() {
    if (!isCallActive) return;
    stopListening();
    window.speechSynthesis?.cancel();
    setIsCallActive(false);
    reportMutation.mutate({ data: { language: languageRef.current, messages: messagesRef.current } }, {
      onSuccess: (result) => setReport(result),
      onError: () => setReport(localReport()),
    });
  }

  const startCall = () => {
    setReport(null);
    setMessages([{ role: 'assistant', content: copy[language].greeting }]);
    setIsCallActive(true);
    say(copy[language].greeting, language);
  };

  const restart = () => {
    window.speechSynthesis?.cancel();
    setReport(null);
    setMessages([]);
    setInput('');
    setIsCallActive(false);
  };

  useEffect(() => () => {
    recognitionRef.current?.stop();
    window.speechSynthesis?.cancel();
  }, []);

  if (reportMutation.isPending) {
    return (
      <main className="app-noise min-h-[100dvh] bg-background">
        <header className="mx-auto flex w-full max-w-[1140px] items-center justify-between px-5 py-6 sm:px-8 lg:px-0"><Logo /><span className="font-mono-custom text-[9px] uppercase tracking-[.2em] text-primary">Finishing gently</span></header>
        <div className="mx-auto flex min-h-[70dvh] max-w-[600px] flex-col items-center justify-center px-5 text-center">
          <WaveMark active />
          <h1 className="mt-8 font-display text-4xl tracking-[-.04em]" data-testid="status-report-generating">Making sense of your conversation.</h1>
          <p className="mt-4 max-w-[390px] text-sm leading-6 text-muted-foreground">Aro is arranging the details into a clear note for your clinician.</p>
        </div>
      </main>
    );
  }

  if (report) return <ReportView report={report} messages={messages} language={language} onRestart={restart} />;
  if (isCallActive) {
    return (
      <CallView
        language={language}
        messages={messages}
        listening={listening}
        interimText={interimText}
        speaking={speaking}
        isSending={turn.isPending}
        input={input}
        onInput={setInput}
        onSend={sendMessage}
        onToggleListening={toggleListening}
        onToggleSpeaking={() => setSpeaking((current) => !current)}
        onEnd={endCall}
      />
    );
  }
  return <WelcomePanel language={language} onChangeLanguage={setLanguage} onStart={startCall} healthIsOnline={health.isSuccess} />;
}

function Router() {
  return (
    <RoutedErrorBoundary>
      <Switch>
        <Route path="/" component={Home} />
        <Route component={NotFound} />
      </Switch>
    </RoutedErrorBoundary>
  );
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;