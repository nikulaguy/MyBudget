import { useEffect, useState, type ComponentProps, type FormEvent } from 'react';
import { AlertCircle, Loader2, Wallet } from 'lucide-react';
import { errorMessage, signin, signup } from '@/api';
import { useApp } from '@/app/AppContext';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RequiredNote } from '@/components/ui/required-note';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PasswordInput } from './PasswordInput';

type Message = { kind: 'error' | 'success'; text: string } | null;

const EMPTY_SIGNUP = {
  email: '',
  password: '',
  confirmPassword: '',
  firstName: '',
  lastName: '',
};

const EMAIL_PROPS: ComponentProps<typeof Input> = {
  type: 'email',
  placeholder: 'votre@email.com',
  required: true,
  autoComplete: 'email',
  autoCapitalize: 'none',
  autoCorrect: 'off',
  spellCheck: 'false',
};

function SubmitZone({
  message,
  isLoading,
  label,
}: {
  message: Message;
  isLoading: boolean;
  label: string;
}) {
  return (
    <>
      {message && (
        <Alert variant={message.kind === 'error' ? 'destructive' : 'default'}>
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" className="w-full" disabled={isLoading}>
        {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {label}
      </Button>
    </>
  );
}

export function AuthPage() {
  const { openAccount } = useApp();
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const [signinForm, setSigninForm] = useState({ email: '', password: '' });
  const [signupForm, setSignupForm] = useState(EMPTY_SIGNUP);

  useEffect(() => {
    document.title = 'MyBudget';
  }, []);

  const submit = async (action: () => Promise<void>, fallback: string) => {
    setMessage(null);
    setIsLoading(true);
    try {
      await action();
    } catch (error) {
      setMessage({ kind: 'error', text: errorMessage(error, fallback) });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignin = (event: FormEvent) => {
    event.preventDefault();
    void submit(async () => {
      const user = await signin(signinForm.email, signinForm.password);
      void openAccount(user);
    }, 'Échec de la connexion');
  };

  const handleSignup = (event: FormEvent) => {
    event.preventDefault();
    const { confirmPassword, ...account } = signupForm;
    if (account.password !== confirmPassword) {
      setMessage({ kind: 'error', text: 'Les mots de passe ne correspondent pas' });
      return;
    }
    if (account.password.length < 6) {
      setMessage({
        kind: 'error',
        text: 'Le mot de passe doit contenir au moins 6 caractères',
      });
      return;
    }
    void submit(async () => {
      const user = await signup(account);
      if (user) {
        void openAccount(user);
        return;
      }
      setSignupForm(EMPTY_SIGNUP);
      setMessage({
        kind: 'success',
        text: 'Compte créé avec succès ! Vous pouvez maintenant vous connecter.',
      });
    }, "Échec de l'inscription");
  };

  const signupField = (name: keyof typeof EMPTY_SIGNUP) => ({
    value: signupForm[name],
    onChange: (event: { target: { value: string } }) =>
      setSignupForm({ ...signupForm, [name]: event.target.value }),
    required: true,
    disabled: isLoading,
  });

  return (
    <main className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-blue-50 to-indigo-100">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <div className="rounded-full bg-primary p-3">
              <Wallet className="h-8 w-8 text-primary-foreground" />
            </div>
          </div>
          <CardTitle as="h1">MyBudget</CardTitle>
          <CardDescription>Gérez votre budget en toute simplicité</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="signin" className="w-full" onValueChange={() => setMessage(null)}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="signin">Connexion</TabsTrigger>
              <TabsTrigger value="signup">Inscription</TabsTrigger>
            </TabsList>

            <TabsContent value="signin">
              <form onSubmit={handleSignin} className="space-y-4" autoComplete="on">
                <RequiredNote />
                <div className="space-y-2">
                  <Label htmlFor="signin-email">Email *</Label>
                  <Input
                    {...EMAIL_PROPS}
                    id="signin-email"
                    name="email"
                    value={signinForm.email}
                    onChange={(e) => setSigninForm({ ...signinForm, email: e.target.value })}
                    disabled={isLoading}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signin-password">Mot de passe *</Label>
                  <PasswordInput
                    id="signin-password"
                    name="password"
                    value={signinForm.password}
                    onChange={(e) => setSigninForm({ ...signinForm, password: e.target.value })}
                    required
                    disabled={isLoading}
                    autoComplete="current-password"
                  />
                </div>
                <SubmitZone message={message} isLoading={isLoading} label="Se connecter" />
              </form>
            </TabsContent>

            <TabsContent value="signup">
              <form onSubmit={handleSignup} className="space-y-4">
                <RequiredNote />
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="signup-firstname">Prénom *</Label>
                    <Input
                      id="signup-firstname"
                      type="text"
                      placeholder="Jean"
                      autoComplete="given-name"
                      {...signupField('firstName')}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-lastname">Nom *</Label>
                    <Input
                      id="signup-lastname"
                      type="text"
                      placeholder="Dupont"
                      autoComplete="family-name"
                      {...signupField('lastName')}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-email">Email *</Label>
                  <Input {...EMAIL_PROPS} id="signup-email" {...signupField('email')} />
                  {signupForm.email.includes('+') && (
                    <Alert>
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription className="text-xs">
                        📧 Compte secondaire détecté. Vous pourrez vous connecter à ce ménage avec
                        cet email et un mot de passe différent de votre compte principal.
                      </AlertDescription>
                    </Alert>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-password">Mot de passe *</Label>
                  <PasswordInput
                    id="signup-password"
                    autoComplete="new-password"
                    {...signupField('password')}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-confirm-password">Confirmer le mot de passe *</Label>
                  <PasswordInput
                    id="signup-confirm-password"
                    autoComplete="new-password"
                    {...signupField('confirmPassword')}
                  />
                </div>
                <SubmitZone message={message} isLoading={isLoading} label="Créer un compte" />
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </main>
  );
}
