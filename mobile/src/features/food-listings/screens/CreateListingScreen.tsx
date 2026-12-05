import React, {useState} from 'react';
import {
  Image,
  PermissionsAndroid,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useMutation, useQueryClient} from '@tanstack/react-query';
import {launchCamera} from 'react-native-image-picker';
import {Camera, MapPin, RefreshCw, X} from 'lucide-react-native';

import {listingsApi} from '../../../api/endpoints/listings.api';
import {ApiError} from '../../../api/interceptors';
import {
  AppHeader,
  AppInput,
  PrimaryButton,
  SecondaryButton,
  useFeedbackDialog,
} from '../../../components/common';
import {useCurrentLocation} from '../../../hooks/useCurrentLocation';
import {AppStackParamList} from '../../../navigation/AppNavigator';
import {colors, radius, shadows, spacing, typography} from '../../../theme/tokens';
import {
  DistributionMode,
  FoodCategory,
  StorageType,
} from '../../../types/models';

type Props = NativeStackScreenProps<AppStackParamList, 'CreateListing'>;

const CATEGORIES: FoodCategory[] = [
  'COOKED_MEALS',
  'PACKAGED_FOOD',
  'FRUITS',
  'VEGETABLES',
  'BAKERY',
  'GROCERIES',
  'OTHER',
];

const MODES: DistributionMode[] = ['DIRECT', 'ASSISTED', 'BOTH'];
const STORAGES: StorageType[] = ['AMBIENT', 'REFRIGERATED', 'FROZEN'];

export const CreateListingScreen: React.FC<Props> = ({navigation}) => {
  const queryClient = useQueryClient();
  const {showDialog} = useFeedbackDialog();
  const {
    coords,
    source,
    hasGpsFix,
    loading: gpsLoading,
    refreshLocation,
    openLocationPicker,
    landmark,
    placeName,
    fullAddress,
  } = useCurrentLocation();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<FoodCategory>('COOKED_MEALS');
  const [quantity, setQuantity] = useState('10');
  const [quantityUnit, setQuantityUnit] = useState('servings');
  const [distributionMode, setDistributionMode] = useState<DistributionMode>('BOTH');
  const [storageType, setStorageType] = useState<StorageType>('AMBIENT');
  const [pickupAddress, setPickupAddress] = useState('');
  const didAutofillRef = React.useRef(false);
  const lastManualKeyRef = React.useRef('');

  React.useEffect(() => {
    const manualKey =
      source === 'manual'
        ? `${coords.latitude.toFixed(4)},${coords.longitude.toFixed(4)},${fullAddress ?? ''}`
        : '';
    if (
      source === 'manual' &&
      fullAddress &&
      manualKey !== lastManualKeyRef.current
    ) {
      lastManualKeyRef.current = manualKey;
      didAutofillRef.current = true;
      setPickupAddress(fullAddress);
      return;
    }
    if (
      hasGpsFix &&
      fullAddress &&
      !didAutofillRef.current &&
      pickupAddress.trim().length === 0
    ) {
      didAutofillRef.current = true;
      setPickupAddress(fullAddress);
    }
  }, [coords.latitude, coords.longitude, fullAddress, hasGpsFix, pickupAddress, source]);
  const [isVegetarian, setIsVegetarian] = useState(true);
  const [hoursAvailable, setHoursAvailable] = useState('4');
  const [pickedImages, setPickedImages] = useState<
    Array<{uri: string; type: string; name: string}>
  >([]);

  const requestCameraPermission = async (): Promise<boolean> => {
    if (Platform.OS !== 'android') {
      return true;
    }
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.CAMERA,
      {
        title: 'Camera Permission',
        message:
          'AharaLoop requires live camera access to verify real food before publishing.',
        buttonPositive: 'Allow',
        buttonNegative: 'Cancel',
      },
    );
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  };

  const handleCaptureLivePhoto = async () => {
    if (pickedImages.length >= 4) {
      showDialog({
        tone: 'warning',
        title: 'Photo Limit Reached',
        message: 'You can attach up to 4 live food photos per listing.',
        confirmLabel: 'OK',
      });
      return;
    }

    const allowed = await requestCameraPermission();
    if (!allowed) {
      showDialog({
        tone: 'warning',
        title: 'Camera Permission Needed',
        message:
          'Please allow camera access in device settings to capture real food photos.',
        confirmLabel: 'OK',
      });
      return;
    }

    const result = await launchCamera({
      mediaType: 'photo',
      cameraType: 'back',
      maxWidth: 1080,
      maxHeight: 1080,
      quality: 0.7,
      saveToPhotos: false,
    });

    if (result.didCancel) {
      return;
    }
    if (result.errorCode || result.errorMessage) {
      showDialog({
        tone: 'danger',
        title: 'Camera Unavailable',
        message:
          result.errorMessage ??
          'Could not capture a live photo from your camera.',
        confirmLabel: 'OK',
      });
      return;
    }

    if (result.assets) {
      const valid = result.assets
        .filter(a => a.uri)
        .map((a, idx) => ({
          uri: a.uri!,
          type: a.type ?? 'image/jpeg',
          name: a.fileName ?? `food_live_${Date.now()}_${idx}.jpg`,
        }));
      setPickedImages(prev => [...prev, ...valid].slice(0, 4));
    }
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      if (pickedImages.length === 0) {
        throw new Error('Take at least 1 live camera photo before publishing.');
      }

      const now = new Date();
      const hrs = Math.max(1, Number(hoursAvailable) || 4);
      const preparedAt = new Date(now.getTime() - 30 * 60 * 1000).toISOString();
      const availableFrom = now.toISOString();
      const availableUntil = new Date(
        now.getTime() + hrs * 3600 * 1000,
      ).toISOString();
      const expiresAt = new Date(
        now.getTime() + (hrs + 2) * 3600 * 1000,
      ).toISOString();

      const created = await listingsApi.create({
        title: title.trim(),
        description: description.trim() || null,
        category,
        quantity: Math.max(1, Number(quantity) || 1),
        quantity_unit: quantityUnit.trim() || 'servings',
        distribution_mode: distributionMode,
        pickup_address: pickupAddress.trim(),
        latitude: coords.latitude,
        longitude: coords.longitude,
        prepared_at: preparedAt,
        available_from: availableFrom,
        available_until: availableUntil,
        expires_at: expiresAt,
        storage_type: storageType,
        allergen_info: [],
        is_vegetarian: isVegetarian,
      });

      try {
        await listingsApi.uploadImages(created.id, pickedImages);
      } catch (uploadErr) {
        await listingsApi.cancel(created.id).catch(() => {});
        throw uploadErr;
      }
      return created;
    },
    onSuccess: created => {
      queryClient.invalidateQueries({queryKey: ['my-listings']});
      queryClient.invalidateQueries({queryKey: ['home-nearby']});
      queryClient.invalidateQueries({queryKey: ['nearby-listings']});
      queryClient.invalidateQueries({queryKey: ['notifications']});
      queryClient.invalidateQueries({queryKey: ['unread-notifications']});
      showDialog({
        tone: 'success',
        badgeLabel: 'Live Camera Share',
        title: 'Surplus Food Published!',
        message: `"${created.title}" is now visible to nearby neighbours and community volunteers.`,
        confirmLabel: 'Done',
        onConfirm: () => navigation.goBack(),
      });
    },
    onError: err => {
      const msg =
        (err as unknown as ApiError)?.message ??
        (err as Error)?.message ??
        'Could not create food listing.';
      showDialog({
        tone: 'danger',
        title: 'Publish Failed',
        message: msg,
        confirmLabel: 'OK',
      });
    },
  });

  const canSubmit =
    title.trim().length >= 3 &&
    pickupAddress.trim().length >= 5 &&
    pickedImages.length >= 1;

  return (
    <SafeAreaView style={styles.safe}>
      <AppHeader title="Create Food Listing" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, shadows.card]}>
          <AppInput
            label="Title"
            placeholder="Home-Cooked Dal, Rice & Vegetables"
            value={title}
            onChangeText={setTitle}
          />
          <AppInput
            label="Description (optional)"
            placeholder="Prepared today, hygienically packed."
            value={description}
            onChangeText={setDescription}
          />
          <View style={styles.row}>
            <View style={styles.half}>
              <AppInput
                label="Quantity"
                keyboardType="number-pad"
                value={quantity}
                onChangeText={setQuantity}
              />
            </View>
            <View style={styles.half}>
              <AppInput
                label="Unit"
                value={quantityUnit}
                onChangeText={setQuantityUnit}
              />
            </View>
          </View>
          <AppInput
            label="Pickup Address"
            placeholder="Plot 42, Madhapur, Hyderabad"
            value={pickupAddress}
            onChangeText={setPickupAddress}
          />
          <View style={styles.gpsBox}>
            <View style={styles.gpsLeft}>
              <MapPin
                size={15}
                color={hasGpsFix ? colors.primaryGreen : colors.warningText}
              />
              <Text style={styles.gpsText}>
                {hasGpsFix
                  ? `${landmark ? `Near ${landmark} · ` : ''}${placeName ? `${placeName} · ` : ''}${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`
                  : `Pin: ${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`}
              </Text>
            </View>
            <View style={styles.gpsActions}>
              <Pressable
                onPress={openLocationPicker}
                style={styles.gpsRefreshPill}
                accessibilityRole="button">
                <Text style={styles.gpsRefreshText}>Search / Pin</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  refreshLocation();
                }}
                disabled={gpsLoading}
                style={styles.gpsRefreshPill}
                accessibilityRole="button">
                <RefreshCw size={13} color={colors.primaryGreen} />
                <Text style={styles.gpsRefreshText}>
                  {gpsLoading ? 'Locating...' : 'GPS'}
                </Text>
              </Pressable>
            </View>
          </View>
          <AppInput
            label="Available For (hours)"
            keyboardType="number-pad"
            value={hoursAvailable}
            onChangeText={setHoursAvailable}
          />

          <View style={styles.switchRow}>
            <Text style={styles.label}>Vegetarian</Text>
            <Switch
              value={isVegetarian}
              onValueChange={setIsVegetarian}
              trackColor={{true: colors.primaryGreen}}
            />
          </View>
        </View>

        <View style={[styles.card, shadows.card]}>
          <Text style={styles.label}>Category</Text>
          <View style={styles.chips}>
            {CATEGORIES.map(c => (
              <Pressable
                key={c}
                onPress={() => setCategory(c)}
                style={[styles.chip, category === c && styles.chipActive]}>
                <Text
                  style={[
                    styles.chipText,
                    category === c && styles.chipTextActive,
                  ]}>
                  {c.replace(/_/g, ' ')}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={[styles.label, styles.mt]}>Distribution Mode</Text>
          <View style={styles.chips}>
            {MODES.map(m => (
              <Pressable
                key={m}
                onPress={() => setDistributionMode(m)}
                style={[
                  styles.chip,
                  distributionMode === m && styles.chipActive,
                ]}>
                <Text
                  style={[
                    styles.chipText,
                    distributionMode === m && styles.chipTextActive,
                  ]}>
                  {m}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={[styles.label, styles.mt]}>Storage Type</Text>
          <View style={styles.chips}>
            {STORAGES.map(s => (
              <Pressable
                key={s}
                onPress={() => setStorageType(s)}
                style={[styles.chip, storageType === s && styles.chipActive]}>
                <Text
                  style={[
                    styles.chipText,
                    storageType === s && styles.chipTextActive,
                  ]}>
                  {s}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={[styles.card, shadows.card]}>
          <Text style={styles.label}>Live Food Photo (Required)</Text>
          <Text style={styles.photoHint}>
            Take a live camera photo of the actual food & packaging before
            publishing (gallery uploads disabled).
          </Text>
          <SecondaryButton
            title={
              pickedImages.length > 0
                ? `Capture Another Photo (${pickedImages.length}/4)`
                : 'Take Live Food Photo'
            }
            leftIcon={<Camera size={18} color={colors.primaryGreen} />}
            onPress={handleCaptureLivePhoto}
            disabled={pickedImages.length >= 4}
            style={styles.mtSm}
          />
          {pickedImages.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.previewRow}>
              {pickedImages.map((img, idx) => (
                <View key={img.uri} style={styles.previewWrap}>
                  <Image source={{uri: img.uri}} style={styles.previewImg} />
                  <Pressable
                    onPress={() =>
                      setPickedImages(prev => prev.filter((_, i) => i !== idx))
                    }
                    style={styles.removeBtn}>
                    <X size={14} color={colors.white} />
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          ) : null}
        </View>

        <PrimaryButton
          title="Publish Food Listing"
          disabled={!canSubmit}
          loading={createMutation.isPending}
          onPress={() => createMutation.mutate()}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: colors.background},
  content: {padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl},
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: {flexDirection: 'row', gap: spacing.md},
  half: {flex: 1},
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  label: {...typography.label, marginBottom: spacing.xs},
  gpsBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  gpsLeft: {flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2},
  gpsText: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
    flex: 1,
  },
  gpsActions: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
  gpsRefreshPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.lightGreen,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  gpsRefreshText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryGreen,
  },
  photoHint: {...typography.caption, marginBottom: spacing.xs},
  mt: {marginTop: spacing.md},
  mtSm: {marginTop: spacing.sm},
  chips: {flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm},
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.primaryGreen,
    borderColor: colors.primaryGreen,
  },
  chipText: {...typography.caption, fontWeight: '600', color: colors.textPrimary},
  chipTextActive: {color: colors.white},
  previewRow: {gap: spacing.sm, marginTop: spacing.md},
  previewWrap: {position: 'relative'},
  previewImg: {width: 84, height: 84, borderRadius: radius.md},
  removeBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: radius.full,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

