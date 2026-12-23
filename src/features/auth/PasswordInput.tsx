import { useState, type ComponentProps } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from '@/components/ui/input';

export function PasswordInput(props: ComponentProps<typeof Input>) {
  const [isVisible, setIsVisible] = useState(false);
  const Icon = isVisible ? EyeOff : Eye;
  return (
    <div className="relative">
      <Input
        type={isVisible ? 'text' : 'password'}
        placeholder="••••••••"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck="false"
        className="pr-11"
        {...props}
      />
      <button
        type="button"
        className="absolute inset-y-0 right-0 px-3 flex items-center rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        onClick={() => setIsVisible(!isVisible)}
        aria-label={isVisible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
      >
        <Icon className="h-5 w-5 text-gray-500" aria-hidden="true" />
      </button>
    </div>
  );
}
