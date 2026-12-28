import { useRef, useState, type ComponentType } from 'react';
import { Bookmark, Plus, Receipt, Tag, Users, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { AddBudgetReferenceDialog } from '@/features/budgets/AddBudgetReferenceDialog';
import { AddCategoryDialog } from '@/features/budgets/AddCategoryDialog';
import { AddExpenseDialog } from '@/features/expenses/AddExpenseDialog';
import { AddGroupedExpenseDialog } from '@/features/expenses/AddGroupedExpenseDialog';
import { useViewportAnchor } from './useViewportAnchor';

const ACTIONS: {
  label: string;
  icon: LucideIcon;
  dialog: ComponentType<{ open: boolean; onOpenChange: (open: boolean) => void }>;
}[] = [
  { label: 'Ajouter une dépense', icon: Receipt, dialog: AddExpenseDialog },
  { label: 'Ajouter une dépense groupée', icon: Users, dialog: AddGroupedExpenseDialog },
  { label: 'Ajouter un budget de référence', icon: Bookmark, dialog: AddBudgetReferenceDialog },
  { label: 'Ajouter une catégorie', icon: Tag, dialog: AddCategoryDialog },
];

export function FloatingActionButton() {
  const [openAction, setOpenAction] = useState<string | null>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  useViewportAnchor(anchorRef);

  return (
    <>
      <div
        ref={anchorRef}
        className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 sm:bottom-[max(1.5rem,env(safe-area-inset-bottom))] sm:right-6 z-40"
      >
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="lg"
              className="h-16 w-16 sm:h-16 sm:w-16 rounded-full shadow-lg hover:shadow-xl transition-all touch-manipulation active:scale-90 focus:scale-90"
              aria-label="Menu d'actions rapides"
            >
              <Plus className="h-7 w-7" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-[calc(100vw-2rem)] max-w-[280px] mb-2 mr-2 z-[100]"
            side="top"
            sideOffset={8}
            alignOffset={-4}
          >
            {ACTIONS.map(({ label, icon: Icon }) => (
              <DropdownMenuItem
                key={label}
                onClick={() => setOpenAction(label)}
                className="cursor-pointer py-3.5 touch-manipulation active:bg-accent min-h-[52px]"
              >
                <Icon className="h-5 w-5 mr-3 shrink-0" />
                <span>{label}</span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {ACTIONS.map(({ label, dialog: ActionDialog }) => (
        <ActionDialog
          key={label}
          open={openAction === label}
          onOpenChange={(open) => setOpenAction(open ? label : null)}
        />
      ))}
    </>
  );
}
