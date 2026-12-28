import * as React from 'react';
import './styles.css';
import { S, fill } from './strings.ts';
import { createRoot } from 'react-dom/client';
import { closeCharts } from './charts.ts';
import { cn } from './utils.ts';
import { RepsPreview } from './reps.tsx';
import { Button } from './ui/button.tsx';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from './ui/card.tsx';
import { Input } from './ui/input.tsx';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs.tsx';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './ui/dialog.tsx';
import {
  GROUPS,
  type Group,
  type Mode,
  type Seeds,
  type Edits,
  type Scope,
  type Surface,
  repsSeeds,
  COLOR_NAMES,
  NUMBERS,
  contrast,
  decode,
  encode,
  exportCss,
  exportJson,
  groupOf,
  lowContrast,
  newSeed,
  noEdits,
  theme,
} from './theme.ts';

const START: Seeds = repsSeeds('outline');
/** The account screen of the app that serves this page at <base>design/. */
const BACK = `${import.meta.env.BASE_URL.replace(/design\/$/, '')}cont`;
const vars = (t: { colors: Record<string, string>; shared: Record<string, string> }) =>
  Object.fromEntries(Object.entries({ ...t.colors, ...t.shared }).map(([k, v]) => [`--${k}`, v]));
type Style = { seeds: Seeds; edits: Edits };
const fromHash = () => decode(location.hash.slice(1));

function Demo({ n, name, children }: { n: number; name: string; children: React.ReactNode }) {
  return (
    <Card data-demo={name}>
      <CardHeader>
        <CardTitle>
          <h3>{fill('{n}. {name}', { n, name })}</h3>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">{children}</CardContent>
    </Card>
  );
}

function App() {
  const [style, setStyle] = React.useState<Style>(() => fromHash() ?? { seeds: START, edits: noEdits() });
  const { seeds, edits } = style;
  const [past, setPast] = React.useState<Style[]>([]);
  const [locked, setLocked] = React.useState<Set<Group>>(new Set());
  const [mode, setMode] = React.useState<Mode>(() =>
    matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
  );
  const [code, setCode] = React.useState('');
  const [error, setError] = React.useState('');
  const [copied, setCopied] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [sent, setSent] = React.useState('');
  const lastEdit = React.useRef('');
  const t = theme(seeds, mode, edits);

  React.useLayoutEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', mode === 'dark');
    root.style.colorScheme = mode;
    for (const [k, v] of Object.entries({ ...t.colors, ...t.shared })) root.style.setProperty(`--${k}`, v);
  }, [t.colors, t.shared, mode]);

  const show = (next: Style) => {
    setStyle(next);
    setCopied('');
    try {
      history.replaceState(null, '', `#${encode(next.seeds, next.edits)}`);
    } catch {
      /* sandboxed frame */
    }
  };
  const apply = (next: Style, editKey = '') => {
    // dragging a picker makes many changes to one token: keep a single step back for them
    if (!editKey || lastEdit.current !== editKey) setPast((p) => [...p.slice(-49), style]);
    lastEdit.current = editKey;
    show(next);
  };
  const randomize = () => {
    const keep = (t: Record<string, string>) =>
      Object.fromEntries(Object.entries(t).filter(([n]) => locked.has(groupOf(n))));
    apply({
      seeds: Object.fromEntries(GROUPS.map((g) => [g, locked.has(g) ? seeds[g] : newSeed()])) as Seeds,
      edits: { light: keep(edits.light), dark: keep(edits.dark), shared: keep(edits.shared) },
    });
  };
  // autoshow walks through styles on its own, keeping locked groups, until stopped or a style is picked by hand
  const [auto, setAuto] = React.useState(false);
  const next = React.useRef(randomize);
  React.useEffect(() => {
    next.current = randomize;
  });
  React.useEffect(() => {
    if (!auto) return;
    const timer = setInterval(() => next.current(), 2500);
    return () => clearInterval(timer);
  }, [auto]);
  const [compare, setCompare] = React.useState(false);
  const [surface, setSurface] = React.useState<Surface>('outline');
  const startFromToday = (next: Surface) => {
    setAuto(false);
    setCompare(false);
    setSurface(next);
    apply({ seeds: repsSeeds(next), edits: noEdits() });
  };
  const undo = () => {
    const prev = past.at(-1);
    if (!prev) return;
    setPast(past.slice(0, -1));
    lastEdit.current = '';
    show(prev);
  };
  const setToken = (scope: Scope, name: string, value: string) =>
    apply({ seeds, edits: { ...edits, [scope]: { ...edits[scope], [name]: value } } }, `${scope}.${name}`);
  const edited = Object.values(edits).some((e) => Object.keys(e).length);
  const toggle = (g: Group) =>
    setLocked((s) => {
      const n = new Set(s);
      if (!n.delete(g)) n.add(g);
      return n;
    });
  const load = (e: React.FormEvent) => {
    e.preventDefault();
    const s = decode(code);
    if (!s) return setError(S.badSeed);
    setError('');
    setCode('');
    apply(s);
  };
  const copy = async (label: string, text: string, el: HTMLTextAreaElement | null) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(fill(S.copied, { kind: label }));
    } catch {
      el?.select();
      setCopied(fill(S.copyManually, { kind: label }));
    }
  };
  const css = exportCss(seeds, edits),
    json = exportJson(seeds, edits);
  const cssRef = React.useRef<HTMLTextAreaElement>(null),
    jsonRef = React.useRef<HTMLTextAreaElement>(null);
  const values: Record<Group, string> = {
    color: t.colors.primary ?? '',
    radius: t.shared.radius ?? '',
    font: t.fontName,
    shadow: t.shadowName,
    spacing: t.spacingName,
    type: t.scaleName,
    border: t.shared['border-width'] ?? '',
  };
  const swatches = ['background', 'card', 'muted', 'secondary', 'accent', 'primary', 'destructive', 'border'];

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 p-4 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <a className="text-ring text-sm underline" href={BACK}>
          {S.backToApp}
        </a>
        <p className="text-sm font-semibold">{S.onlyPreview}</p>
      </div>
      <RepsPreview
        today={compare ? (vars(theme(repsSeeds(surface), mode)) as React.CSSProperties) : undefined}
        controls={
          <>
            <Button
              size="sm"
              onClick={() => {
                setAuto(false);
                setCompare(false);
                randomize();
              }}
            >
              {S.newStyle}
            </Button>
            <Button
              size="sm"
              variant={compare ? 'secondary' : 'outline'}
              aria-pressed={compare}
              onClick={() => setCompare(!compare)}
            >
              {S.compare}
            </Button>
            <Button
              size="sm"
              variant={auto ? 'secondary' : 'outline'}
              aria-pressed={auto}
              onClick={() => setAuto(!auto)}
            >
              {auto ? S.stopAutoshow : S.autoshow}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}>
              {mode === 'dark' ? '☀' : '☾'}
              <span className="sr-only">{mode === 'dark' ? S.modeToLight : S.modeToDark}</span>
            </Button>
          </>
        }
      />
      <div role="group" aria-label={S.todayGroup} className="flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground text-sm">{S.todayLead}</span>
        {(['outline', 'glass', 'solid'] as const).map((s) => (
          <Button key={s} size="sm" variant="outline" onClick={() => startFromToday(s)}>
            {S.surfaces[s]}
          </Button>
        ))}
      </div>

      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">{S.appTitle}</h1>
        <p className="text-muted-foreground text-sm">{S.appLead}</p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{S.randomizer}</h2>
          </CardTitle>
          <CardDescription>
            {S.seed}{' '}
            <code data-testid="seed" className="break-all">
              {encode(seeds, edits)}
            </code>{' '}
            {S.seedHint}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2">
            <Button
              size="lg"
              onClick={() => {
                setAuto(false);
                randomize();
              }}
            >
              {S.randomize}
            </Button>
            <Button size="lg" variant="outline" onClick={undo} disabled={!past.length}>
              {S.previous}
            </Button>
            <Button size="lg" variant="outline" onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}>
              {mode === 'dark' ? S.modeToLight : S.modeToDark}
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {GROUPS.map((g) => (
              <Button
                key={g}
                variant={locked.has(g) ? 'secondary' : 'outline'}
                aria-pressed={locked.has(g)}
                onClick={() => toggle(g)}
                className="h-auto flex-col items-start py-2"
              >
                <span>{fill(locked.has(g) ? S.locked : S.lock, { name: S.groups[g] })}</span>
                <span className="text-muted-foreground text-xs">{values[g]}</span>
              </Button>
            ))}
          </div>
          <form onSubmit={load} className="flex gap-2">
            <Input
              aria-label={S.seedLabel}
              placeholder={S.seedPlaceholder}
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <Button type="submit" variant="secondary">
              {S.load}
            </Button>
          </form>
          {error && (
            <p role="alert" className="text-sm">
              {error}
            </p>
          )}
        </CardContent>
      </Card>

      <section aria-label={S.components} className="grid gap-4 md:grid-cols-2">
        <Demo n={1} name={S.buttonName}>
          <div className="flex flex-wrap gap-2">
            {(['default', 'secondary', 'outline', 'ghost', 'link', 'destructive'] as const).map((v, i) => (
              <Button key={v} variant={v}>
                {S.variants[i]}
              </Button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm">{S.small}</Button>
            <Button size="lg">{S.large}</Button>
            <Button disabled>{S.disabled}</Button>
          </div>
        </Demo>
        <Demo n={2} name={S.cardName}>
          <Card>
            <CardHeader>
              <CardTitle>{S.plan}</CardTitle>
              <CardDescription>{S.planFor}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">
                {S.price}
                <span className="text-muted-foreground text-sm font-normal"> {S.perMonth}</span>
              </p>
            </CardContent>
            <CardFooter>
              <Button className="w-full">{S.choosePlan}</Button>
            </CardFooter>
          </Card>
        </Demo>
        <Demo n={3} name={S.inputName}>
          <form
            className="flex flex-col gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setSent(fill(S.subscribed, { email }));
            }}
          >
            <label htmlFor="email" className="text-sm font-medium">
              {S.email}
            </label>
            <Input
              id="email"
              type="email"
              required
              placeholder={S.emailPlaceholder}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit">{S.subscribe}</Button>
          </form>
          <p role="status" className="text-muted-foreground text-sm">
            {sent || S.nothingSent}
          </p>
          <Input disabled aria-label={S.disabled} placeholder={S.disabled} />
        </Demo>
        <Demo n={4} name={S.tabsName}>
          <Tabs defaultValue="colors">
            <TabsList>
              <TabsTrigger value="colors">{S.colors}</TabsTrigger>
              <TabsTrigger value="type">{S.typeTab}</TabsTrigger>
              <TabsTrigger value="shape">{S.shape}</TabsTrigger>
            </TabsList>
            <TabsContent value="colors" className="grid grid-cols-4 gap-2">
              {swatches.map((s) => (
                <div key={s} className="flex flex-col gap-1 text-xs">
                  <div className="h-10 rounded-md border" style={{ background: t.colors[s] }} />
                  <span>{s}</span>
                  <span className="text-muted-foreground">{t.colors[s]}</span>
                </div>
              ))}
              <div
                data-preview="chart"
                role="img"
                aria-label={S.chartSample}
                className="bg-card col-span-4 flex h-24 items-end gap-2 rounded-md border p-2"
              >
                {[60, 90, 45, 75, 30].map((h, i) => (
                  <div
                    key={i}
                    className="flex-1 rounded-t-sm"
                    style={{ height: `${h}%`, background: `var(--chart-${i + 1})` }}
                  />
                ))}
              </div>
              <div
                aria-hidden="true"
                className="text-muted-foreground col-span-4 -mt-1 flex gap-2 px-2 text-center text-xs"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <span key={n} className="flex-1">
                    {n}
                  </span>
                ))}
              </div>
              <div
                data-preview="sidebar"
                className="bg-sidebar text-sidebar-foreground border-sidebar-border col-span-4 flex flex-col gap-1 rounded-md border p-2 text-sm"
              >
                <span className="bg-sidebar-primary text-sidebar-primary-foreground rounded-sm px-2 py-1">
                  {S.sidebarActive}
                </span>
                <span className="bg-sidebar-accent text-sidebar-accent-foreground rounded-sm px-2 py-1">{S.hover}</span>
                <span className="px-2 py-1">{S.item}</span>
              </div>
              <p className="text-muted-foreground col-span-4 text-xs">
                {fill(S.contrast, {
                  text: contrast(t.colors.foreground ?? '', t.colors.background ?? '').toFixed(1),
                  button: contrast(t.colors['primary-foreground'] ?? '', t.colors.primary ?? '').toFixed(1),
                })}
              </p>
            </TabsContent>
            <TabsContent value="type" className="flex flex-col gap-1">
              <p className="text-3xl font-bold">{S.heading}</p>
              <p className="text-lg font-semibold">{S.subheading}</p>
              <p className="text-sm">{fill(S.body, { name: t.fontName })}</p>
              <p className="text-muted-foreground text-xs">{S.fontsNote}</p>
            </TabsContent>
            <TabsContent value="shape" className="flex gap-3">
              {['rounded-sm shadow-xs', 'rounded-md shadow-sm', 'rounded-xl shadow-lg'].map((c) => (
                <div key={c} className={cn('bg-card h-16 flex-1 border', c)} />
              ))}
            </TabsContent>
          </Tabs>
        </Demo>
        <Demo n={5} name={S.dialogName}>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">{S.openDialog}</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{S.invite}</DialogTitle>
                <DialogDescription>{S.inviteText}</DialogDescription>
              </DialogHeader>
              <Input aria-label={S.inviteEmail} placeholder={S.emailPlaceholder} />
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">{S.cancel}</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button>{S.send}</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </Demo>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{S.editTokens}</h2>
          </CardTitle>
          <CardDescription>{S.editLead}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {NUMBERS.map(([name, unit, min, max, step]) => (
              <label key={name} className="flex flex-col gap-1 text-sm">
                <span>{fill('{name}: {value}', { name, value: t.shared[name] ?? '' })}</span>
                <input
                  type="range"
                  className="accent-primary h-11 w-full"
                  min={min}
                  max={max}
                  step={step}
                  value={parseFloat(t.shared[name] ?? '0')}
                  aria-label={name}
                  onChange={(e) => setToken('shared', name, `${Number(e.target.value)}${unit}`)}
                />
              </label>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
            {COLOR_NAMES.map((name) => (
              <label key={name} className="flex items-center gap-2 text-xs">
                <input
                  type="color"
                  className="h-11 w-11 shrink-0 cursor-pointer"
                  value={t.colors[name]}
                  aria-label={name}
                  onChange={(e) => setToken(mode, name, e.target.value)}
                />
                <span className="min-w-0 break-words">{edits[mode][name] ? fill(S.edited, { name }) : name}</span>
              </label>
            ))}
          </div>
          {lowContrast(t.colors).length > 0 && (
            <p role="status" className="text-sm">
              {fill(S.lowContrast, { list: lowContrast(t.colors).join(', ') })}
            </p>
          )}
          {closeCharts(t.colors).length > 0 && (
            <p role="status" className="text-sm">
              {closeCharts(t.colors)
                .map(([a, b]) => fill(S.alike, { a, b }))
                .join(', ')}
            </p>
          )}
          <Button
            variant="outline"
            className="self-start"
            disabled={!edited}
            onClick={() => apply({ seeds, edits: noEdits() })}
          >
            {S.resetEdits}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{S.exportTitle}</h2>
          </CardTitle>
          <CardDescription>{S.exportLead}</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="css">
            <TabsList>
              <TabsTrigger value="css">{S.css}</TabsTrigger>
              <TabsTrigger value="json">{S.json}</TabsTrigger>
            </TabsList>
            {(
              [
                ['css', css, cssRef],
                ['json', json, jsonRef],
              ] as const
            ).map(([k, text, ref]) => (
              <TabsContent key={k} value={k} className="flex flex-col gap-2">
                <textarea
                  ref={ref}
                  readOnly
                  aria-label={fill(S.tokensLabel, { kind: k.toUpperCase() })}
                  value={text}
                  className="border-input bg-muted h-64 w-full rounded-md border p-3 font-mono text-xs"
                />
                <Button className="self-start" onClick={() => copy(k.toUpperCase(), text, ref.current)}>
                  {fill(S.copy, { kind: k.toUpperCase() })}
                </Button>
              </TabsContent>
            ))}
          </Tabs>
          <p role="status" className="text-muted-foreground mt-2 text-sm">
            {copied}
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
class Guard extends React.Component<{ children: React.ReactNode }, { error?: string }> {
  override state: { error?: string } = {};
  static getDerivedStateFromError(e: Error) {
    return { error: e.message };
  }
  override render() {
    return this.state.error ? (
      <p role="alert" style={{ padding: 16 }}>
        {fill(S.failed, { error: this.state.error })}
      </p>
    ) : (
      this.props.children
    );
  }
}
const root = document.getElementById('root');
if (root)
  createRoot(root).render(
    <Guard>
      <App />
    </Guard>,
  );
