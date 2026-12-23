import { Progress } from '@/components/ui/progress';
import { formatAmount } from '@/domain/budget';

function gaugeColors(remaining: number) {
  if (remaining >= 80) return { text: 'text-green-700', bar: 'bg-green-500' };
  if (remaining >= 50) return { text: 'text-yellow-700', bar: 'bg-yellow-500' };
  if (remaining >= 20) return { text: 'text-orange-700', bar: 'bg-orange-500' };
  return { text: 'text-red-600', bar: 'bg-red-500' };
}

export function BudgetGauge({
  name,
  current,
  total,
}: {
  name: string;
  current: number;
  total: number;
}) {
  const share = total > 0 ? (current / total) * 100 : current < 0 ? 0 : 100;
  const remaining = Math.max(share, 0);
  const used = Math.max(100 - remaining, 0);
  const colors = gaugeColors(remaining);

  return (
    <div className="space-y-1">
      <div className="relative">
        <Progress
          value={used}
          className="h-2"
          aria-label={name}
          aria-valuetext={`${used.toFixed(0)}% du budget utilisé`}
        />
        <div
          className={`absolute top-0 left-0 h-2 rounded-full ${colors.bar}`}
          style={{ width: `${used}%` }}
        />
      </div>
      <div className="flex justify-between items-center text-xs">
        <span className="text-muted-foreground">0€</span>
        <span className={`${colors.text} font-medium`}>
          {formatAmount(current)} / {formatAmount(total)}
        </span>
        <span className={`${colors.text} font-medium`}>{remaining.toFixed(0)}%</span>
      </div>
    </div>
  );
}
