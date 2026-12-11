import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Hash, Lock, UserCheck } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { AccountFormError, AccountSubmit, PasswordVisibility } from '../../components/auth/AccountFormControls';
import AccountEntryLayout from '../../components/layout/AccountEntryLayout';
import { Input } from '../../components/ui/Input';

import { useAccountValidation } from '../../components/auth/useAccountValidation';

export default function OrgLogin() {
  const [orgCode, setOrgCode] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const orgSignIn = useAuthStore((s) => s.orgSignIn);

  const validation = useAccountValidation({
    'org-login-code': orgCode.trim().length < 3 ? 'Enter your organization code.' : undefined,
    'org-login-id': identifier.trim().length < 2 ? 'Enter your student ID or work email.' : undefined,
    'org-login-password': !password ? 'Enter your password.' : undefined,
  });

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    if (!validation.validate(e) || loading) return;

    setLoading(true);
    setError(null);
    const { error: signInError } = await orgSignIn(orgCode.trim().toUpperCase(), identifier.trim(), password);
    if (signInError) {
      setError(signInError);
      setLoading(false);
      return;
    }

    const state = useAuthStore.getState();
    if (state.user?.mustChangePassword) {
      navigate('/org/force-password', { replace: true });
      return;
    }

    if (state.organization?.status === 'EXPIRED') {
      navigate('/app/org/billing', { replace: true });
    } else if (state.organization?.role !== 'STUDENT' && /^\/app\/org(?:\/|$)/.test(location.state?.from?.pathname ?? '')) {
      const { pathname, search, hash } = location.state.from;
      navigate({ pathname, search, hash }, { replace: true });
    } else if (state.organization?.role === 'STUDENT') {
      navigate('/app', { replace: true });
    } else {
      navigate('/app/org', { replace: true });
    }
  }

  return (
    <AccountEntryLayout
      mode="signin"
      title="Institute sign in"
      description="Enter your organization code and your student ID or work email."
    >
      {error && <AccountFormError message={error} />}
      <form onSubmit={handleSubmit} onBlur={validation.onBlur} onChange={() => setError(null)} className="space-y-4" noValidate>
        <Input
          id="org-login-code"
          error={validation.errorFor('org-login-code')}
          label="Organization code"
          required
          placeholder="APEX"
          autoCapitalize="characters"
          spellCheck={false}
          className="uppercase"
          value={orgCode}
          onInput={event => setOrgCode(event.currentTarget.value)}
          leftIcon={Hash}
        />

        <Input
          id="org-login-id"
          error={validation.errorFor('org-login-id')}
          label="Student ID or work email" autoComplete="username"
          required
          placeholder="ST-101 or mentor@apexacademy.in"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          leftIcon={UserCheck}
        />

        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <label htmlFor="org-login-password" className="text-[13px] font-semibold leading-none">Password</label>
            <Link to="/forgot-password?from=org" className="rounded text-sm font-medium text-accent hover:underline">Forgot password?</Link>
          </div>
          <Input
            id="org-login-password"
            error={validation.errorFor('org-login-password')}
            type={showPassword ? 'text' : 'password'}
            required
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            leftIcon={Lock}
            className="pr-14"
            rightElement={<PasswordVisibility shown={showPassword} setShown={setShowPassword} />}
          />
        </div>

        <AccountSubmit label="Sign in" busyLabel="Signing in" loading={loading} />
      </form>
    </AccountEntryLayout>
  );
}
