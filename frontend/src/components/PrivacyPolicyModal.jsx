import React, { useEffect } from 'react';
import { X, ShieldCheck } from 'lucide-react';

export default function PrivacyPolicyModal({ isOpen, onClose }) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-policy-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] bg-white rounded-2xl border border-[#E5E7EB] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#FAF9F6] border-b border-[#E5E7EB] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#0D9488]/10 text-[#0D9488] flex items-center justify-center">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <div>
              <h2
                id="privacy-policy-title"
                className="font-editorial text-xl font-bold text-[#1C1917]"
              >
                Privacy Policy
              </h2>
              <p className="text-xs text-[var(--wt-muted)]">World Tourism • worldtourism.in</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Privacy Policy"
            className="w-8 h-8 rounded-full border border-[#E5E7EB] bg-white text-[#57534E] hover:text-[#1C1917] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-sm text-[#44403C] leading-relaxed">
          <p className="text-xs text-[#57534E]">Effective Date: December 1, 2026</p>

          <section className="space-y-1.5">
            <h3 className="font-semibold text-[#1C1917]">1. Public Browsing &amp; No Tracking Profiles</h3>
            <p>
              World Tourism (<strong>worldtourism.in</strong>) provides free public access to global travel guides and destination journalism. Readers can browse, search, and read all published articles without creating an account or submitting personal data.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-semibold text-[#1C1917]">2. Local Bookmarks &amp; Essential Cookies</h3>
            <p>
              Saved articles in your <strong>Saved</strong> reading list are stored locally in your browser&apos;s <code>localStorage</code> and are never uploaded to our servers. Administrative authentication routes (<code>/admin</code>) use strict session tokens and <code>HttpOnly</code> security cookies only for authorized site administrators.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-semibold text-[#1C1917]">3. Server Logs &amp; Security Telemetry</h3>
            <p>
              Our web servers and edge proxy may temporarily process standard technical request metadata (such as IP address, user-agent, and request timestamps) solely for performance caching, DDoS mitigation, and service reliability.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-semibold text-[#1C1917]">4. External Links, Citations &amp; Media</h3>
            <p>
              Travel dispatches include citations and outbound links to verified cultural institutions, tourism boards, Wikimedia Commons media credits, and social media channels (YouTube, Instagram, Facebook, and X). Visiting third-party websites is governed by their respective privacy policies.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="font-semibold text-[#1C1917]">5. Policy Updates &amp; Inquiries</h3>
            <p>
              We may update this Privacy Policy periodically as the platform evolves. For privacy or content-attribution inquiries regarding <strong>worldtourism.in</strong>, please reach out through our official channels linked in the footer.
            </p>
          </section>
        </div>

        <div className="px-6 py-4 bg-[#FAF9F6] border-t border-[#E5E7EB] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
