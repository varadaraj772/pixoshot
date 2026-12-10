import type { Metadata } from 'next';
import SignupPageClient from './SignupPageClient';

export const metadata: Metadata = {
  title: 'Get started | Pixoshot',
  description:
    'Create a Pixoshot account or sign in.',
};

export default function SignupPage() {
  return <SignupPageClient />;
}
