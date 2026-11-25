import PasswordRecoveryClient from '../components/PasswordRecoveryClient';

export const metadata = {
  title: 'Choose a new password | Pixoshot',
};

export default function ResetPasswordPage() {
  return <PasswordRecoveryClient mode="reset" />;
}
