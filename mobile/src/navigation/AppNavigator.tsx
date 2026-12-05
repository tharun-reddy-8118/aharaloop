import React from 'react';
import {NavigatorScreenParams} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';

import {CreateListingScreen} from '../features/food-listings/screens/CreateListingScreen';
import {FoodListingDetailScreen} from '../features/food-listings/screens/FoodListingDetailScreen';
import {NgoPortalScreen} from '../features/ngos/screens/NgoPortalScreen';
import {NotificationsScreen} from '../features/notifications/screens/NotificationsScreen';
import {EditProfileScreen} from '../features/profile/screens/EditProfileScreen';
import {VolunteerPortalScreen} from '../features/volunteers/screens/VolunteerPortalScreen';
import {MainTabNavigator, MainTabParamList} from './MainTabNavigator';

export type AppStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabParamList> | undefined;
  FoodListingDetail: {listingId: number};
  CreateListing: undefined;
  Notifications: undefined;
  NgoPortal: undefined;
  VolunteerPortal: undefined;
  EditProfile: undefined;
};

const Stack = createNativeStackNavigator<AppStackParamList>();

export const AppNavigator: React.FC = () => {
  return (
    <Stack.Navigator screenOptions={{headerShown: false}}>
      <Stack.Screen name="MainTabs" component={MainTabNavigator} />
      <Stack.Screen name="FoodListingDetail" component={FoodListingDetailScreen} />
      <Stack.Screen name="CreateListing" component={CreateListingScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="NgoPortal" component={NgoPortalScreen} />
      <Stack.Screen name="VolunteerPortal" component={VolunteerPortalScreen} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
    </Stack.Navigator>
  );
};

