import React from 'react';
import {StyleProp, StyleSheet, Text, View, ViewStyle} from 'react-native';
import {Camera, Map, ViewAnnotation} from '@maplibre/maplibre-react-native';

import {ENV} from '../../config/env';
import {colors, radius, shadows} from '../../theme/tokens';

export interface MapMarkerItem {
  id: number;
  latitude: number;
  longitude: number;
  title: string;
  badgeText?: string;
}

interface CommunityMapProps {
  center: {latitude: number; longitude: number};
  zoom?: number;
  markers: MapMarkerItem[];
  showUserPin?: boolean;
  selectedMarkerId?: number | null;
  interactive?: boolean;
  onSelectMarker?: (id: number) => void;
  style?: StyleProp<ViewStyle>;
}

export const CommunityMap: React.FC<CommunityMapProps> = ({
  center,
  zoom = 12,
  markers,
  showUserPin = true,
  selectedMarkerId = null,
  interactive = true,
  onSelectMarker,
  style,
}) => {
  return (
    <Map
      style={[styles.map, style]}
      mapStyle={ENV.MAP_STYLE_URL}
      androidView="texture"
      logo={false}
      compass={interactive}
      dragPan={interactive}
      touchZoom={interactive}
      doubleTapZoom={interactive}
      doubleTapHoldZoom={interactive}
      touchRotate={interactive}
      touchPitch={false}
      attributionPosition={{top: 8, right: 8}}>
      <Camera
        initialViewState={{
          center: [center.longitude, center.latitude],
          zoom,
        }}
        center={[center.longitude, center.latitude]}
        zoom={zoom}
        duration={350}
      />

      {showUserPin ? (
        <ViewAnnotation
          id="user-location"
          lngLat={[center.longitude, center.latitude]}>
          <View style={styles.userPinOuter}>
            <View style={styles.userPinInner} />
          </View>
        </ViewAnnotation>
      ) : null}

      {markers.map(marker => {
        const isSelected = selectedMarkerId === marker.id;
        return (
          <ViewAnnotation
            key={marker.id}
            id={`listing-${marker.id}`}
            title={marker.title}
            selected={isSelected}
            lngLat={[marker.longitude, marker.latitude]}
            onSelect={() => onSelectMarker?.(marker.id)}
            onPress={() => onSelectMarker?.(marker.id)}>
            <View
              style={[
                styles.markerBadge,
                shadows.card,
                isSelected && styles.markerBadgeSelected,
              ]}>
              <Text
                style={[
                  styles.markerText,
                  isSelected && styles.markerTextSelected,
                ]}>
                {marker.badgeText ?? 'Meal'}
              </Text>
            </View>
          </ViewAnnotation>
        );
      })}
    </Map>
  );
};

const styles = StyleSheet.create({
  map: {
    flex: 1,
  },
  userPinOuter: {
    width: 22,
    height: 22,
    borderRadius: radius.full,
    backgroundColor: 'rgba(233, 162, 59, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userPinInner: {
    width: 12,
    height: 12,
    borderRadius: radius.full,
    backgroundColor: colors.warning,
    borderWidth: 2,
    borderColor: colors.white,
  },
  markerBadge: {
    backgroundColor: colors.primaryGreen,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: colors.white,
  },
  markerBadgeSelected: {
    backgroundColor: colors.botanicalDark,
    borderColor: colors.warning,
  },
  markerText: {
    fontSize: 11,
    fontWeight: '800',
    color: colors.white,
  },
  markerTextSelected: {
    color: colors.warningBg,
  },
});

