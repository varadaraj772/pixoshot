import PasswordRecoveryClient from '../components/PasswordRecoveryClient';

export const metadata = {
  title: 'Reset password | Pixoshot',
};

export default function ForgotPasswordPage() {
  return <PasswordRecoveryClient mode="forgot" />;
}
