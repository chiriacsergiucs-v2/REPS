// A mock of four Reps screens drawn with the generated tokens: journal (Daily Command Center layout), food day,
// active workout and progress. Order and labels follow the Reps repo (dashboard-presets.ts, ro*.ts, the drawings
// UI-005, UI-010 and UI-040); all numbers are examples.
import * as React from 'react';
import { S, fill } from './strings.ts';
import { cn } from './utils.ts';
import { ChartColumn, Dumbbell, NotebookPen, Soup, Users } from 'lucide-react';
import { Button } from './ui/button.tsx';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card.tsx';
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
import { Input } from './ui/input.tsx';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs.tsx';

function Widget({ title, half, children }: { title: string; half?: boolean | undefined; children: React.ReactNode }) {
  return (
    <Card data-widget={title} className={cn('min-w-0 gap-2 py-3', half ? 'col-span-1' : 'col-span-2')}>
      <CardHeader className="px-3">
        <CardTitle className="text-sm">
          <h4>{title}</h4>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 px-3">{children}</CardContent>
    </Card>
  );
}
const Muted = ({ children }: { children: React.ReactNode }) => (
  <p className="text-muted-foreground text-xs">{children}</p>
);

const Food = () => (
  <Widget title={S.food}>
    <p>
      <span className="text-3xl font-bold">{S.kcal}</span>{' '}
      <span className="text-muted-foreground text-xs">{S.kcalUnit}</span>
    </p>
    <Button size="sm">{S.addFood}</Button>
    <Button size="sm" variant="link" className="text-ring self-start px-0">
      {S.seeDay}
    </Button>
  </Widget>
);
const Workout = () => (
  <Widget title={S.workout}>
    <Muted>{S.lastSession}</Muted>
    <Button size="sm" variant="outline">
      {S.startWorkout}
    </Button>
  </Widget>
);
const Goals = () => (
  <Widget title={S.goals}>
    {(
      [
        [S.protein, 92, 140, 1],
        [S.carbs, 130, 220, 2],
        [S.fat, 48, 70, 3],
      ] as const
    ).map(([name, value, goal, n]) => (
      <div key={name} className="flex flex-col gap-1 text-xs">
        <div className="flex justify-between">
          <span>{name}</span>
          <span className="text-muted-foreground">{fill(S.ofGoal, { value, goal })}</span>
        </div>
        <div className="bg-muted h-2 overflow-hidden rounded-full">
          <div className="h-full" style={{ width: `${(value / goal) * 100}%`, background: `var(--chart-${n})` }} />
        </div>
      </div>
    ))}
  </Widget>
);
const Progress = () => (
  <Widget title={S.exerciseProgress}>
    <Muted>{S.progressSub}</Muted>
    <div role="img" aria-label={S.progressChart} className="flex h-20 items-end gap-1">
      {[40, 44, 52, 50, 61, 66, 72, 80].map((h, i) => (
        <div key={i} className="flex-1 rounded-t-sm" style={{ height: `${h}%`, background: 'var(--chart-1)' }} />
      ))}
    </div>
    <Muted>{S.estimated}</Muted>
  </Widget>
);
const Note = ({ half }: { half?: boolean | undefined }) => (
  <Widget title={S.note} half={half}>
    <Muted>{S.newNote}</Muted>
    <Button size="sm" variant="secondary">
      {S.read}
    </Button>
  </Widget>
);

const NAV = [
  [S.journal, NotebookPen],
  [S.food, Soup],
  [S.workouts, Dumbbell],
  [S.progress, ChartColumn],
  [S.connections, Users],
] as const;

/** A row of choices; one can be on. */
function Chips({ label, items, start = 0 }: { label: string; items: readonly string[]; start?: number }) {
  const [on, setOn] = React.useState(start);
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {items.map((x, i) => (
        <Button
          key={x}
          size="sm"
          variant={on === i ? 'default' : 'outline'}
          aria-pressed={on === i}
          onClick={() => setOn(i)}
        >
          {x}
        </Button>
      ))}
    </div>
  );
}

function Water() {
  const [ml, setMl] = React.useState(750);
  return (
    <Widget title={S.water}>
      <p className="text-xl font-bold">{fill(S.ml, { n: ml })}</p>
      <div className="bg-muted h-2 overflow-hidden rounded-full">
        <div className="h-full" style={{ width: `${Math.min(100, ml / 20)}%`, background: 'var(--chart-3)' }} />
      </div>
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" onClick={() => setMl(ml + 250)}>
          {S.add250}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setMl(ml + 500)}>
          {S.add500}
        </Button>
      </div>
    </Widget>
  );
}

const Row = ({ name, detail }: { name: string; detail: string }) => (
  <li className="flex items-center justify-between gap-2 border-b py-2 last:border-b-0">
    <span className="min-w-0">
      <span className="block truncate text-sm font-medium">{name}</span>
      <span className="text-muted-foreground block text-xs">{detail}</span>
    </span>
    <Button size="sm" variant="ghost" aria-label={fill(S.moreFor, { name })}>
      {S.more}
    </Button>
  </li>
);

function FoodScreen() {
  return (
    <>
      <p className="text-sm font-semibold">{S.dayTotal}</p>
      <Input aria-label={S.searchFood} placeholder={S.searchFood} />
      <Button>{S.addFood}</Button>
      <Chips label={S.addTo} items={S.meals} />
      <Goals />
      <Widget title={S.breakfast}>
        <Muted>{S.mealTarget}</Muted>
        <ul>
          <Row name={S.yogurt} detail={S.yogurtDetail} />
          <Row name={S.snack} detail={S.snackDetail} />
        </ul>
        <div className="flex gap-2">
          <Button size="sm" variant="outline">
            {S.saveMeal}
          </Button>
          <Button size="sm" variant="link" className="text-ring">
            {S.mealIdeas}
          </Button>
        </div>
      </Widget>
      <Water />
      <Button variant="outline">{S.fasting}</Button>
    </>
  );
}

function WorkoutScreen({ today }: { today?: React.CSSProperties | undefined }) {
  const [sets, setSets] = React.useState([fill(S.setLine, { kg: 30, reps: 8 }), fill(S.setLine, { kg: 30, reps: 10 })]);
  const [kg, setKg] = React.useState('30'),
    [reps, setReps] = React.useState('10');
  return (
    <>
      <div role="status" className="bg-secondary text-secondary-foreground rounded-lg border px-3 py-2 text-sm">
        {S.kept}
      </div>
      <Card className="flex-row items-center justify-between gap-2 px-3 py-3">
        <span className="text-xl font-bold tabular-nums">{S.rest}</span>
        <Button size="sm" variant="destructive">
          {S.stop}
        </Button>
      </Card>
      <Widget title={S.row}>
        <Muted>{S.previousSet}</Muted>
        <p className="bg-accent text-accent-foreground rounded-md px-2 py-1 text-xs">{S.reminder}</p>
        <ol className="list-decimal pl-5 text-sm">
          {sets.map((x, i) => (
            <li key={i} className="py-1">
              {x}
            </li>
          ))}
        </ol>
        <form
          className="grid grid-cols-2 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setSets([...sets.slice(-3), fill(S.setLine, { kg, reps })]);
          }}
        >
          <label className="flex flex-col gap-1 text-xs">
            {S.weight}
            <Input inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            {S.reps}
            <Input inputMode="numeric" value={reps} onChange={(e) => setReps(e.target.value)} />
          </label>
          <Dialog>
            <DialogTrigger asChild>
              <Button type="button" variant="outline">
                {S.plates}
              </Button>
            </DialogTrigger>
            <DialogContent style={today} className="font-sans">
              <DialogHeader>
                <DialogTitle>{S.platesTitle}</DialogTitle>
                <DialogDescription>{fill(S.platesText, { kg })}</DialogDescription>
              </DialogHeader>
              <p className="text-2xl font-bold">{S.plate}</p>
              <DialogFooter>
                <DialogClose asChild>
                  <Button>{S.close}</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Button type="submit">{S.saveSet}</Button>
        </form>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="accent-primary size-4" defaultChecked /> {S.autoRest}
        </label>
      </Widget>
      <Button variant="outline">{S.addExercise}</Button>
      <Button>{S.finish}</Button>
      <Button variant="ghost">{S.discard}</Button>
    </>
  );
}

function ProgressScreen() {
  const series = [
    [S.series[0], [60, 64, 70, 68, 78, 82, 86, 90], S.seriesBest[0]],
    [S.series[1], [40, 52, 48, 60, 66, 70, 76, 80], S.seriesBest[1]],
    [S.series[2], [55, 60, 66, 64, 74, 80, 88, 99], S.seriesBest[2]],
  ] as const;
  const trained = [1, 3, 5, 8, 10, 12, 15, 17, 19, 22, 24];
  return (
    <>
      <Chips label={S.period} items={S.periods} start={1} />
      <Widget title={S.bench}>
        <Tabs defaultValue={S.series[0]}>
          <TabsList className="w-full">
            {series.map(([n]) => (
              <TabsTrigger key={n} value={n}>
                {n}
              </TabsTrigger>
            ))}
          </TabsList>
          {series.map(([n, values, best], s) => (
            <TabsContent key={n} value={n} className="flex flex-col gap-2">
              <div role="img" aria-label={fill(S.seriesChart, { name: n })} className="flex h-24 items-end gap-1">
                {values.map((h, i) => (
                  <div
                    key={i}
                    className="flex-1 rounded-t-sm"
                    style={{ height: `${h}%`, background: `var(--chart-${s + 1})` }}
                  />
                ))}
              </div>
              <Muted>{best}</Muted>
            </TabsContent>
          ))}
        </Tabs>
      </Widget>
      <Widget title={S.records}>
        <ul>
          <Row name={S.bench} detail={S.benchDetail} />
          <Row name={S.row} detail={S.rowDetail} />
        </ul>
        <span className="bg-primary text-primary-foreground self-start rounded-full px-2 py-0.5 text-xs font-semibold">
          {S.newRecord}
        </span>
      </Widget>
      <Widget title={S.calendar}>
        <div role="img" aria-label={S.calendarLabel} className="grid grid-cols-7 gap-1 text-center text-xs">
          {Array.from({ length: 28 }, (_, i) => (
            <span
              key={i}
              className={cn(
                'rounded-md py-1',
                trained.includes(i + 1)
                  ? 'bg-primary text-primary-foreground font-semibold'
                  : 'bg-muted text-muted-foreground',
              )}
            >
              {i + 1}
            </span>
          ))}
        </div>
      </Widget>
      <div className="grid grid-cols-2 gap-3">
        <Widget title={S.workouts} half>
          <p className="text-2xl font-bold">{S.workoutsCount}</p>
          <Muted>{S.inFourWeeks}</Muted>
        </Widget>
        <Widget title={S.volume} half>
          <p className="text-2xl font-bold">{S.volumeValue}</p>
          <Muted>{S.example}</Muted>
        </Widget>
      </div>
    </>
  );
}

function Phone({
  name,
  title,
  sub,
  tab,
  action,
  className,
  children,
}: {
  name: string;
  title: string;
  sub: string;
  tab: number;
  action?: string;
  className: string;
  children: React.ReactNode;
}) {
  return (
    <figure data-phone={name} className={cn('mx-auto w-full max-w-sm min-w-0 flex-col gap-2', className)}>
      <figcaption className="text-muted-foreground text-center text-xs">{name}</figcaption>
      <div className="bg-background flex h-[600px] flex-col overflow-hidden rounded-xl border shadow-lg">
        <div className="flex items-center justify-between border-b px-4 py-2">
          <strong className="text-lg">{S.wordmark}</strong>
          <Button size="sm" variant="ghost">
            {S.account}
          </Button>
        </div>
        <div
          tabIndex={0}
          role="region"
          aria-label={fill(S.screenLabel, { name })}
          className="flex flex-1 flex-col gap-3 overflow-y-auto p-3 [&>*]:shrink-0"
        >
          <div className="flex items-end justify-between gap-2">
            <div>
              <h3 className="text-2xl font-bold">{title}</h3>
              <Muted>{sub}</Muted>
            </div>
            {action && (
              <Button size="sm" variant="outline">
                {action}
              </Button>
            )}
          </div>
          {children}
        </div>
        <ul aria-label={S.navLabel} className="bg-card flex gap-1 border-t p-1">
          {NAV.map(([label, Icon], i) => (
            <li
              key={label}
              aria-current={i === tab ? 'page' : undefined}
              className={cn(
                'flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-lg py-1',
                i === tab ? 'bg-accent text-accent-foreground font-semibold' : 'text-muted-foreground',
              )}
            >
              <Icon size={18} aria-hidden="true" />
              <span className="max-w-full truncate text-[0.625rem]">{label}</span>
            </li>
          ))}
        </ul>
      </div>
    </figure>
  );
}

const SCREENS = [S.journal, S.food, S.workout, S.progress] as const;

export function RepsPreview({
  controls,
  today,
}: {
  controls: React.ReactNode;
  today?: React.CSSProperties | undefined;
}) {
  const [screen, setScreen] = React.useState<(typeof SCREENS)[number]>(S.journal);
  const show = (id: typeof screen) => (screen === id ? 'flex' : 'hidden md:flex');
  return (
    <section aria-labelledby="reps-preview" className="flex flex-col gap-3">
      <div className="bg-background sticky top-0 z-10 flex flex-wrap items-center gap-2 py-2">
        <h2 id="reps-preview" className="mr-auto text-lg font-semibold">
          {S.preview}
        </h2>
        {controls}
      </div>
      <div role="group" aria-label={S.screenGroup} className="grid grid-cols-2 gap-2 md:hidden">
        {SCREENS.map((s) => (
          <Button
            key={s}
            variant={screen === s ? 'secondary' : 'outline'}
            aria-pressed={screen === s}
            onClick={() => setScreen(s)}
          >
            {fill(S.screenButton, { name: s })}
          </Button>
        ))}
      </div>
      {today && (
        <p role="status" className="text-sm font-semibold">
          {S.comparing}
        </p>
      )}
      <div
        data-screens
        style={today}
        className="bg-background text-foreground grid items-start gap-4 font-sans md:grid-cols-2"
      >
        <Phone name={S.journal} title={S.journal} sub={S.date} tab={0} action={S.customize} className={show(S.journal)}>
          <div className="grid grid-cols-2 gap-3">
            <Food />
            <Goals />
            <Widget title={S.quickAdd} half>
              <Button size="sm" variant="outline">
                {S.writeEntry}
              </Button>
            </Widget>
            <Widget title={S.waterToday} half>
              <p className="text-xl font-bold">{S.litres}</p>
              <Button size="sm" variant="secondary">
                {S.add250}
              </Button>
            </Widget>
            <Workout />
            <Progress />
            <Note half />
          </div>
          <div className="flex gap-3">
            <Button variant="link" className="text-ring px-0">
              {S.week}
            </Button>
            <Button variant="link" className="text-ring px-0">
              {S.history}
            </Button>
          </div>
        </Phone>
        <Phone name={S.food} title={S.food} sub={S.dateLong} tab={1} className={show(S.food)}>
          <FoodScreen />
        </Phone>
        <Phone name={S.workout} title={S.workout} sub={S.running} tab={2} className={show(S.workout)}>
          <WorkoutScreen today={today} />
        </Phone>
        <Phone name={S.progress} title={S.progress} sub={S.last8} tab={3} className={show(S.progress)}>
          <ProgressScreen />
        </Phone>
      </div>
    </section>
  );
}
