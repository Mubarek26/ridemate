import { create } from 'zustand';
import { PickedLocation } from '../types/api';

interface LocationDraftState {
  searchPickup: PickedLocation | null;
  searchDest: PickedLocation | null;
  postPickup: PickedLocation | null;
  postDest: PickedLocation | null;
  setPickedLocation: (
    target: 'searchPickup' | 'searchDest' | 'postPickup' | 'postDest',
    location: PickedLocation,
  ) => void;
  clearPostDraft: () => void;
}

export const useLocationDraftStore = create<LocationDraftState>((set) => ({
  searchPickup: null,
  searchDest: null,
  postPickup: null,
  postDest: null,
  setPickedLocation: (target, location) => set({ [target]: location }),
  clearPostDraft: () => set({ postPickup: null, postDest: null }),
}));
