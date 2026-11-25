export const metadata = {
  title: "Privacy Policy | Pixoshot",
  description: "How Pixoshot handles product images, account data, and personal API keys."
};

export default function PrivacyPage() {
  return (
    <main className="min-h-screen px-6 py-12">
      <div className="mx-auto max-w-3xl rounded-2xl border border-gray-300 bg-white p-8 text-gray-900">
        <h1 className="text-3xl font-bold">Privacy Policy</h1>
        <p className="mt-2 text-sm text-gray-600">Effective date: November 15, 2026</p>

        <section className="mt-8 space-y-4 text-sm leading-6">
          <p>
            Pixoshot ("we", "our", "us") provides AI product image generation and
            marketplace-ready export tools. This policy explains what data we collect,
            why we collect it, and how we use and protect it.
          </p>

          <h2 className="text-lg font-semibold">Information We Collect</h2>
          <p>We may collect the following:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Account details such as name, email, and profile image from sign-in providers.</li>
            <li>Generation metadata (template, model, resolution, credits used, timestamps).</li>
            <li>Billing records needed to process credit purchases and comply with tax law.</li>
          </ul>

          <h2 className="text-lg font-semibold">Image Handling</h2>
          <p>
            Pixoshot is designed to be local-first. Product images you upload are processed
            in memory to produce your requested output, then returned to your browser.
            We do not store your original or generated images in our database.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>Local gallery:</strong> Generated images are kept in your browser's
              local storage on this device. Use the download or ZIP export button to keep
              a permanent copy. Clearing browser data removes the local gallery.
            </li>
            <li>
              <strong>No cloud image storage:</strong> We do not sync images to Google Drive
              or any other cloud drive. You choose where to save your downloads.
            </li>
          </ul>

          <h2 className="text-lg font-semibold">Personal API Keys</h2>
          <p>
            If you provide your own Gemini/Google AI key, it is stored in your browser's
            local storage. The key is sent to our API only as part of the generation
            requests you start; it is not persisted in our database. You can clear it at
            any time from Settings.
          </p>

          <h2 className="text-lg font-semibold">Data Sharing</h2>
          <p>
            We do not sell personal data. We use trusted infrastructure providers to run
            the service, process payments, and deliver requests on our behalf. AI image
            generation is performed by the model provider you select or by the service
            provider configured for your request.
          </p>

          <h2 className="text-lg font-semibold">Data Retention and Deletion</h2>
          <p>
            We retain account and billing records for as long as required to provide the
            service or comply with legal obligations. You can clear your local gallery from
            Settings and remove your API key at any time. To request deletion of your
            account, contact us using the address below.
          </p>

          <h2 className="text-lg font-semibold">Security</h2>
          <p>
            We use reasonable administrative and technical measures to protect your
            information. No method of transmission or storage is completely secure.
          </p>

          <h2 className="text-lg font-semibold">Contact</h2>
          <p>
            For privacy questions, contact:{" "}
            <a className="underline" href="mailto:varadarj277@gmail.com">
              varadarj277@gmail.com
            </a>
          </p>
        </section>
      </div>
    </main>
  );
}
