import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Tag } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { AccountFormError, AccountSubmit, PasswordVisibility } from '../../components/auth/AccountFormControls';
import AccountEntryLayout from '../../components/layout/AccountEntryLayout';
import { Input } from '../../components/ui/Input';
import { cn } from '../../lib/cn';
import { isValidEmailFormat, isDisposableEmail } from '../../lib/disposableEmail';
import { useAccountValidation } from '../../components/auth/useAccountValidation';
import { isValidPhoneNumber } from '../../lib/phoneValidation';

function getFriendlyErrorMessage(error: string) {
  const reason = error.toLowerCase();
  if (reason.includes('already exists') || reason.includes('already registered')) return 'An account with this email already exists. Sign in instead.';
  if (reason.includes('disposable') || reason.includes('temporary') || reason.includes('phone number')) return error;
  if (reason.includes('invalid email') || reason.includes('valid email address')) return 'Check your email address and try again.';
  if (reason.includes('weak password') || reason.includes('password must')) return 'Check the password requirements and try again.';
  if (reason.includes('rate limit') || reason.includes('too many')) return 'Too many attempts. Wait a minute, then try again.';
  if (reason.includes('network') || reason.includes('failed to fetch')) return 'Could not reach RiskRule. Check your connection and try again.';
  return 'Could not create your account. Try again in a moment.';
}

export default function Signup() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const signUp = useAuthStore(state => state.signUp);

  const urlRef = (searchParams.get('ref') || searchParams.get('r') || '').trim().toUpperCase();
  const [referralCode, setReferralCode] = useState(() => urlRef || localStorage.getItem('riskrule_ref') || '');
  const isApplicant = searchParams.get('role')?.toLowerCase() === 'applicant';

  useEffect(() => {
    if (!urlRef) return;
    localStorage.setItem('riskrule_ref', urlRef);
    setReferralCode(urlRef);
  }, [urlRef]);

  const emailTrimmed = email.trim();
  const validEmailFormat = isValidEmailFormat(emailTrimmed);
  const disposableEmail = validEmailFormat && isDisposableEmail(emailTrimmed);
  const phoneTrimmed = phoneNumber.trim();
  const validPhone = isValidPhoneNumber(phoneTrimmed);
  const passwordRules = [
    { label: '8+ characters', met: password.length >= 8 },
    { label: 'Uppercase', met: /[A-Z]/.test(password) },
    { label: 'Number', met: /[0-9]/.test(password) },
  ];
  const validation = useAccountValidation({
    'signup-phone': !validPhone ? 'Enter a mobile number with 10 to 15 digits.' : undefined,
    'signup-email': !validEmailFormat ? 'Enter a valid email address.' : disposableEmail ? 'Use a permanent email address.' : undefined,
    'signup-password': !passwordRules.every(rule => rule.met) ? 'Include each password requirement below.' : undefined,
    terms: !termsAccepted ? 'Confirm the agreement to create your account.' : undefined,
  });

  async function handleSignup(event: FormEvent<HTMLFormElement>) {
    if (!validation.validate(event) || loading) return;

    setLoading(true);
    setError(null);
    const { error: signupError } = await signUp(emailTrimmed, password, fullName.trim(), phoneTrimmed, referralCode || undefined);
    if (signupError) {
      setError(getFriendlyErrorMessage(signupError));
      setLoading(false);
      return;
    }

    localStorage.removeItem('riskrule_ref');
    navigate('/app/affiliate', { replace: true });
  }

  return (
    <AccountEntryLayout
      mode="signup"
      title={isApplicant ? 'Applicant registration' : 'Create your account'}
      description={isApplicant ? 'Complete your profile to open your workspace.' : 'Log trades and review each session against your plan.'}
    >
      {error && <AccountFormError message={error} />}
      <form onBlur={validation.onBlur} onChange={() => setError(null)} onSubmit={handleSignup} className="space-y-3" noValidate>
        {referralCode && (
          <p className="flex items-start gap-2 rounded-lg bg-accent/5 px-3 py-2 text-sm text-secondary">
            <Tag size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
            <span>Referral applied <strong className="break-all text-accent">{referralCode}</strong></span>
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            id="signup-name"
            type="text"
            label="Full name (optional)"
            name="name"
            autoComplete="name"
            placeholder="Your name"
            value={fullName}
            onChange={event => setFullName(event.target.value)}
          />
          <Input
            id="signup-phone"
            type="tel"
            label="Mobile number"
            required
            autoComplete="tel" name="tel"
            placeholder="+91 9876543210"
            value={phoneNumber}
            onChange={event => setPhoneNumber(event.target.value)}
            error={validation.errorFor('signup-phone')}
          />
        </div>

        <Input
          id="signup-email"
          type="email"
          label="Email address"
          required
          autoComplete="email" name="email"
          placeholder="you@example.com"
          value={email}
          onChange={event => setEmail(event.target.value)}
          error={validation.errorFor('signup-email')}
        />

        <div className="space-y-2">
          <Input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              label="Password"
              required
              name="password" autoComplete="new-password"
              error={validation.errorFor('signup-password')}
              aria-describedby="signup-password-requirements"
              value={password}
              onChange={event => setPassword(event.target.value)}
              className="pr-14"
              rightElement={<PasswordVisibility shown={showPassword} setShown={setShowPassword} />}
            />

          <div id="signup-password-requirements">
            <p className="sr-only">Password requirements</p>
            <ul className="flex flex-wrap gap-x-3 gap-y-1.5">
              {passwordRules.map(({ label, met }) => (
                <li key={label} className={cn('flex items-center gap-1.5 text-xs', met ? 'font-medium text-accent' : 'text-secondary')}>
                  <span
                    className={cn('flex size-3 shrink-0 items-center justify-center rounded-full', met ? 'bg-accent/15' : 'border border-primary/30')}
                    aria-hidden="true"
                  >
                    {met && <Check size={11} strokeWidth={3} />}
                  </span>
                  <span>{label}<span className="sr-only">{met ? ', met' : ', not met yet'}</span></span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <label className="flex min-h-11 cursor-pointer items-start gap-2.5 py-1.5 text-sm leading-5 text-secondary">
          <input
            id="terms"
            type="checkbox"
            required
            checked={termsAccepted}
            onChange={event => setTermsAccepted(event.target.checked)}
            aria-invalid={!!validation.errorFor('terms')} aria-describedby={validation.errorFor('terms') ? 'terms-error' : undefined}
            className="mt-0.5 size-5 shrink-0 cursor-pointer accent-accent"
          />
          <span>I agree to the <Link to="/terms" target="_blank" rel="noopener noreferrer" className="font-medium text-accent underline">terms and conditions</Link> and confirm I am a professional market participant.</span>
        </label>

        {validation.errorFor('terms') && <p id="terms-error" className="text-sm text-danger">{validation.errorFor('terms')}</p>}
        <AccountSubmit label="Create account" busyLabel="Creating account" loading={loading} />
      </form>
    </AccountEntryLayout>
  );
}
