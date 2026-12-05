import React from 'react';
import {ActivityIndicator, StyleSheet, View} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';

import {LocationPickerModal} from '../components/common';
import {useAuthBootstrap} from '../features/auth/hooks/useAuthBootstrap';
import {useAuthStore} from '../store/authStore';
import {colors} from '../theme/tokens';
import {AppNavigator} from './AppNavigator';
import {AuthNavigator} from './AuthNavigator';

export const RootNavigator: React.FC = () => {
  useAuthBootstrap();
  const {isBootstrapping, isAuthenticated} = useAuthStore();

  if (isBootstrapping) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color={colors.primaryGreen} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {isAuthenticated ? (
        <>
          <AppNavigator />
          <LocationPickerModal />
        </>
      ) : (
        <AuthNavigator />
      )}
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

