import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Check, Tag } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { AccountFormError, AccountSubmit, PasswordVisibility } from '../../components/auth/AccountFormControls';
import AccountEntryLayout from '../../components/layout/AccountEntryLayout';
import { Input } from '../../components/ui/Input';
import { cn } from '../../lib/cn';
import { isValidEmailFormat, isDisposableEmail } from '../../lib/disposableEmail';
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
  const [confirmPassword, setConfirmPassword] = useState('');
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
  const passwordsMatch = password.length > 0 && password === confirmPassword;
  const passwordRules = [
    { label: '8+ characters', met: password.length >= 8 },
    { label: 'Uppercase', met: /[A-Z]/.test(password) },
    { label: 'Lowercase', met: /[a-z]/.test(password) },
    { label: 'Number', met: /[0-9]/.test(password) },
    { label: 'Symbol such as !@#$', met: /[!@#$%^&*(),.?":{}|<>]/.test(password) },
  ];
  let emailError: string | undefined;
  if (emailTrimmed && !validEmailFormat) emailError = 'Enter a valid email address.';
  if (disposableEmail) emailError = 'Use a permanent email address.';
  const ready = !!fullName.trim() && validEmailFormat && !disposableEmail && validPhone
    && passwordRules.every(rule => rule.met) && passwordsMatch && termsAccepted;

  async function handleSignup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading || !ready) return;

    setLoading(true);
    setError(null);
    const { error: signupError } = await signUp(emailTrimmed, password, fullName.trim(), phoneTrimmed, referralCode || undefined);
    if (signupError) {
      setError(getFriendlyErrorMessage(signupError));
      setLoading(false);
      return;
    }

    localStorage.removeItem('riskrule_ref');
    navigate('/app');
  }

  return (
    <AccountEntryLayout
      mode="signup"
      title={isApplicant ? 'Applicant registration' : 'Start your free journal'}
      description={isApplicant ? 'Complete your profile to open your workspace.' : 'Log trades and review each session against your plan.'}
    >
      {error && <AccountFormError message={error} />}
      <form onSubmit={handleSignup} className="space-y-3" noValidate>
        {referralCode && (
          <p className="flex items-start gap-2 rounded-lg bg-accent/5 px-3 py-2 text-sm text-secondary">
            <Tag size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
            <span>Referral applied <strong className="break-all text-accent">{referralCode}</strong></span>
          </p>
        )}

        <div className="grid gap-3 min-[390px]:grid-cols-2">
          <Input
            id="signup-name"
            type="text"
            label="Full name"
            required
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
            autoComplete="tel"
            placeholder="+91 9876543210"
            value={phoneNumber}
            onChange={event => setPhoneNumber(event.target.value)}
            error={phoneTrimmed && !validPhone ? 'Enter a mobile number with 10 to 15 digits.' : undefined}
          />
        </div>

        <Input
          id="signup-email"
          type="email"
          label="Email address"
          required
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={event => setEmail(event.target.value)}
          error={emailError}
        />

        <div className="space-y-2">
          <div className="grid gap-3 min-[390px]:grid-cols-2">
            <Input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              label="Password"
              required
              autoComplete="new-password"
              aria-describedby="signup-password-requirements"
              value={password}
              onChange={event => setPassword(event.target.value)}
              className="pr-14"
              rightElement={<PasswordVisibility shown={showPassword} setShown={setShowPassword} multiple />}
            />
            <Input
              id="signup-confirm"
              type={showPassword ? 'text' : 'password'}
              label="Confirm password"
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={event => setConfirmPassword(event.target.value)}
              error={confirmPassword && !passwordsMatch ? 'The passwords do not match.' : undefined}
            />
          </div>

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
            className="mt-0.5 size-5 shrink-0 cursor-pointer accent-[#047857]"
          />
          <span>I agree to the Terms and Conditions and confirm I am a professional market participant.</span>
        </label>

        <AccountSubmit label="Create account" busyLabel="Creating account" disabled={!ready} loading={loading} />
      </form>
    </AccountEntryLayout>
  );
}
