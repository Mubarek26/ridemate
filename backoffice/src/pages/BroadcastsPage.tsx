import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { BellRing, Send } from 'lucide-react';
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
        <h1 className="text-2xl font-bold text-slate-900">Broadcast Announcements</h1>
        <p className="text-sm text-slate-500">
          Push real-time in-app notifications via Socket.IO and notification inbox
        </p>
      </div>

      {resultMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          {resultMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <BellRing className="h-4 w-4 text-emeraldBrand" />
          Compose Announcement
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            Target Audience Segment
          </label>
          <select
            value={segment}
            onChange={(e) => setSegment(e.target.value as Segment)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value="all">All Active (Unbanned) Riders</option>
            <option value="active_7d">Recently Active Riders (Last 7 Days)</option>
            <option value="flagged">Flagged Accounts Only (Policy Reminder)</option>
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">Title</label>
          <input
            type="text"
            required
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Meskel Square Pickup Advisory"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">Message</label>
          <textarea
            rows={4}
            required
            maxLength={500}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write the message riders will see in their notification feed..."
            className="w-full rounded-lg border border-slate-300 p-3 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={sendMutation.isPending}
          className="inline-flex items-center gap-2 rounded-lg bg-emeraldBrand px-5 py-2.5 text-sm font-semibold text-white hover:bg-emeraldBrand-dark disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
          {sendMutation.isPending ? 'Sending...' : 'Send Broadcast'}
        </button>
      </form>
    </div>
  );
};
