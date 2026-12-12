import React, { useEffect, useState } from 'react';

let _adsPromise = null;
function loadAdsConfig() {
  if (!_adsPromise) {
    _adsPromise = fetch('/api/v1/admin-ops/public/site-config', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.ads || null)
      .catch(() => null);
  }
  return _adsPromise;
}

export default function AdBanner({ slot = 'header', className = '' }) {
  const [ads, setAds] = useState(null);

  useEffect(() => {
    let active = true;
    loadAdsConfig().then((cfg) => {
      if (active && cfg) setAds(cfg);
    });
    return () => { active = false; };
  }, []);

  if (!ads) return null;
  const enabled = Boolean(ads[`${slot}Slot`]);
  const imgSrc = (ads[`${slot}ImageUrl`] || '').trim();
  if (!enabled || !imgSrc) return null;

  const targetUrl = (ads[`${slot}TargetUrl`] || '').trim();

  const imgEl = (
    <img
      src={imgSrc}
      alt="Sponsored advertisement"
      loading="lazy"
      className="w-full max-h-[140px] object-contain rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)]"
    />
  );

  return (
    <div className={`wt-container py-3 max-w-5xl mx-auto ${className}`}>
      <div className="flex flex-col items-center gap-1">
        <span className="text-[10px] uppercase tracking-widest text-[var(--wt-muted)]">Sponsored</span>
        {targetUrl ? (
          <a href={targetUrl} target="_blank" rel="noopener noreferrer sponsored" className="block w-full">
            {imgEl}
          </a>
        ) : (
          <div className="w-full">{imgEl}</div>
        )}
      </div>
    </div>
  );
}
