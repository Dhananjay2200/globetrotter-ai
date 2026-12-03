import React from 'react';
import { Compass, ShieldCheck } from 'lucide-react';

const SOCIAL_LINKS = [
  {
    name: 'YouTube',
    href: import.meta.env.VITE_YOUTUBE_URL || 'https://www.youtube.com',
    hoverClass: 'hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50',
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
      </svg>
    ),
  },
  {
    name: 'Instagram',
    href: import.meta.env.VITE_INSTAGRAM_URL || 'https://www.instagram.com',
    hoverClass: 'hover:text-pink-600 hover:border-pink-200 hover:bg-pink-50',
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
      </svg>
    ),
  },
  {
    name: 'Facebook',
    href: import.meta.env.VITE_FACEBOOK_URL || 'https://www.facebook.com',
    hoverClass: 'hover:text-blue-600 hover:border-blue-200 hover:bg-blue-50',
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
      </svg>
    ),
  },
  {
    name: 'X (Twitter)',
    href: import.meta.env.VITE_X_URL || 'https://x.com',
    hoverClass: 'hover:text-[#1C1917] hover:border-stone-400 hover:bg-stone-100',
    icon: (
      <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
      </svg>
    ),
  },
];

export default function Footer({ onOpenPrivacy, onGoHome }) {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="px-3 sm:px-6 lg:px-8 pb-6 mt-14">
      <div className="max-w-7xl mx-auto spatial-glass rounded-3xl px-6 sm:px-8 py-10">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8 pb-8 border-b border-[var(--divider)]">
          {/* Brand */}
          <div className="max-w-md">
            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex items-center gap-2.5 text-left group cursor-pointer"
            >
              <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#6A3483] to-[#4A2160] text-[#F2B84B] flex items-center justify-center shadow-sm">
                <Compass className="w-4 h-4" />
              </span>
              <span className="font-editorial text-xl font-bold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                World Tourist
              </span>
            </button>
            <p className="mt-2.5 text-sm text-[var(--text-secondary)] leading-relaxed">
              Global Destination Journalism &amp; Cultural Travel Guides — researched dispatches, heritage itineraries, and landscape guides from every region.
            </p>
          </div>

          {/* Social Links */}
          <div className="flex flex-col sm:items-end gap-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Follow World Tourist
            </span>
            <div className="flex items-center gap-2.5">
              {SOCIAL_LINKS.map((item) => (
                <a
                  key={item.name}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`World Tourist on ${item.name}`}
                  title={item.name}
                  className={`w-10 h-10 rounded-full spatial-pill text-[var(--text-secondary)] flex items-center justify-center transition-all ${item.hoverClass}`}
                >
                  {item.icon}
                </a>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom Copyright & Privacy Row */}
        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[var(--text-secondary)]">
          <span>
            &copy; {currentYear} World Tourist (worldtourism.in). All rights reserved.
          </span>

          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#F2B84B]" />
              <span>Privacy Policy</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
