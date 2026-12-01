import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Mail } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { AccountFormError, AccountSubmit, PasswordVisibility } from '../../components/auth/AccountFormControls';
import AccountEntryLayout from '../../components/layout/AccountEntryLayout';
import { Input } from '../../components/ui/Input';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getFriendlyErrorMessage(error: string) {
  const reason = error.toLowerCase();
  if (reason.includes('invalid login credentials') || reason.includes('invalid email or password') || reason.includes('user not found')) {
    return 'The email or password is incorrect. Check both and try again.';
  }
  if (reason.includes('rate limit') || reason.includes('too many')) return 'Too many sign-in attempts. Wait a minute, then try again.';
  if (reason.includes('network') || reason.includes('failed to fetch')) return 'Could not reach RiskRule. Check your connection and try again.';
  return 'Could not sign you in. Try again in a moment.';
}

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const signIn = useAuthStore(state => state.signIn);

  const emailTrimmed = email.trim();
  const emailValid = EMAIL_PATTERN.test(emailTrimmed);
  const ready = emailValid && password.length > 0;

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || !ready) return;

    setLoading(true);
    setError(null);
    const { error: signInError } = await signIn(emailTrimmed, password);
    if (signInError) {
      setError(getFriendlyErrorMessage(signInError));
      setLoading(false);
      return;
    }

    const userRole = useAuthStore.getState().profile?.role;
    navigate(userRole === 'SUPER_ADMIN' ? '/app/admin' : '/app');
  }

  return (
    <AccountEntryLayout mode="signin" title="Welcome back" description="Sign in to pick up your trade journal and session reviews.">
      {error && <AccountFormError message={error} />}
      <form onSubmit={handleLogin} className="space-y-4" noValidate>
        <Input
          id="login-email"
          type="email"
          label="Email address"
          required
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={event => setEmail(event.target.value)}
          leftIcon={Mail}
          error={emailTrimmed && !emailValid ? 'Enter a valid email address.' : undefined}
        />

        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <label htmlFor="login-password" className="text-[13px] font-semibold leading-none">Password</label>
            <Link to="/forgot-password" className="rounded text-sm font-medium text-accent hover:underline">Forgot password?</Link>
          </div>
          <Input
            id="login-password"
            type={showPassword ? 'text' : 'password'}
            required
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={event => setPassword(event.target.value)}
            leftIcon={Lock}
            className="pr-14"
            rightElement={<PasswordVisibility shown={showPassword} setShown={setShowPassword} />}
          />
        </div>

        <AccountSubmit label="Sign in" busyLabel="Signing in" disabled={!ready} loading={loading} />
      </form>
    </AccountEntryLayout>
  );
}
