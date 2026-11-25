import "./globals.css";
import AppProviders from "./components/AppProviders";
import ErrorBoundary from "./components/ErrorBoundary";

const faviconHref = "/logo.png?v=20260421";
const appleIconHref = "/apple-icon.png?v=20260421";

export const metadata = {
  title: "Pixoshot — Amazon-ready AI product photos",
  description:
    "Turn a phone product photo into a marketplace-ready set: white background main image, lifestyle scene, and infographic. Free Amazon image checker included.",
  icons: {
    icon: faviconHref,
    shortcut: faviconHref,
    apple: appleIconHref,
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <ErrorBoundary>
          <AppProviders>{children}</AppProviders>
        </ErrorBoundary>
      </body>
    </html>
  );
}
