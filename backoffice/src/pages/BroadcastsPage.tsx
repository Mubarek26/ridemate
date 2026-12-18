import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { BellRing, CheckCircle2, Send } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { getApiErrorMessage } from '../api/client';

type Segment = 'all' | 'active_7d' | 'flagged';

export const BroadcastsPage: React.FC = () => {
  const [segment, setSegment] = useState<Segment>('all');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sendMutation = useMutation({
    mutationFn: () =>
      adminApi.broadcastNotification({
        segment,
        title: title.trim(),
        body: body.trim(),
      }),
    onSuccess: (res) => {
      setResultMsg(`Broadcast delivered to ${res.recipientCount} riders in real time.`);
      setErrorMsg(null);
      setTitle('');
      setBody('');
    },
    onError: (err) => {
      setResultMsg(null);
      setErrorMsg(getApiErrorMessage(err));
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMutation.mutate();
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Broadcast Announcements
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Push real-time in-app notifications via Socket.IO and the rider notification inbox
        </p>
      </div>

      {resultMsg && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{resultMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bo-card space-y-5 p-6">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emeraldBrand-light text-emeraldBrand">
            <BellRing className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Compose Announcement</h2>
            <p className="text-xs text-slate-500">Delivered immediately to matching riders</p>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-slate-700">
            Target Audience Segment
          </label>
          <select
            value={segment}
            onChange={(e) => setSegment(e.target.value as Segment)}
            className="bo-input"
          >
            <option value="all">All Active (Unbanned) Riders</option>
            <option value="active_7d">Recently Active Riders (Last 7 Days)</option>
            <option value="flagged">Flagged Accounts Only (Policy Reminder)</option>
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-semibold text-slate-700">Title</label>
          <input
            type="text"
            required
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Meskel Square Pickup Advisory"
            className="bo-input"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="block text-sm font-semibold text-slate-700">Message</label>
            <span className="text-xs text-slate-400">{body.length}/500</span>
          </div>
          <textarea
            rows={4}
            required
            maxLength={500}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write the message riders will see in their notification feed..."
            className="bo-input"
          />
        </div>

        <button
          type="submit"
          disabled={sendMutation.isPending}
          className="bo-btn-primary"
        >
          <Send className="h-4 w-4" />
          {sendMutation.isPending ? 'Sending...' : 'Send Broadcast'}
        </button>
      </form>
    </div>
  );
};
