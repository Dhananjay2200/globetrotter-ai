import React from 'react';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

export default function PrivacyPolicyPage({ onBack }) {
  return (
    <div className="wt-container py-8 sm:py-12 max-w-4xl mx-auto">
      <div className="mb-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 h-10 rounded-[12px] border border-[var(--wt-line)] bg-[var(--wt-surface)] text-sm font-semibold text-[var(--wt-ink)] hover:border-[var(--wt-teal)] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[var(--wt-teal)]" />
          <span>Back to Home</span>
        </button>
      </div>

      <article className="rounded-2xl border border-[var(--wt-line)] bg-[var(--wt-surface)] p-6 sm:p-10 shadow-sm space-y-8">
        <header className="flex items-start gap-4 border-b border-[var(--wt-line)] pb-6">
          <span className="w-11 h-11 rounded-xl bg-[var(--wt-teal)]/10 text-[var(--wt-teal)] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--wt-teal)]">
              World Tourism · worldtourism.in
            </p>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[var(--wt-ink)] mt-1">
              Privacy Policy
            </h1>
            <p className="text-xs text-[var(--wt-muted)] mt-1">
              Effective Date: December 1, 2026
            </p>
          </div>
        </header>

        <div className="space-y-6 text-sm text-[var(--wt-muted)] leading-relaxed">
          <section className="space-y-2">
            <h2 className="font-heading text-base sm:text-lg font-bold text-[var(--wt-ink)]">
              1. Public Browsing &amp; No Tracking Profiles
            </h2>
            <p>
              World Tourism (<strong className="text-[var(--wt-ink)]">worldtourism.in</strong>) provides free public access to global travel guides and destination journalism. Readers can browse, search, and read all published articles without creating an account or submitting personal data.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-heading text-base sm:text-lg font-bold text-[var(--wt-ink)]">
              2. Local Bookmarks &amp; Essential Cookies
            </h2>
            <p>
              Saved articles in your <strong className="text-[var(--wt-ink)]">Saved</strong> reading list are stored locally in your browser&apos;s <code className="px-1.5 py-0.5 rounded bg-[var(--wt-mist)] text-[var(--wt-ink)]">localStorage</code> and are never uploaded to our servers. Administrative authentication routes (<code className="px-1.5 py-0.5 rounded bg-[var(--wt-mist)] text-[var(--wt-ink)]">/admin</code>) use strict session tokens and <code className="px-1.5 py-0.5 rounded bg-[var(--wt-mist)] text-[var(--wt-ink)]">HttpOnly</code> security cookies only for authorized site administrators.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-heading text-base sm:text-lg font-bold text-[var(--wt-ink)]">
              3. Server Logs &amp; Security Telemetry
            </h2>
            <p>
              Our web servers and edge proxy may temporarily process standard technical request metadata (such as path, device family, approximate country/state, and request timestamps) solely for performance caching, DDoS mitigation, and service reliability.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-heading text-base sm:text-lg font-bold text-[var(--wt-ink)]">
              4. External Links, Citations &amp; Media
            </h2>
            <p>
              Travel dispatches include citations and outbound links to verified cultural institutions, tourism boards, licensed media credits, and social media channels (YouTube, Instagram, Facebook, and X). Visiting third-party websites is governed by their respective privacy policies.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-heading text-base sm:text-lg font-bold text-[var(--wt-ink)]">
              5. Policy Updates &amp; Inquiries
            </h2>
            <p>
              We may update this Privacy Policy periodically as the platform evolves. For privacy or content-attribution inquiries regarding <strong className="text-[var(--wt-ink)]">worldtourism.in</strong>, please reach out through our official channels linked in the footer or via{' '}
              <a
                href="https://kalpitevolution.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--wt-teal)] font-semibold hover:underline"
              >
                kalpitevolution.com
              </a>.
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
