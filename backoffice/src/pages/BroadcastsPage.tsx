import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellRing, CheckCircle2, Edit3, RefreshCw, Send, Trash2, Users } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { getApiErrorMessage } from '../api/client';
import { AvatarBadge, EmptyState, LoadingState, PaginationBar } from '../components/ui';
import type { AdminBroadcastItem, BroadcastSegment } from '../types/admin';

const SEGMENT_LABELS: Record<BroadcastSegment, string> = {
  all: 'All Active Riders',
  active_7d: 'Active (Last 7 Days)',
  flagged: 'Flagged Accounts',
};

const SEGMENT_STYLES: Record<BroadcastSegment, string> = {
  all: 'bg-emeraldBrand-light text-emeraldBrand-dark ring-emeraldBrand/20',
  active_7d: 'bg-blue-50 text-blue-700 ring-blue-200',
  flagged: 'bg-amber-50 text-amber-800 ring-amber-200',
};

export const BroadcastsPage: React.FC = () => {
  const queryClient = useQueryClient();

  const [segment, setSegment] = useState<BroadcastSegment>('all');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [page, setPage] = useState(1);

  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [editing, setEditing] = useState<AdminBroadcastItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editBody, setEditBody] = useState('');

  const [deleting, setDeleting] = useState<AdminBroadcastItem | null>(null);

  const broadcastsQuery = useQuery({
    queryKey: ['admin-broadcasts', page],
    queryFn: () => adminApi.listBroadcasts({ page, limit: 20 }),
  });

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
      setPage(1);
      void queryClient.invalidateQueries({ queryKey: ['admin-broadcasts'] });
    },
    onError: (err) => {
      setResultMsg(null);
      setErrorMsg(getApiErrorMessage(err));
    },
  });

  const updateMutation = useMutation({
    mutationFn: (payload: { id: string; title: string; body: string }) =>
      adminApi.updateBroadcast(payload.id, { title: payload.title, body: payload.body }),
    onSuccess: () => {
      setEditing(null);
      setResultMsg('Broadcast updated across all recipient notification inboxes.');
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-broadcasts'] });
    },
    onError: (err) => {
      setErrorMsg(getApiErrorMessage(err));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => adminApi.deleteBroadcast(id),
    onSuccess: () => {
      setDeleting(null);
      setResultMsg('Broadcast deleted and removed from rider notification inboxes.');
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-broadcasts'] });
    },
    onError: (err) => {
      setErrorMsg(getApiErrorMessage(err));
    },
  });

  const openEditModal = (item: AdminBroadcastItem) => {
    setEditing(item);
    setEditTitle(item.title);
    setEditBody(item.body);
    setErrorMsg(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMutation.mutate();
  };

  const totalPages = broadcastsQuery.data
    ? Math.max(1, Math.ceil(broadcastsQuery.data.total / 20))
    : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Broadcast Announcements
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Send, review, edit, or delete real-time announcements delivered to rider notification
            inboxes
          </p>
        </div>

        <button
          type="button"
          onClick={() => void broadcastsQuery.refetch()}
          disabled={broadcastsQuery.isFetching}
          className="bo-btn-secondary self-start sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${broadcastsQuery.isFetching ? 'animate-spin' : ''}`} />
          Refresh
        </button>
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

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Compose Form */}
        <form onSubmit={handleSubmit} className="bo-card h-fit space-y-5 p-6 lg:col-span-5">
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
              onChange={(e) => setSegment(e.target.value as BroadcastSegment)}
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
            className="bo-btn-primary w-full"
          >
            <Send className="h-4 w-4" />
            {sendMutation.isPending ? 'Sending...' : 'Send Broadcast'}
          </button>
        </form>

        {/* Broadcast History List */}
        <div className="lg:col-span-7">
          {broadcastsQuery.isLoading ? (
            <LoadingState label="Loading broadcast history..." />
          ) : (
            <div className="bo-card overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Sent Broadcasts</h2>
                  <p className="text-xs text-slate-500">
                    Editing or deleting updates all delivered rider notification records
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  {broadcastsQuery.data?.total ?? 0} total
                </span>
              </div>

              {(broadcastsQuery.data?.items.length ?? 0) === 0 ? (
                <div className="px-6 py-6">
                  <EmptyState
                    icon={BellRing}
                    title="No broadcasts sent yet"
                    subtitle="Announcements you send from the form will appear here for editing or removal."
                  />
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {broadcastsQuery.data?.items.map((item) => {
                    const wasEdited =
                      new Date(item.updatedAt).getTime() - new Date(item.createdAt).getTime() > 2000;
                    return (
                      <div
                        key={item.id}
                        className="space-y-3 p-5 transition-colors hover:bg-slate-50/70"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                              <span
                                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                                  SEGMENT_STYLES[item.segment] ??
                                  'bg-slate-100 text-slate-700 ring-slate-200'
                                }`}
                              >
                                {SEGMENT_LABELS[item.segment] ?? item.segment}
                              </span>
                              {wasEdited && (
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                                  Edited
                                </span>
                              )}
                            </div>
                            <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-600">
                              {item.body}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleting(item)}
                              className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                          <div className="flex items-center gap-2">
                            <AvatarBadge
                              name={item.createdBy?.fullName ?? 'Admin'}
                              size="sm"
                              tone="slate"
                            />
                            <span>
                              Sent by{' '}
                              <strong className="font-semibold text-slate-700">
                                {item.createdBy?.fullName ?? 'Admin'}
                              </strong>
                            </span>
                            <span>·</span>
                            <span>{new Date(item.createdAt).toLocaleString()}</span>
                          </div>
                          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
                            <Users className="h-3.5 w-3.5 text-emeraldBrand" />
                            {item.recipientCount} recipients
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <PaginationBar
                page={page}
                totalPages={totalPages}
                totalItems={broadcastsQuery.data?.total ?? 0}
                onPrev={() => setPage((p) => p - 1)}
                onNext={() => setPage((p) => p + 1)}
              />
            </div>
          )}
        </div>
      </div>

      {/* Edit Broadcast Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMutation.mutate({
                id: editing.id,
                title: editTitle.trim(),
                body: editBody.trim(),
              });
            }}
            className="w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div>
              <h2 className="text-lg font-bold text-slate-900">Edit Broadcast</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Updates the title and message in all {editing.recipientCount} rider notification
                inboxes.
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
                Title
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="bo-input"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Message
                </label>
                <span className="text-xs text-slate-400">{editBody.length}/500</span>
              </div>
              <textarea
                rows={4}
                required
                maxLength={500}
                value={editBody}
                onChange={(e) => setEditBody(e.target.value)}
                className="bo-input"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="bo-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updateMutation.isPending || !editTitle.trim() || !editBody.trim()}
                className="bo-btn-primary"
              >
                {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Broadcast Modal */}
      {deleting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-slate-900">Delete Broadcast?</h2>
            <p className="mt-1.5 text-sm text-slate-500">
              This removes <strong className="text-slate-800">{deleting.title}</strong> from
              backoffice history and deletes the notification from all {deleting.recipientCount}{' '}
              rider inboxes.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleting(null)}
                className="bo-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deleting.id)}
                className="bo-btn-danger"
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Delete Broadcast'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
