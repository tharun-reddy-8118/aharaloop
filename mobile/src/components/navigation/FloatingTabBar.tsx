import React from 'react';
import {
  LayoutAnimation,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  UIManager,
  View,
} from 'react-native';
import {BottomTabBarProps} from '@react-navigation/bottom-tabs';
import {
  ClipboardList,
  Compass,
  Home,
  Plus,
  User,
} from 'lucide-react-native';

import {colors, shadows, spacing} from '../../theme/tokens';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const TAB_ICONS: Record<string, typeof Home> = {
  Home,
  Explore: Compass,
  Donate: Plus,
  Activity: ClipboardList,
  Profile: User,
};

export const FloatingTabBar: React.FC<BottomTabBarProps> = ({
  state,
  descriptors,
  navigation,
}) => {
  return (
    <View style={styles.outerWrap} pointerEvents="box-none">
      <View style={[styles.dock, shadows.elevated]}>
        {state.routes.map((route, index) => {
          const {options} = descriptors[route.key];
          const label =
            typeof options.tabBarLabel === 'string'
              ? options.tabBarLabel
              : options.title ?? route.name;
          const isFocused = state.index === index;
          const isDonate = route.name === 'Donate';
          const IconComponent = TAB_ICONS[route.name] ?? Home;

          const onPress = () => {
            LayoutAnimation.configureNext(
              LayoutAnimation.Presets.easeInEaseOut,
            );
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          if (isDonate) {
            return (
              <View key={route.key} style={styles.centerFabWrap}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  onPress={onPress}
                  android_ripple={{color: 'rgba(255,255,255,0.28)'}}
                  style={({pressed}) => [
                    styles.centerFab,
                    isFocused && styles.centerFabActive,
                    pressed && styles.pressed,
                  ]}>
                  <IconComponent size={23} color={colors.white} />
                </Pressable>
                <Text
                  style={[
                    styles.fabLabel,
                    isFocused && styles.labelActive,
                  ]}
                  numberOfLines={1}>
                  Share
                </Text>
              </View>
            );
          }

          return (
            <Pressable
              key={route.key}
              accessibilityRole="button"
              accessibilityState={isFocused ? {selected: true} : {}}
              accessibilityLabel={label}
              onPress={onPress}
              android_ripple={{color: 'rgba(255,255,255,0.12)', borderless: true}}
              style={({pressed}) => [
                styles.tabButton,
                isFocused && styles.tabButtonActive,
                pressed && styles.pressed,
              ]}>
              <IconComponent
                size={19}
                color={isFocused ? colors.white : '#9CC2AC'}
              />
              <Text
                style={[styles.label, isFocused && styles.labelActive]}
                numberOfLines={1}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: spacing.md + 2,
    paddingTop: 22,
    alignItems: 'center',
  },
  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: colors.botanicalDark,
    borderRadius: 33,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs + 2,
    height: 66,
    width: '86%',
    borderWidth: 1,
    borderColor: 'rgba(112, 183, 126, 0.28)',
    overflow: 'visible',
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: 24,
    paddingVertical: 5,
    gap: 2,
  },
  tabButtonActive: {
    backgroundColor: colors.primaryGreen,
  },
  label: {
    fontSize: 10,
    fontWeight: '600',
    color: '#9CC2AC',
  },
  labelActive: {
    color: colors.white,
    fontWeight: '700',
  },
  centerFabWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -20,
    paddingHorizontal: spacing.xs,
  },
  centerFab: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.warning,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.background,
    overflow: 'hidden',
  },
  centerFabActive: {
    backgroundColor: colors.primaryGreen,
  },
  fabLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.warning,
    marginTop: 2,
  },
  pressed: {
    opacity: 0.88,
  },
});
