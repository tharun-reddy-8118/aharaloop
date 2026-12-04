import React from 'react';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';

import {FloatingTabBar} from '../components/navigation/FloatingTabBar';
import {ExploreScreen} from '../features/discovery/screens/ExploreScreen';
import {DonateScreen} from '../features/food-listings/screens/DonateScreen';
import {HomeScreen} from '../features/home/screens/HomeScreen';
import {ProfileScreen} from '../features/profile/screens/ProfileScreen';
import {ActivityScreen} from '../features/reservations/screens/ActivityScreen';
import {useAuthStore} from '../store/authStore';

export type MainTabParamList = {
  Home: undefined;
  Explore: undefined;
  Donate: undefined;
  Activity: undefined;
  Profile: undefined;
};

const Tab = createBottomTabNavigator<MainTabParamList>();

export const MainTabNavigator: React.FC = () => {
  const capabilities = useAuthStore(s => s.capabilities);
  const canDonate = capabilities.includes('CAN_DONATE');

  return (
    <Tab.Navigator
      tabBar={props => <FloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}>
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Explore" component={ExploreScreen} />
      {canDonate ? (
        <Tab.Screen
          name="Donate"
          component={DonateScreen}
          options={{title: 'Share'}}
        />
      ) : null}
      <Tab.Screen name="Activity" component={ActivityScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
};
