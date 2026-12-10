import React, { useState } from 'react';
import { ShieldCheck, UserPlus } from 'lucide-react';
import { adminMockService } from '../api/adminMockService';

export default function UsersPage() {
  const [users, setUsers] = useState(() => adminMockService.getUsers());
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Editor');

  const handleInvite = (e) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    const next = [
      ...users,
      {
        id: `u-${Date.now()}`,
        name: name.trim(),
        email: email.trim(),
        role,
        totpEnabled: role !== 'Viewer',
        lastLogin: 'Invited (Pending)',
      },
    ];
    setUsers(next);
    adminMockService.saveUsers(next);
    setName('');
    setEmail('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-bold">Users & Access</h1>
        <p className="text-xs text-[var(--wt-muted)]">Invite team members, assign Owner/Editor/Viewer roles, and enforce TOTP for Owner/Editor</p>
      </div>

      <form onSubmit={handleInvite} className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] p-4 flex flex-wrap gap-3 text-xs">
        <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className="h-10 flex-1 min-w-[160px] rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-3" />
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" className="h-10 flex-1 min-w-[200px] rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-3" />
        <select value={role} onChange={(e) => setRole(e.target.value)} className="h-10 rounded-xl border border-[var(--wt-line)] bg-[var(--wt-page)] px-3">
          <option value="Owner">Owner</option>
          <option value="Editor">Editor</option>
          <option value="Viewer">Viewer</option>
        </select>
        <button type="submit" className="h-10 rounded-xl bg-[var(--wt-teal)] px-4 font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer">
          <UserPlus className="w-4 h-4" /> Invite
        </button>
      </form>

      <div className="rounded-[14px] border border-[var(--wt-line)] bg-[var(--wt-surface)] shadow-[var(--wt-shadow)] overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-[var(--wt-line)] text-left text-[var(--wt-muted)] bg-[var(--wt-page)]/60">
              <th className="p-3">User</th>
              <th className="p-3">Role</th>
              <th className="p-3">2FA (TOTP)</th>
              <th className="p-3">Login History</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--wt-line)]">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="p-3">
                  <p className="font-semibold">{u.name}</p>
                  <p className="text-[var(--wt-muted)]">{u.email}</p>
                </td>
                <td className="p-3">
                  <select
                    value={u.role}
                    onChange={(e) => {
                      const next = users.map((x) => (x.id === u.id ? { ...x, role: e.target.value } : x));
                      setUsers(next);
                      adminMockService.saveUsers(next);
                    }}
                    className="rounded-lg border border-[var(--wt-line)] bg-[var(--wt-page)] px-2 py-1"
                  >
                    <option value="Owner">Owner</option>
                    <option value="Editor">Editor</option>
                    <option value="Viewer">Viewer</option>
                  </select>
                </td>
                <td className="p-3">
                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${u.totpEnabled || u.role !== 'Viewer' ? 'bg-emerald-500/15 text-emerald-700' : 'bg-[var(--wt-page)] text-[var(--wt-muted)]'}`}>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {u.role !== 'Viewer' ? 'Required (On)' : u.totpEnabled ? 'Enabled' : 'Optional'}
                  </span>
                </td>
                <td className="p-3 text-[var(--wt-muted)]">{u.lastLogin}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
