import type { Metadata } from 'next';
import PasswordRecoveryClient from '../components/PasswordRecoveryClient';

export const metadata: Metadata = {
  title: 'Reset password | Pixoshot',
};

export default function ForgotPasswordPage() {
  return <PasswordRecoveryClient mode="forgot" />;
}
