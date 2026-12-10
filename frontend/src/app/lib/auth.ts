import { betterAuth } from 'better-auth';
import { Pool } from 'pg';
import nodemailer from 'nodemailer';

const databaseUrl = process.env.DATABASE_URL;
const secret = process.env.BETTER_AUTH_SECRET;
const baseURL = process.env.BETTER_AUTH_URL || 'http://localhost:3000';
const isProdRuntime =
  process.env.NODE_ENV === 'production' && process.env.NEXT_PHASE !== 'phase-production-build';

if (!databaseUrl) {
  if (isProdRuntime) {
    throw new Error('DATABASE_URL is required in production.');
  }
  console.warn('DATABASE_URL is missing. Better Auth cannot connect to Postgres.');
}
if (!secret) {
  if (isProdRuntime) {
    throw new Error('BETTER_AUTH_SECRET is required in production.');
  }
  console.warn('BETTER_AUTH_SECRET is missing. Set it to a long random string.');
}

const pool = databaseUrl ? new Pool({ connectionString: databaseUrl }) : null;

const smtpHost = process.env.SMTP_HOST || '';
const transporter = smtpHost
  ? nodemailer.createTransport({
      host: smtpHost,
      port: Number(process.env.SMTP_PORT || 587),
      secure: String(process.env.SMTP_SECURE || '').toLowerCase() === 'true',
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    })
  : null;

const fromAddress = process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@pixoshot.local';

interface SendMailParams {
  to: string;
  subject: string;
  text: string;
}

const sendMail = async ({ to, subject, text }: SendMailParams): Promise<void> => {
  if (!transporter) {
    console.warn(`SMTP is not configured. Would send "${subject}" to ${to}.`);
    return;
  }
  try {
    await transporter.sendMail({ from: fromAddress, to, subject, text });
  } catch (error) {
    console.error('Failed to send auth email:', error);
  }
};

const trustedOrigins = (process.env.BETTER_AUTH_TRUSTED_ORIGINS || '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);

export const auth = betterAuth({
  secret: secret || 'dev-only-insecure-secret-change-me',
  baseURL,
  trustedOrigins,
  database: pool ?? undefined,
  emailAndPassword: {
    enabled: true,
    requireEmailVerification:
      String(process.env.REQUIRE_EMAIL_VERIFICATION || '').toLowerCase() === 'true',
    sendResetPassword: async ({ user, url }) => {
      void sendMail({
        to: user.email,
        subject: 'Reset your Pixoshot password',
        text: `Use this link to reset your Pixoshot password:\n\n${url}\n\nIf you did not request this, you can ignore this email.`,
      });
    },
  },
  emailVerification: {
    sendVerificationEmail: async ({ user, url }) => {
      void sendMail({
        to: user.email,
        subject: 'Verify your Pixoshot email',
        text: `Welcome to Pixoshot. Verify your email address:\n\n${url}\n\nIf you did not create an account, you can ignore this email.`,
      });
    },
  },
});
