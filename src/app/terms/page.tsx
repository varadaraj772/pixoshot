import Link from "next/link";
import { GITHUB_URL } from "../lib/site";

export const metadata = {
  title: "Terms of Service",
  description: "Pixoshot terms and conditions of use."
};

export default function TermsPage() {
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
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Terms of Service</h1>
          <p className="mt-2 text-sm text-zinc-600">Last updated: December 10, 2026</p>

        <section className="mt-8 space-y-4 text-sm leading-6">
          <p>
            Pixoshot is free, open-source software. By using the app you agree to these terms. If you
            do not agree, do not use it.
          </p>

          <h2 className="text-lg font-semibold">Use of the app</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>You agree to use Pixoshot only for lawful purposes.</li>
            <li>You are responsible for content you upload and generate.</li>
            <li>You must not misuse or attempt to disrupt service operations.</li>
          </ul>

          <h2 className="text-lg font-semibold">Local Storage and Exports</h2>
          <p>
            Generated images are stored in your browser on this device and are not saved to our
            servers. You are responsible for downloading and backing up any images you want to
            keep. Clearing browser data removes the local gallery.
          </p>
          <p>
            You are also responsible for reviewing each output before publishing it. Marketplace
            rules change, and Pixoshot does not guarantee acceptance by Amazon, Shopify, or any
            other platform. Do not use generated images to misrepresent a product.
          </p>

          <h2 className="text-lg font-semibold">Image Output and Resolution</h2>
          <p>
            Output image dimensions are based on model presets, aspect ratio, and resolution
            settings. The service may normalize, resize, or upscale images to match supported
            preset dimensions. Exact pixel dimensions are not guaranteed by the model itself.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Available aspect ratios and resolutions depend on the selected model.</li>
            <li>The final image may be adjusted after generation to match documented presets.</li>
            <li>Visual quality and fidelity can vary depending on the prompt, model, and source image.</li>
          </ul>

          <h2 className="text-lg font-semibold">Your API keys and costs</h2>
          <p>
            You bring your own API key. Providers such as Google, OpenAI and Black Forest Labs
            charge your account directly for each image, under their own terms. You are responsible
            for those costs and for keeping your keys secret. Cost estimates in the app are
            approximate.
          </p>

          <h2 className="text-lg font-semibold">Intellectual Property</h2>
          <p>
            Pixoshot is released under the MIT License. You keep the rights to the photos you
            upload. Rights in generated images depend on the model provider&apos;s terms and applicable
            law. Make sure you have the right to use the products and brands you photograph.
          </p>

          <h2 className="text-lg font-semibold">Disclaimer</h2>
          <p>
            The service is provided &quot;as is&quot; and &quot;as available&quot; without warranties of any kind.
          </p>

          <h2 className="text-lg font-semibold">Limitation of Liability</h2>
          <p>
            To the maximum extent permitted by law, the Pixoshot contributors are not liable for
            indirect, incidental or consequential damages, including provider charges, rejected
            listings or lost sales, arising from use of the app.
          </p>

          <h2 className="text-lg font-semibold">Changes</h2>
          <p>
            We may update these terms from time to time. Continued use after updates means you
            accept the revised terms.
          </p>

          <h2 className="text-lg font-semibold">Contact</h2>
          <p>
            For questions, open an issue on the{" "}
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
