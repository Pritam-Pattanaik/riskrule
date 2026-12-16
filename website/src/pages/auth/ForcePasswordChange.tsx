import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Check, KeyRound, Lock, X } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { AccountFormError, AccountSubmit, PasswordVisibility } from '../../components/auth/AccountFormControls';
import AccountEntryLayout from '../../components/layout/AccountEntryLayout';
import { Input } from '../../components/ui/Input';
import { PageLoadingFallback } from '../../components/ui/PageLoadingFallback';

export default function ForcePasswordChange() {
  const { user, organization, loading: restoringSession, forceChangePassword, signOut } = useAuthStore();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const isOrgRoute = location.pathname.startsWith('/org/');

  if (restoringSession) return <PageLoadingFallback />;
  if (!user) {
    return <Navigate to={isOrgRoute ? '/org/login' : '/login'} replace />;
  }

  const targetAfterUpdate = organization
    ? (organization.role === 'STUDENT' ? '/app' : '/app/org')
    : (user.role === 'SUPER_ADMIN' ? '/app/admin' : user.role === 'ADMIN' ? '/app/admin/organizations' : '/app');

  if (!user.mustChangePassword) {
    return <Navigate to={targetAfterUpdate} replace />;
  }

  const lengthValid = newPassword.length >= 8 && newPassword.length <= 128;
  const upperValid = /[A-Z]/.test(newPassword);
  const numberValid = /[0-9]/.test(newPassword);
  const passwordValid = lengthValid && upperValid && numberValid;
  const differsFromTemp = !newPassword || newPassword !== currentPassword;
  const ready = currentPassword.length > 0 && passwordValid && differsFromTemp && newPassword === confirmPassword;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading || !ready) return;

    setLoading(true);
    setError(null);
    const { error: err } = await forceChangePassword(currentPassword, newPassword);
    if (err) {
      setError(err);
      setLoading(false);
      return;
    }

    navigate(targetAfterUpdate, { replace: true });
  }

  const description = organization || isOrgRoute
    ? 'Your institute assigned a temporary password. Choose a private password before accessing your trading workspace.'
    : 'You signed in with a temporary password. Set a new personal password to secure your account and continue.';

  return (
    <AccountEntryLayout
      mode="password"
      title="Set Your Personal Password"
      description={description}
    >
      {error && <AccountFormError message={error} />}
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          id="force-current-password"
          type={showCurrent ? 'text' : 'password'}
          label="Temporary Password"
          required
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          leftIcon={KeyRound}
          className="pr-14"
          rightElement={<PasswordVisibility shown={showCurrent} setShown={setShowCurrent} />}
        />

        <div>
          <Input
            id="force-new-password"
            type={showNew ? 'text' : 'password'}
            label="New Private Password"
            required
            autoComplete="new-password"
            placeholder="8+ chars, 1 uppercase, 1 number"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            leftIcon={Lock}
            className="pr-14"
            rightElement={<PasswordVisibility shown={showNew} setShown={setShowNew} />}
            error={
              newPassword && !differsFromTemp
                ? 'New password must differ from temporary password.'
                : newPassword && !passwordValid
                  ? 'Needs 8+ chars, 1 uppercase letter, and 1 number.'
                  : undefined
            }
          />
          <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 rounded-xl border border-border bg-surface-0 px-3.5 py-2.5 text-xs">
            {[
              { valid: lengthValid, text: '8+ characters' },
              { valid: upperValid, text: '1 uppercase letter' },
              { valid: numberValid, text: '1 number' },
            ].map((rule) => (
              <span key={rule.text} className={`inline-flex items-center gap-1.5 font-medium ${rule.valid ? 'text-success' : 'text-tertiary'}`}>
                {rule.valid ? <Check size={13} aria-hidden="true" /> : <X size={13} aria-hidden="true" />}
                {rule.text}
              </span>
            ))}
          </div>
        </div>

        <Input
          id="force-confirm-password"
          type={showNew ? 'text' : 'password'}
          label="Confirm New Password"
          required
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          leftIcon={Lock}
          error={confirmPassword && confirmPassword !== newPassword ? 'Passwords do not match.' : undefined}
        />

        <AccountSubmit label="Save Password & Continue" busyLabel="Updating" disabled={!ready} loading={loading} />

        <button
          type="button"
          onClick={signOut}
          className="w-full text-center text-xs text-secondary hover:text-primary hover:underline"
        >
          Sign out
        </button>
      </form>
    </AccountEntryLayout>
  );
}
