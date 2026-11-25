import Link from "next/link";

export const metadata = {
  title: "Terms of Service | Pixoshot",
  description: "Pixoshot terms and conditions of use."
};

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-900">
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
          <p className="mt-2 text-sm text-zinc-600">Effective date: November 15, 2026</p>

        <section className="mt-8 space-y-4 text-sm leading-6">
          <p>
            By accessing or using Pixoshot, you agree to these Terms of Service. If you do not
            agree, do not use the service.
          </p>

          <h2 className="text-lg font-semibold">Use of Service</h2>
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

          <h2 className="text-lg font-semibold">Pricing and Credits</h2>
          <p>
            Credit purchases are non-refundable to the maximum extent permitted by law, except
            where a refund is required by applicable law or the payment provider's mandatory
            dispute process.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Credit packs are sold as digital usage credits and are consumed when generation runs.</li>
            <li>Fees, taxes, and payment processor charges may be deducted from receipts.</li>
            <li>Bonus credits, promotions, and discounts may change or end at any time.</li>
          </ul>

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

          <h2 className="text-lg font-semibold">Intellectual Property</h2>
          <p>
            Pixoshot and its branding are owned by us. You retain rights to content you upload,
            subject to applicable laws and third-party rights.
          </p>

          <h2 className="text-lg font-semibold">Disclaimer</h2>
          <p>
            The service is provided "as is" and "as available" without warranties of any kind.
          </p>

          <h2 className="text-lg font-semibold">Limitation of Liability</h2>
          <p>
            To the maximum extent permitted by law, Pixoshot is not liable for indirect,
            incidental, or consequential damages arising from use of the service.
          </p>

          <h2 className="text-lg font-semibold">Changes</h2>
          <p>
            We may update these terms from time to time. Continued use after updates means you
            accept the revised terms.
          </p>

          <h2 className="text-lg font-semibold">Contact</h2>
          <p>
            For legal questions, contact:{" "}
            <a className="underline" href="mailto:varadarj277@gmail.com">
              varadarj277@gmail.com
            </a>
          </p>
        </section>
        </div>
      </div>
    </main>
  );
}
