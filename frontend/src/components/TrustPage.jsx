import React from 'react';
import { ArrowLeft, FileText } from 'lucide-react';

const PAGES = {
  'editorial-policy': {
    title: 'Editorial Policy',
    sections: [
      {
        heading: 'Practical, Fact-Checked Travel Journalism',
        body: 'World Tourism (worldtourism.in) publishes destination guides, itineraries, seasonal travel updates, and cultural dispatches across India and the world. Articles are written in original wording using verified geographic, tourism board, and transit facts.',
      },
      {
        heading: 'Desk Bylines & Source Records',
        body: 'Dispatches are published under the World Tourism Desk byline. Underlying source records are stored internally for verification and can be requested via our Request a Source page.',
      },
    ],
  },
  corrections: {
    title: 'Corrections Policy',
    sections: [
      {
        heading: 'Keeping Travel Details Current',
        body: 'Timings, entry fees, seasonal advisories, and transit routes change. When readers or officials report an update or factual error, our desk updates the article and records the revised timestamp.',
      },
    ],
  },
  terms: {
    title: 'Terms of Use',
    sections: [
      {
        heading: 'Permitted Use',
        body: 'All destination guides and articles on worldtourism.in are provided for personal travel planning and informational reading. Automated scraping or republishing without authorization is prohibited.',
      },
    ],
  },
  disclaimer: {
    title: 'Disclaimer',
    sections: [
      {
        heading: 'Travel & Pricing Advisories',
        body: 'Travel timings, ticket prices, weather notes, and visa details on worldtourism.in are provided for general planning purposes. Always verify critical bookings and local advisories with official authorities before travelling.',
      },
    ],
  },
  grievance: {
    title: 'Grievance Officer',
    sections: [
      {
        heading: 'Grievance Redressal (India IT Rules)',
        body: 'For content grievances or compliance inquiries regarding worldtourism.in, contact grievance@kalpitevolution.com. Complaints are acknowledged within 24 hours and resolved within 15 days.',
      },
    ],
  },
  credits: {
    title: 'Image Credits',
    sections: [
      {
        heading: 'Licensed Photography & Media',
        body: 'Images from Pixabay and Pexels under their licences. All media assets are stored locally and served with proper attribution records.',
      },
    ],
  },
};

export default function TrustPage({ pageKey = 'editorial-policy', onBack }) {
  const page = PAGES[pageKey] || PAGES['editorial-policy'];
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

      <article className="rounded-2xl border border-[var(--wt-line)] bg-[var(--wt-surface)] p-6 sm:p-10 shadow-sm space-y-6">
        <header className="flex items-start gap-4 border-b border-[var(--wt-line)] pb-5">
          <span className="w-11 h-11 rounded-xl bg-[var(--wt-teal)]/10 text-[var(--wt-teal)] flex items-center justify-center shrink-0">
            <FileText className="w-5 h-5" />
          </span>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--wt-teal)]">World Tourism · worldtourism.in</p>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold text-[var(--wt-ink)] mt-1">{page.title}</h1>
          </div>
        </header>

        <div className="space-y-5 text-sm text-[var(--wt-muted)] leading-relaxed">
          {page.sections.map((sec) => (
            <section key={sec.heading} className="space-y-1.5">
              <h2 className="font-heading text-base sm:text-lg font-bold text-[var(--wt-ink)]">{sec.heading}</h2>
              <p>{sec.body}</p>
            </section>
          ))}
        </div>
      </article>
    </div>
  );
}
