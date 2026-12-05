import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { KeyRound, Lock } from 'lucide-react';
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
  const [showNew, setShowNew] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  if (restoringSession) return <PageLoadingFallback />;
  if (!user) {
    return <Navigate to="/org/login" replace />;
  }

  const passwordValid = newPassword.length >= 8 && /[A-Z]/.test(newPassword) && /[0-9]/.test(newPassword);
  const ready = currentPassword.length > 0 && passwordValid && newPassword === confirmPassword;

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

    navigate(organization?.role === 'STUDENT' || !organization ? '/app' : '/app/org');
  }

  return (
    <AccountEntryLayout
      mode="password"
      title="Set Your Personal Password"
      description="Your institute assigned a temporary password. Choose a private password before accessing your trading workspace."
    >
      {error && <AccountFormError message={error} />}
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          id="force-current-password"
          type="password"
          label="Temporary Password"
          required
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          leftIcon={KeyRound}
        />

        <Input
          id="force-new-password"
          type={showNew ? 'text' : 'password'}
          label="New Private Password"
          required
          placeholder="8+ chars, 1 uppercase, 1 number"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          leftIcon={Lock}
          className="pr-14"
          rightElement={<PasswordVisibility shown={showNew} setShown={setShowNew} />}
          error={newPassword && !passwordValid ? 'Needs 8+ chars, 1 uppercase letter, and 1 number.' : undefined}
        />

        <Input
          id="force-confirm-password"
          type="password"
          label="Confirm New Password"
          required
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
