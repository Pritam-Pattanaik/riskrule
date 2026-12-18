import type { ReactNode } from 'react';
import AccountEntryLayout from './AccountEntryLayout';

export default function AuthLayout({ children, title, subtitle }: { children: ReactNode; title: string; subtitle: string }) {
  return <AccountEntryLayout mode="password" title={title} description={subtitle}>{children}</AccountEntryLayout>;
}
