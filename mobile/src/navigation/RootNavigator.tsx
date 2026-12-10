import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Text } from 'react-native';
import { OtpVerificationScreen } from '../features/auth/OtpVerificationScreen';
import { PhoneEntryScreen } from '../features/auth/PhoneEntryScreen';
import { ProfileSetupScreen } from '../features/auth/ProfileSetupScreen';
import { WelcomeScreen } from '../features/auth/WelcomeScreen';
import { TripChatScreen } from '../features/chat/TripChatScreen';
import { FareSplitScreen } from '../features/fare/FareSplitScreen';
import { NotificationsScreen } from '../features/notifications/NotificationsScreen';
import { ProfileScreen } from '../features/profile/ProfileScreen';
import { PublicProfileScreen } from '../features/profile/PublicProfileScreen';
import { RateTripScreen } from '../features/profile/RateTripScreen';
import { ReportUserScreen } from '../features/profile/ReportUserScreen';
import { FindScreen } from '../features/search/FindScreen';
import { HomeScreen } from '../features/search/HomeScreen';
import { LocationPickerScreen } from '../features/search/LocationPickerScreen';
import { SavedPlacesAlertsScreen } from '../features/search/SavedPlacesAlertsScreen';
import { MyTripsScreen } from '../features/trips/MyTripsScreen';
import { EditTripScreen } from '../features/trips/EditTripScreen';
import { PostTripScreen } from '../features/trips/PostTripScreen';
import { TripDetailsScreen } from '../features/trips/TripDetailsScreen';
import { useAuthStore } from '../store/authStore';
import { colors } from '../theme';
import { AuthStackParamList, MainTabParamList, RootStackParamList } from './types';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();
const RootStack = createNativeStackNavigator<RootStackParamList>();

function EditProfileWrapper() {
  return <ProfileSetupScreen isEdit />;
}

function MainTabsNavigator() {
  const { t } = useTranslation();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: { height: 60, paddingBottom: 8, paddingTop: 6 },
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarLabel: t('tabs.home'),
          tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 18 }}>⌂</Text>,
        }}
      />
      <Tab.Screen
        name="Find"
        component={FindScreen}
        options={{
          tabBarLabel: t('tabs.find'),
          tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 18 }}>⌕</Text>,
        }}
      />
      <Tab.Screen
        name="MyTrips"
        component={MyTripsScreen}
        options={{
          tabBarLabel: t('tabs.myTrips'),
          tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 18 }}>⇄</Text>,
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarLabel: t('tabs.profile'),
          tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 18 }}>☺</Text>,
        }}
      />
    </Tab.Navigator>
  );
}

function AuthNavigator() {
  return (
    <AuthStack.Navigator screenOptions={{ headerShown: false }}>
      <AuthStack.Screen name="Welcome" component={WelcomeScreen} />
      <AuthStack.Screen
        name="PhoneEntry"
        component={PhoneEntryScreen}
        options={{ headerShown: true, title: '' }}
      />
      <AuthStack.Screen
        name="OtpVerification"
        component={OtpVerificationScreen}
        options={{ headerShown: true, title: '' }}
      />
    </AuthStack.Navigator>
  );
}

export function RootNavigator() {
  const { t } = useTranslation();
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);

  if (!accessToken) {
    return <AuthNavigator />;
  }

  if (!user?.fullName) {
    return (
      <AuthStack.Navigator screenOptions={{ headerShown: false }}>
        <AuthStack.Screen name="ProfileSetup">
          {() => <ProfileSetupScreen isEdit={false} />}
        </AuthStack.Screen>
      </AuthStack.Navigator>
    );
  }

  return (
    <RootStack.Navigator
      screenOptions={{
        headerTintColor: colors.primaryDark,
        headerStyle: { backgroundColor: colors.surface },
      }}
    >
      <RootStack.Screen
        name="MainTabs"
        component={MainTabsNavigator}
        options={{ headerShown: false }}
      />
      <RootStack.Screen
        name="PostTrip"
        component={PostTripScreen}
        options={{ title: t('postTrip.title') }}
      />
      <RootStack.Screen
        name="LocationPicker"
        component={LocationPickerScreen}
        options={{ title: t('locationPicker.title') }}
      />
      <RootStack.Screen
        name="TripDetails"
        component={TripDetailsScreen}
        options={{ headerShown: false, title: t('tripDetails.title') }}
      />
      <RootStack.Screen
        name="EditTrip"
        component={EditTripScreen}
        options={{ title: t('tripDetails.editTrip') }}
      />
      <RootStack.Screen
        name="TripChat"
        component={TripChatScreen}
        options={{ title: t('chat.title') }}
      />
      <RootStack.Screen
        name="FareSplit"
        component={FareSplitScreen}
        options={{ title: t('fare.title') }}
      />
      <RootStack.Screen
        name="RateTrip"
        component={RateTripScreen}
        options={{ title: t('rate.title') }}
      />
      <RootStack.Screen
        name="PublicProfile"
        component={PublicProfileScreen}
        options={{ title: t('profile.title') }}
      />
      <RootStack.Screen
        name="Notifications"
        component={NotificationsScreen}
        options={{ title: t('notifications.title') }}
      />
      <RootStack.Screen
        name="SavedPlacesAlerts"
        component={SavedPlacesAlertsScreen}
        options={{ title: t('commute.screenTitle') }}
      />
      <RootStack.Screen
        name="ReportUser"
        component={ReportUserScreen}
        options={{ title: t('report.title') }}
      />
      <RootStack.Screen
        name="EditProfile"
        component={EditProfileWrapper}
        options={{ title: t('profile.editProfile') }}
      />
    </RootStack.Navigator>
  );
}
