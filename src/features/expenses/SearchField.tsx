import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';

export const plural = (count: number) => (count > 1 ? 's' : '');

export function SearchField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="relative">
      <Search
        className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        type="search"
        inputMode="search"
        placeholder="Rechercher une dépense..."
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="pl-10 min-h-[48px] text-[max(1rem,16px)] md:text-[max(1rem,16px)]"
        aria-label="Rechercher dans les dépenses"
      />
    </div>
  );
}

export function ResultCount({ query, count }: { query: string; count: number }) {
  return (
    <div role="status" className={query ? undefined : 'sr-only'}>
      {query && (
        <p className="text-sm text-muted-foreground">
          {count} résultat{plural(count)} trouvé{plural(count)}
        </p>
      )}
    </div>
  );
}
