import type { Metadata } from 'next';
import PasswordRecoveryClient from '../components/PasswordRecoveryClient';

export const metadata: Metadata = {
  title: 'Choose a new password | Pixoshot',
};

export default function ResetPasswordPage() {
  return <PasswordRecoveryClient mode="reset" />;
}
