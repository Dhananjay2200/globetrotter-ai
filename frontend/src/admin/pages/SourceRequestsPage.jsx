import React, { useState } from 'react';
import { CheckCircle2, Mail, XCircle } from 'lucide-react';
import { adminMockService } from '../api/adminMockService';

export default function SourceRequestsPage() {
  const [requests, setRequests] = useState(() => adminMockService.getSourceRequests());
  const [selectedId, setSelectedId] = useState(requests[0]?.id || null);
  const [notice, setNotice] = useState('');

  const active = requests.find((r) => r.id === selectedId) || requests[0];

  const updateStatus = (id, status, msg) => {
    const next = requests.map((r) => (r.id === id ? { ...r, status } : r));
    setRequests(next);
    adminMockService.saveSourceRequests(next);
    setNotice(msg);
    setTimeout(() => setNotice(''), 3000);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-heading text-2xl font-bold">Source Requests</h1>
        <p className="text-xs text-[var(--wt-muted)]">Reader requests for internal article sources (compliance workflow)</p>
      </div>

      {notice && (
        <div className="rounded-[14px] border border-[var(--wt-teal)]/30 bg-[var(--wt-mist)]/50 px-4 py-2.5 text-xs font-semibold">
          {notice}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] divide-y divide-[var(--wt-line)]">
          {requests.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setSelectedId(r.id)}
              className={`w-full p-4 text-left text-xs space-y-1 cursor-pointer ${
                active?.id === r.id ? 'bg-[var(--wt-mist)]/40' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-[var(--wt-teal)]">{r.articleCode}</span>
                <span className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase bg-[var(--wt-page)]">{r.status}</span>
              </div>
              <p className="font-semibold truncate">{r.articleTitle}</p>
              <p className="text-[var(--wt-muted)]">{r.requesterName} · {r.email}</p>
            </button>
          ))}
        </div>

        {active && (
          <div className="lg:col-span-2 rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-6 space-y-4 text-xs">
            <div>
              <span className="font-mono font-bold text-[var(--wt-teal)]">{active.articleCode}</span>
              <h2 className="font-heading text-lg font-bold mt-1">{active.articleTitle}</h2>
              <p className="text-[var(--wt-muted)] mt-1">
                From: <strong>{active.requesterName}</strong> ({active.email})
              </p>
              <p className="mt-2 rounded-xl bg-[var(--wt-page)] p-3">{active.reason}</p>
            </div>

            <div>
              <p className="font-bold mb-2">Stored Internal Sources ({active.sources.length})</p>
              <ul className="space-y-1.5">
                {active.sources.map((s, i) => (
                  <li key={i} className="rounded-xl border border-[var(--wt-line)] p-2.5">
                    <span className="font-semibold">{s.publisher}:</span> {s.title} — <span className="text-[var(--wt-teal)]">{s.url}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => updateStatus(active.id, 'sent', `Sources emailed to ${active.email}.`)}
                className="h-10 rounded-full bg-[var(--wt-teal)] px-5 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Mail className="w-4 h-4" /> Send sources by email
              </button>
              <button
                type="button"
                onClick={() => {
                  const reason = window.prompt('Rejection reason:');
                  if (reason !== null) updateStatus(active.id, 'rejected', `Request rejected: ${reason || 'N/A'}`);
                }}
                className="h-10 rounded-full bg-red-600 px-5 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <XCircle className="w-4 h-4" /> Reject with reason
              </button>
              {active.status === 'sent' && (
                <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                  <CheckCircle2 className="w-4 h-4" /> Sent
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
