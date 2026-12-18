import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, ExternalLink, Mail, Plus, RefreshCw, XCircle } from 'lucide-react';

function getToken() {
  try {
    return localStorage.getItem('globetrotter_admin_token') || '';
  } catch {
    return '';
  }
}

const STATUS_STYLE = {
  sent: 'bg-emerald-500/15 text-emerald-700',
  pending: 'bg-amber-500/15 text-amber-700',
  rejected: 'bg-rose-500/15 text-rose-700',
};

export default function SourceRequestsPage({ articles = [] }) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);

  const [articleId, setArticleId] = useState('');
  const [requesterName, setRequesterName] = useState('');
  const [requesterEmail, setRequesterEmail] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');

  const getHeaders = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` });

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v1/admin-ops/source-requests', { headers: getHeaders() });
      if (res.ok) {
        const data = await res.json();
        setRequests(data.requests || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const openRequest = (req) => {
    setSelected(req);
    setEmailTo(req.requester_email || '');
    setEmailSubject(`Research sources: ${req.article_title || 'World Tourism Article'}`);
    const srcLines = (req.stored_sources || []).map((s) => `- ${s.label}: ${s.value}`).join('\n');
    setEmailBody(
      `Hello ${req.requester_name || 'Reader'},\n\nThank you for contacting World Tourism. Below are the research sources for "${req.article_title || req.url || 'the requested article'}":\n\n${srcLines}\n\nRegards,\nWorld Tourism Editorial Team`
    );
    setRejectReason(req.rejection_reason || '');
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/v1/admin-ops/source-requests', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          requester_name: requesterName,
          requester_email: requesterEmail,
          article_id: articleId ? Number(articleId) : null,
          url,
          notes,
        }),
      });
      if (res.ok) {
        setRequesterName('');
        setRequesterEmail('');
        setArticleId('');
        setUrl('');
        setNotes('');
        setToast('Source request added to inbox.');
        await loadRequests();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSendEmail = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/admin-ops/source-requests/${selected.id}/send-email`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ recipient_email: emailTo, subject: emailSubject, body: emailBody }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.emailed) {
        setToast(data.note || 'Source email accepted by the mail server.');
        setSelected(null);
        await loadRequests();
      } else {
        setToast(data.detail || data.note || 'Could not send email.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async () => {
    if (!selected || !rejectReason.trim()) {
      setToast('Please enter a rejection reason.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/admin-ops/source-requests/${selected.id}/reject`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ reason: rejectReason.trim() }),
      });
      if (res.ok) {
        const result = await res.json();
        setToast(result.emailed ? 'Rejection emailed.' : 'Rejected. Email was not delivered.');
        setSelected(null);
        await loadRequests();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-bold">Source Requests Inbox</h1>
          <p className="text-xs text-[var(--wt-muted)]">Inspect article research sources, send sources by email (Owner/Editor), or reject with reason.</p>
        </div>
        <button type="button" onClick={loadRequests} className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] border border-[var(--wt-line)] bg-[var(--wt-surface)] text-xs font-semibold cursor-pointer">
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {toast && <div className="rounded-[10px] border border-[var(--wt-teal)]/40 bg-[var(--wt-mist)] px-4 py-2.5 text-xs font-semibold text-[var(--wt-ink)]">{toast}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleCreate} className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-5 space-y-3.5 h-fit shadow-[var(--wt-shadow)]">
          <h2 className="text-sm font-bold flex items-center gap-2"><Plus className="w-4 h-4 text-[var(--wt-teal)]" /> Log Source Request</h2>
          <select value={articleId} onChange={(e) => setArticleId(e.target.value)} className="w-full h-10 px-3 rounded-[10px] border border-[var(--wt-line)] bg-[var(--wt-page)] text-xs outline-none">
            <option value="">Select article (optional)</option>
            {articles.slice(0, 60).map((a) => (
              <option key={a.id} value={a.id}>{a.title?.slice(0, 70)}</option>
            ))}
          </select>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input type="text" value={requesterName} onChange={(e) => setRequesterName(e.target.value)} placeholder="Requester name" className="w-full h-10 px-3 rounded-[10px] border border-[var(--wt-line)] bg-[var(--wt-page)] text-xs outline-none" />
            <input type="email" value={requesterEmail} onChange={(e) => setRequesterEmail(e.target.value)} placeholder="Requester email" className="w-full h-10 px-3 rounded-[10px] border border-[var(--wt-line)] bg-[var(--wt-page)] text-xs outline-none" />
          </div>
          <input type="text" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Article or source URL" className="w-full h-10 px-3 rounded-[10px] border border-[var(--wt-line)] bg-[var(--wt-page)] text-xs outline-none" />
          <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Request details..." className="w-full p-3 rounded-[10px] border border-[var(--wt-line)] bg-[var(--wt-page)] text-xs outline-none resize-none" />
          <button type="submit" disabled={busy} className="w-full h-10 rounded-[10px] bg-[var(--wt-teal)] text-white text-xs font-bold cursor-pointer">Add to Inbox</button>
        </form>

        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] overflow-hidden shadow-[var(--wt-shadow)]">
            {loading ? (
              <p className="p-6 text-xs text-[var(--wt-muted)]">Loading source requests...</p>
            ) : requests.length === 0 ? (
              <p className="p-6 text-xs text-[var(--wt-muted)]">No source requests in the inbox yet.</p>
            ) : (
              <div className="divide-y divide-[var(--wt-line)]">
                {requests.map((r) => (
                  <button key={r.id} type="button" onClick={() => openRequest(r)} className="w-full text-left p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-black/5 transition-colors cursor-pointer">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate">{r.article_id && `WT-${r.article_id} - `}{r.article_title || r.url || `Request #${r.id}`}</p>
                      <p className="text-xs text-[var(--wt-muted)] mt-0.5 truncate">{r.requester_name || 'Reader'} {r.requester_email ? `(${r.requester_email})` : ''} · {r.notes || 'Source inquiry'}</p>
                    </div>
                    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold capitalize ${STATUS_STYLE[r.missing_sent_sources ? 'pending' : r.status] || STATUS_STYLE.pending}`}>
                      {!r.missing_sent_sources && r.status === 'sent' ? <CheckCircle2 className="w-3 h-3" /> : r.status === 'rejected' ? <XCircle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      {r.missing_sent_sources ? 'Needs sources' : r.status}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {selected && (
            <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-5 space-y-4 shadow-[var(--wt-shadow)]">
              <div className="flex items-start justify-between gap-3 border-b border-[var(--wt-line)] pb-3">
                <div>
                  <h3 className="text-sm font-bold">{selected.article_title || selected.url || `Request #${selected.id}`}</h3>
                  <p className="text-xs text-[var(--wt-muted)] mt-0.5">From: {selected.requester_name || 'Reader'} ({selected.requester_email || 'No email'})</p>
                </div>
                <button type="button" onClick={() => setSelected(null)} className="text-xs text-[var(--wt-muted)] cursor-pointer">Close</button>
              </div>

              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--wt-teal)]">Stored Article Sources</p>
                {(selected.stored_sources || []).length > 0 ? (
                  selected.stored_sources.map((s, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2 text-xs px-3 py-2 rounded-[8px] border border-[var(--wt-line)] bg-[var(--wt-page)]">
                      <span className="font-semibold">{s.label}:</span>
                      <span className="truncate flex-1 text-[var(--wt-muted)]">{s.value}</span>
                      {String(s.value).startsWith('http') && (
                        <a href={s.value} target="_blank" rel="noopener noreferrer" className="text-[var(--wt-teal)]"><ExternalLink className="w-3.5 h-3.5" /></a>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-[var(--wt-muted)]">No external sources found. Add a checked research URL to the email before sending.</p>
                )}
              </div>

              <div className="space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--wt-muted)]">Send Sources by Email (Owner / Editor)</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input type="email" value={emailTo} onChange={(e) => setEmailTo(e.target.value)} placeholder="Recipient email" className="h-10 px-3 rounded-[10px] border border-[var(--wt-line)] bg-[var(--wt-page)] text-xs outline-none" />
                  <input type="text" value={emailSubject} onChange={(e) => setEmailSubject(e.target.value)} placeholder="Subject" className="h-10 px-3 rounded-[10px] border border-[var(--wt-line)] bg-[var(--wt-page)] text-xs outline-none" />
                </div>
                {selected.missing_sent_sources && <p className="text-xs text-amber-600">The previous email contained no external sources. Review the links and resend.</p>}
                <textarea rows={8} value={emailBody} onChange={(e) => setEmailBody(e.target.value)} className="w-full p-3 rounded-[10px] border border-[var(--wt-line)] bg-[var(--wt-page)] text-xs outline-none" />
                <button type="button" disabled={busy || !/https?:\/\/[^\s]+/i.test(emailBody)} onClick={handleSendEmail} className="disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-2 px-4 h-10 rounded-[10px] bg-[var(--wt-teal)] text-white text-xs font-bold cursor-pointer">
                  <Mail className="w-3.5 h-3.5" /> Send Sources by Email
                </button>
              </div>

              <div className="border-t border-[var(--wt-line)] pt-3 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-rose-600">Reject with Reason</p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input type="text" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Reason for rejecting request..." className="flex-1 h-10 px-3 rounded-[10px] border border-[var(--wt-line)] bg-[var(--wt-page)] text-xs outline-none" />
                  <button type="button" disabled={busy} onClick={handleReject} className="px-4 h-10 rounded-[10px] bg-rose-600 text-white text-xs font-bold cursor-pointer">Reject</button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
