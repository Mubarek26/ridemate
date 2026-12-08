import { NavigatorScreenParams } from '@react-navigation/native';

export type AuthStackParamList = {
  Welcome: undefined;
  PhoneEntry: undefined;
  OtpVerification: { phone: string };
  ProfileSetup: { isEdit?: boolean } | undefined;
};

export type MainTabParamList = {
  Home: undefined;
  Find: { departAt?: string } | undefined;
  MyTrips: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList>;
  PostTrip: undefined;
  LocationPicker: {
    target: 'searchPickup' | 'searchDest' | 'postPickup' | 'postDest' | 'savedPlace';
    initialLat?: number;
    initialLng?: number;
    initialLabel?: string;
  };
  SavedPlacesAlerts: undefined;
  TripDetails: { tripId: string };
  EditTrip: { tripId: string };
  TripChat: { tripId: string };
  FareSplit: { tripId: string };
  RateTrip: { tripId: string };
  PublicProfile: { userId: string };
  Notifications: undefined;
  ReportUser: { reportedUserId: string; tripId?: string; reportedName?: string | null };
  EditProfile: undefined;
};
