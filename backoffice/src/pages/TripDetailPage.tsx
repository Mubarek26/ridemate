import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Car, MessageSquare, Users } from 'lucide-react';
import { adminApi } from '../api/adminApi';
import { getApiErrorMessage } from '../api/client';
import { OsmMap } from '../components/OsmMap';
import { loadAuthState } from '../store/authStore';

export const TripDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { admin } = loadAuthState();
  const canModerate = admin?.role === 'super_admin' || admin?.role === 'moderator';

  const [cancelReason, setCancelReason] = useState('');
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const tripQuery = useQuery({
    queryKey: ['admin-trip', id],
    queryFn: () => adminApi.getTripDetail(id!),
    enabled: Boolean(id),
  });

  const cancelMutation = useMutation({
    mutationFn: (reason: string) => adminApi.forceCancelTrip(id!, reason),
    onSuccess: () => {
      setShowCancelModal(false);
      setCancelReason('');
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-trip', id] });
      void queryClient.invalidateQueries({ queryKey: ['admin-trips'] });
    },
    onError: (err) => setActionError(getApiErrorMessage(err)),
  });

  if (tripQuery.isLoading) {
    return <div className="py-12 text-center text-sm text-slate-500">Loading trip details...</div>;
  }

  if (tripQuery.isError || !tripQuery.data) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {getApiErrorMessage(tripQuery.error)}
      </div>
    );
  }

  const trip = tripQuery.data;
  const canForceCancel =
    canModerate && trip.status !== 'completed' && trip.status !== 'cancelled';

  return (
    <div className="space-y-6">
      <Link
        to="/trips"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-emeraldBrand hover:underline"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Trips
      </Link>

      {actionError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {actionError}
        </div>
      )}

      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold text-slate-900">
              {trip.pickupLabel} → {trip.destLabel}
            </h1>
            <span className="rounded-full bg-emeraldBrand-light px-2.5 py-0.5 text-xs font-semibold capitalize text-emeraldBrand-dark">
              {trip.status}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Departure: {new Date(trip.departAt).toLocaleString()} · Seats: {trip.seatsTaken}/
            {trip.seatsTotal} · Creator:{' '}
            <Link to={`/users/${trip.creator.id}`} className="font-medium text-emeraldBrand hover:underline">
              {trip.creator.fullName ?? trip.creator.phone}
            </Link>
          </p>
        </div>

        {canForceCancel && (
          <button
            type="button"
            onClick={() => setShowCancelModal(true)}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
          >
            Force Cancel Trip
          </button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900">
            <Car className="h-4 w-4 text-emeraldBrand" /> Route & Booked Vehicle
          </h2>
          <OsmMap
            route={{
              pickupLat: trip.pickupLat,
              pickupLng: trip.pickupLng,
              pickupLabel: trip.pickupLabel,
              destLat: trip.destLat,
              destLng: trip.destLng,
              destLabel: trip.destLabel,
            }}
            heightClassName="h-64"
          />
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Ride App</dt>
              <dd className="font-medium text-slate-800">{trip.rideApp ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Plate Number</dt>
              <dd className="font-medium text-slate-800">{trip.plateNumber ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Vehicle</dt>
              <dd className="font-medium text-slate-800">
                {trip.carColor || trip.carModel ? `${trip.carColor ?? ''} ${trip.carModel ?? ''}`.trim() : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Final / Estimated Fare</dt>
              <dd className="font-medium text-slate-800">
                {trip.finalFareEtb ?? trip.estimatedFareEtb ?? '—'} ETB
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900">
            <Users className="h-4 w-4 text-emeraldBrand" /> Passengers & Fare Splits ({trip.members.length})
          </h2>
          <div className="divide-y divide-slate-100">
            {trip.members.map((m) => (
              <div key={m.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <Link
                    to={`/users/${m.user.id}`}
                    className="font-medium text-emeraldBrand hover:underline"
                  >
                    {m.user.fullName ?? m.user.phone}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {m.user.phone} · Status: {m.status}
                  </p>
                </div>
                <div className="text-right text-xs">
                  <p className="font-semibold text-slate-800">
                    {m.shareEtb !== null ? `${m.shareEtb} ETB` : 'Pending split'}
                  </p>
                  <p className="text-slate-500">
                    {m.paymentStatus}
                    {m.paymentMethod ? ` (${m.paymentMethod})` : ''}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-slate-900">
          <MessageSquare className="h-4 w-4 text-emeraldBrand" /> Read-Only Chat Transcript ({trip.messages.length})
        </h2>
        {trip.messages.length === 0 ? (
          <p className="text-sm text-slate-400">No chat messages exchanged in this trip.</p>
        ) : (
          <div className="max-h-80 space-y-2.5 overflow-y-auto pr-2">
            {trip.messages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-lg px-3.5 py-2.5 text-sm ${
                  msg.type === 'system' || !msg.sender
                    ? 'border border-slate-200 bg-slate-100/70 italic'
                    : 'bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-semibold text-slate-700">
                    {msg.sender ? (msg.sender.fullName ?? msg.sender.phone) : 'System'}
                  </span>
                  <span>{new Date(msg.createdAt).toLocaleString()}</span>
                </div>
                <p className="mt-1 text-slate-800">{msg.body}</p>
              </div>
            ))}
          </div>
        )}
      </div>

      {showCancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">Force Cancel Trip</h2>
            <p className="mt-1 text-sm text-slate-500">
              All active members will receive an immediate notification.
            </p>
            <textarea
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Audit reason for cancelling this trip..."
              className="mt-4 w-full rounded-lg border border-slate-300 p-2.5 text-sm"
            />
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Close
              </button>
              <button
                type="button"
                disabled={cancelMutation.isPending || cancelReason.trim().length < 3}
                onClick={() => cancelMutation.mutate(cancelReason.trim())}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {cancelMutation.isPending ? 'Cancelling...' : 'Force Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
