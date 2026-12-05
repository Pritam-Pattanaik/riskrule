import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Hash, Lock, Mail, Phone, User } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { AccountFormError, AccountSubmit, PasswordVisibility } from '../../components/auth/AccountFormControls';
import AccountEntryLayout from '../../components/layout/AccountEntryLayout';
import { Input } from '../../components/ui/Input';
import { isValidEmailFormat, isDisposableEmail } from '../../lib/disposableEmail';
import { isValidPhoneNumber } from '../../lib/phoneValidation';

import { useAccountValidation } from '../../components/auth/useAccountValidation';

const ORG_CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{2,23}$/;

export default function OrgSignup() {
  const [organizationName, setOrganizationName] = useState('');
  const [orgCode, setOrgCode] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const orgSignUp = useAuthStore((s) => s.orgSignUp);

  const normalizedCode = orgCode.trim().toUpperCase();
  const codeValid = ORG_CODE_PATTERN.test(normalizedCode);
  const emailTrimmed = email.trim();
  const emailValid = isValidEmailFormat(emailTrimmed) && !isDisposableEmail(emailTrimmed);
  const phoneValid = isValidPhoneNumber(phoneNumber.trim());
  const passwordValid = password.length >= 8 && /[A-Z]/.test(password) && /[0-9]/.test(password);

  const validation = useAccountValidation({
    'org-name': organizationName.trim().length < 2 ? 'Enter the institute name (at least two characters).' : undefined,
    'org-code': !codeValid ? 'Use 3–24 letters, numbers, hyphens or underscores. Start with a letter or number.' : undefined,
    'org-owner-name': ownerName.trim().length < 2 ? 'Enter your full name (at least two characters).' : undefined,
    'org-email': !emailValid ? 'Enter a valid permanent email address.' : undefined,
    'org-phone': !phoneValid ? 'Enter a mobile number with 10 to 15 digits.' : undefined,
    'org-password': !passwordValid ? 'Use at least 8 characters, one uppercase letter and one number.' : undefined,
  });

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    if (!validation.validate(e) || loading) return;

    setLoading(true);
    setError(null);
    const { error: err } = await orgSignUp({
      organizationName: organizationName.trim(),
      orgCode: normalizedCode,
      ownerName: ownerName.trim(),
      email: emailTrimmed,
      phoneNumber: phoneNumber.trim(),
      password,
    });
    if (err) {
      setError(err);
      setLoading(false);
      return;
    }

    navigate('/app/org');
  }

  return (
    <AccountEntryLayout
      mode="signup"
      title="Register your institute or organization"
      description="Create an owner account and a workspace for your students and staff."
    >
      {error && <AccountFormError message={error} />}
      <form onSubmit={handleSubmit} onBlur={validation.onBlur} onChange={() => setError(null)} className="space-y-3.5" noValidate>
        <Input
          id="org-name"
          error={validation.errorFor('org-name')}
          label="Institute or organization name"
          required
          placeholder="Apex Trading Academy"
          value={organizationName}
          onChange={(e) => setOrganizationName(e.target.value)}
          leftIcon={Building2}
        />

        <Input
          id="org-code"
          error={validation.errorFor('org-code')}
          label="Organization code"
          hint="Choose a code students and staff will use to sign in."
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
          id="org-owner-name"
          error={validation.errorFor('org-owner-name')}
          label="Owner full name" autoComplete="name"
          required
          placeholder="Rahul Verma"
          value={ownerName}
          onChange={(e) => setOwnerName(e.target.value)}
          leftIcon={User}
        />

        <Input
          id="org-email"
          error={validation.errorFor('org-email')}
          type="email"
          label="Work email" autoComplete="email"
          required
          placeholder="director@apexacademy.in"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          leftIcon={Mail}
        />

        <Input
          id="org-phone"
          error={validation.errorFor('org-phone')}
          type="tel"
          label="Mobile number" autoComplete="tel"
          required
          placeholder="+91 9876543210"
          value={phoneNumber}
          onChange={(e) => setPhoneNumber(e.target.value)}
          leftIcon={Phone}
        />

        <Input
          id="org-password"
          error={validation.errorFor('org-password')}
          type={showPassword ? 'text' : 'password'}
          label="Owner Password"
          required
          autoComplete="new-password"
          hint="At least 8 characters, one uppercase letter and one number."
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          leftIcon={Lock}
          className="pr-14"
          rightElement={<PasswordVisibility shown={showPassword} setShown={setShowPassword} />}
        />

        <AccountSubmit label="Start institute trial" busyLabel="Creating workspace" loading={loading} />

      </form>
    </AccountEntryLayout>
  );
}
