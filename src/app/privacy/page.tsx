import Link from "next/link";
import { GITHUB_URL } from "../lib/site";

export const metadata = {
  title: "Privacy Policy",
  description: "How Pixoshot handles product images, API keys and browser storage. No accounts, no image storage."
};

export default function PrivacyPage() {
  return (
    <main className="theme-dark min-h-screen bg-zinc-50 text-zinc-900">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex h-12 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="text-base font-bold tracking-tight text-zinc-950">
            Pixoshot
          </Link>
          <Link href="/" className="text-sm font-medium text-zinc-600 hover:text-zinc-950">
            Back to home
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="rounded-xl border border-zinc-200 bg-white p-5 text-zinc-900 sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Privacy Policy</h1>
          <p className="mt-2 text-sm text-zinc-600">Last updated: December 10, 2026</p>

        <section className="mt-8 space-y-4 text-sm leading-6">
          <p>
            Pixoshot is a free, open-source tool for creating product photos with AI. This policy
            explains what the app does with your data. There are no accounts and no sign-in.
          </p>

          <h2 className="text-lg font-semibold">What stays on your device</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>Gallery:</strong> Generated images are saved in this browser on this device.
              Use the download or ZIP export to keep a copy. Clearing browser data removes them.
            </li>
            <li>
              <strong>Preferences:</strong> Your light or dark theme choice is stored in this browser.
            </li>
          </ul>

          <h2 className="text-lg font-semibold">What is sent when you generate</h2>
          <p>
            When you generate an image, the photo and settings you chose are sent to the Pixoshot
            server for that request. The server forwards them to the model provider you selected
            (Google Gemini, OpenAI or Black Forest Labs) using your own API key, then returns the
            result to your browser. The server processes images in memory and does not store your
            original or generated images.
          </p>
          <p>
            The model provider handles the data under its own terms and privacy policy. Review the
            provider you choose.
          </p>

          <h2 className="text-lg font-semibold">Your API keys</h2>
          <p>
            Your key is encrypted into an httpOnly cookie that browser scripts cannot read. It is
            used only to call the provider on your requests and is not saved in a database. You can
            remove it at any time in Settings.
          </p>

          <h2 className="text-lg font-semibold">Free image checkers</h2>
          <p>
            The Amazon, Shopify, eBay, Walmart, Etsy, Instagram and Pinterest checkers analyse your
            image in your browser. The image is not uploaded.
          </p>

          <h2 className="text-lg font-semibold">Analytics and cookies</h2>
          <p>
            The app sets a cookie only to hold your encrypted API key. It does not use advertising
            cookies or sell data. If a host that runs Pixoshot adds analytics or logging, that host
            is responsible for disclosing it.
          </p>

          <h2 className="text-lg font-semibold">Self-hosting</h2>
          <p>
            Pixoshot is open source. If you run your own copy, you control the server and its logs.
            This policy describes the app as published in the project repository.
          </p>

          <h2 className="text-lg font-semibold">Changes and contact</h2>
          <p>
            We may update this policy as the project changes. For questions, open an issue on the{" "}
            <a className="underline" href={`${GITHUB_URL}/issues`} rel="noopener noreferrer">
              GitHub repository
            </a>
            .
          </p>
        </section>
        </div>
      </div>
    </main>
  );
}
