import React, { useState } from 'react';
import { Compass, Mail, ShieldCheck } from 'lucide-react';
import { NAV_CATEGORIES, UI_COPY } from '../../data/newsPortalData';

export default function PortalFooter({ lang, onChangeLang, onSelectSection, onOpenPrivacy, onGoHome }) {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);
  const copy = UI_COPY[lang] || UI_COPY.en;
  const year = new Date().getFullYear();

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribed(true);
    setEmail('');
  };

  return (
    <footer className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pb-10 space-y-6">
      {/* 10. Spotlighted Newsletter Slab */}
      <section aria-label={copy.newsletterTitle} className="spatial-glass rounded-3xl p-6 sm:p-9">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-2">
            <h2 className="font-editorial font-bold text-2xl sm:text-4xl text-[var(--text-primary)]">
              {copy.newsletterTitle}
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-[62ch]">
              {copy.newsletterSub}
            </p>
          </div>
          <div className="lg:col-span-5">
            {subscribed ? (
              <div className="p-4 rounded-2xl bg-[#BFE6E0]/25 border border-[#0A2E3A]/20 text-sm font-semibold text-[var(--text-primary)]">
                {copy.subscribed}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
                <label htmlFor="wt-newsletter" className="sr-only">Email</label>
                <input
                  id="wt-newsletter"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="traveler@worldtourism.in"
                  className="flex-1 min-h-[48px] px-4 rounded-xl spatial-pill text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="wt-btn min-h-[48px] px-5 rounded-xl bg-[#E8553D] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                >
                  <Mail className="w-4 h-4" />
                  <span>{copy.subscribe}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Rich News-Portal Footer */}
      <div className="spatial-glass rounded-3xl p-6 space-y-5 text-xs text-[var(--text-secondary)]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--divider)] pb-4">
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex items-center gap-2 text-[var(--text-primary)] font-editorial text-lg font-bold cursor-pointer"
          >
            <Compass className="w-5 h-5 text-[#E8553D]" />
            <span>World Tourist</span>
          </button>

          <div className="flex flex-wrap items-center gap-3">
            {NAV_CATEGORIES.slice(0, 6).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectSection?.(cat.id)}
                className="hover:text-[#E8553D] font-semibold transition-colors cursor-pointer"
              >
                {cat[lang] || cat.en}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1.5" role="group" aria-label="Footer language switcher">
            {[
              { id: 'en', label: 'EN' },
              { id: 'hi', label: 'हिन्दी' },
              { id: 'gu', label: 'ગુજરાતી' },
            ].map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => onChangeLang?.(l.id)}
                className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                  lang === l.id
                    ? 'bg-[#E8553D] text-white'
                    : 'spatial-pill text-[var(--text-secondary)]'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div>
            &copy; {year} World Tourism · Developed by{' '}
            <a
              href="https://kalpitevolution.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#E8553D] font-semibold hover:underline"
            >
              Kalpit Evolution
            </a>
          </div>

          <button
            type="button"
            onClick={onOpenPrivacy}
            className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[#E8553D] font-semibold cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-[#E8553D]" />
            <span>Privacy</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
