import { create } from 'zustand';
import { PickedLocation } from '../types/api';

export type LocationPickerTarget =
  | 'searchPickup'
  | 'searchDest'
  | 'postPickup'
  | 'postDest'
  | 'savedPlace';

interface LocationDraftState {
  searchPickup: PickedLocation | null;
  searchDest: PickedLocation | null;
  postPickup: PickedLocation | null;
  postDest: PickedLocation | null;
  savedPlace: PickedLocation | null;
  setPickedLocation: (target: LocationPickerTarget, location: PickedLocation) => void;
  clearPostDraft: () => void;
  clearSavedPlaceDraft: () => void;
}

export const useLocationDraftStore = create<LocationDraftState>((set) => ({
  searchPickup: null,
  searchDest: null,
  postPickup: null,
  postDest: null,
  savedPlace: null,
  setPickedLocation: (target, location) => set({ [target]: location }),
  clearPostDraft: () => set({ postPickup: null, postDest: null }),
  clearSavedPlaceDraft: () => set({ savedPlace: null }),
}));
