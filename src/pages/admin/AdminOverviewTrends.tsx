import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { dashboardPanel } from '../../components/dashboard/DashboardParts';

interface ChartPoint { date: string; count: number }
export interface ChartData { userSignups: ChartPoint[]; tradeVolume: ChartPoint[] }

const number = new Intl.NumberFormat('en-IN');
const chartDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const chartMonth = new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' });

function Trend({ title, data, monthly }: { title: string; data: ChartPoint[]; monthly: boolean }) {
  const total = data.reduce((sum, point) => sum + point.count, 0);
  const date = monthly ? chartMonth : chartDate;
  return (
    <section className={dashboardPanel + ' p-4'}>
      <div className="mb-4 space-y-1">
        <h3 className="text-sm font-semibold">{title}</h3>
        <p className="text-xl font-semibold tabular-nums">{number.format(total)}</p>
      </div>
      {total === 0 ? <p className="grid min-h-48 place-items-center text-sm text-secondary">No activity in this period.</p> : (
        <div role="img" aria-label={title + ' by period. Total ' + number.format(total)}>
          <ResponsiveContainer width="100%" height={208} debounce={100}>
            <BarChart data={data}>
              <CartesianGrid vertical={false} stroke="rgb(var(--color-border-rgb) / 0.3)" />
              <XAxis dataKey="date" tickFormatter={(value: string) => date.format(new Date(value))}
                minTickGap={24} tick={{ fontSize: 12, fill: 'rgb(var(--color-text-secondary))' }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} width={36} tick={{ fontSize: 12, fill: 'rgb(var(--color-text-secondary))' }} axisLine={false} tickLine={false} />
              <Tooltip labelFormatter={(value: string) => date.format(new Date(value))}
                contentStyle={{ backgroundColor: 'rgb(var(--color-surface))', borderColor: 'rgb(var(--color-border-rgb) / 0.3)' }}
                itemStyle={{ color: 'rgb(var(--color-text-primary))' }} />
              <Bar dataKey="count" name={title} fill="rgb(var(--color-accent))" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export default function AdminOverviewTrends({ data, monthly }: { data: ChartData; monthly: boolean }) {
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <Trend title="New accounts" data={data.userSignups} monthly={monthly} />
      <Trend title="Trades recorded" data={data.tradeVolume} monthly={monthly} />
    </div>
  );
}
