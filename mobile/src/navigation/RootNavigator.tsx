import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View } from 'react-native';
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
import { EditTripScreen } from '../features/trips/EditTripScreen';
import { MyTripsScreen } from '../features/trips/MyTripsScreen';
import { PostTripScreen } from '../features/trips/PostTripScreen';
import { TripDetailsScreen } from '../features/trips/TripDetailsScreen';
import { useAuthStore } from '../store/authStore';
import { radius, shadows, useTheme } from '../theme';
import { triggerHaptic } from '../utils/haptics';
import { AuthStackParamList, MainTabParamList, RootStackParamList } from './types';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();
const RootStack = createNativeStackNavigator<RootStackParamList>();

function EditProfileWrapper() {
  return <ProfileSetupScreen isEdit />;
}

function TabIcon({
  focused,
  activeName,
  inactiveName,
  color,
  activeBg,
}: {
  focused: boolean;
  activeName: keyof typeof Ionicons.glyphMap;
  inactiveName: keyof typeof Ionicons.glyphMap;
  color: string;
  activeBg: string;
}) {
  return (
    <View style={[styles.tabPill, focused && { backgroundColor: activeBg }]}>
      <Ionicons name={focused ? activeName : inactiveName} size={21} color={color} />
    </View>
  );
}

function MainTabsNavigator() {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <Tab.Navigator
      screenListeners={{
        tabPress: () => triggerHaptic('light'),
      }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primaryDark,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          marginTop: 2,
        },
        tabBarStyle: {
          height: Platform.OS === 'ios' ? 84 : 68,
          paddingTop: 8,
          paddingBottom: Platform.OS === 'ios' ? 24 : 10,
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          ...shadows.md,
        },
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarLabel: t('tabs.home'),
          tabBarIcon: ({ focused, color }) => (
            <TabIcon
              focused={focused}
              activeName="home"
              inactiveName="home-outline"
              color={color}
              activeBg={colors.primaryLight}
            />
          ),
        }}
      />
      <Tab.Screen
        name="Find"
        component={FindScreen}
        options={{
          tabBarLabel: t('tabs.find'),
          tabBarIcon: ({ focused, color }) => (
            <TabIcon
              focused={focused}
              activeName="compass"
              inactiveName="compass-outline"
              color={color}
              activeBg={colors.primaryLight}
            />
          ),
        }}
      />
      <Tab.Screen
        name="MyTrips"
        component={MyTripsScreen}
        options={{
          tabBarLabel: t('tabs.myTrips'),
          tabBarIcon: ({ focused, color }) => (
            <TabIcon
              focused={focused}
              activeName="car-sport"
              inactiveName="car-sport-outline"
              color={color}
              activeBg={colors.primaryLight}
            />
          ),
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarLabel: t('tabs.profile'),
          tabBarIcon: ({ focused, color }) => (
            <TabIcon
              focused={focused}
              activeName="person"
              inactiveName="person-outline"
              color={color}
              activeBg={colors.primaryLight}
            />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

function AuthNavigator() {
  const { colors } = useTheme();
  return (
    <AuthStack.Navigator
      screenOptions={{
        headerShown: false,
        headerTintColor: colors.primaryDark,
        headerStyle: { backgroundColor: colors.background },
        headerShadowVisible: false,
      }}
    >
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
  const { colors } = useTheme();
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
        headerTitleStyle: { fontWeight: '800', fontSize: 17, color: colors.text },
        headerShadowVisible: false,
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

const styles = StyleSheet.create({
  tabPill: {
    width: 48,
    height: 30,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
