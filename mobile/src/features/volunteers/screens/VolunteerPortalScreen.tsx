import React, {useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';

import {distributionsApi} from '../../../api/endpoints/distributions.api';
import {ngosApi} from '../../../api/endpoints/ngos.api';
import {volunteersApi} from '../../../api/endpoints/volunteers.api';
import {ApiError} from '../../../api/interceptors';
import {
  AppHeader,
  AppInput,
  EmptyState,
  LoadingSkeleton,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
  useFeedbackDialog,
} from '../../../components/common';
import {useCurrentLocation} from '../../../hooks/useCurrentLocation';
import {AppStackParamList} from '../../../navigation/AppNavigator';
import {colors, radius, shadows, spacing, typography} from '../../../theme/tokens';

type Props = NativeStackScreenProps<AppStackParamList, 'VolunteerPortal'>;

const AVAILABILITIES: Array<'AVAILABLE' | 'BUSY' | 'UNAVAILABLE'> = [
  'AVAILABLE',
  'BUSY',
  'UNAVAILABLE',
];

export const VolunteerPortalScreen: React.FC<Props> = ({navigation}) => {
  const queryClient = useQueryClient();
  const {showDialog} = useFeedbackDialog();
  const {coords} = useCurrentLocation();
  const [bio, setBio] = useState('');

  const profileQuery = useQuery({
    queryKey: ['volunteer-me'],
    queryFn: () => volunteersApi.getMe(),
    retry: false,
  });

  const membershipsQuery = useQuery({
    queryKey: ['volunteer-memberships'],
    queryFn: () => volunteersApi.getMyMemberships(),
    enabled: Boolean(profileQuery.data),
  });

  const distributionsQuery = useQuery({
    queryKey: ['my-distributions'],
    queryFn: () => distributionsApi.list(0, 20),
    enabled: Boolean(profileQuery.data),
  });

  const registerMutation = useMutation({
    mutationFn: () =>
      volunteersApi.register({
        bio: bio.trim() || 'Community food rescue volunteer',
        latitude: coords.latitude,
        longitude: coords.longitude,
        availability: 'AVAILABLE',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: ['volunteer-me']});
      showDialog({
        tone: 'success',
        badgeLabel: 'Volunteer Ready',
        title: 'Volunteer Profile Created!',
        message:
          'You can now join local NGO teams and assist community deliveries.',
        confirmLabel: 'Done',
      });
    },
    onError: err =>
      showDialog({
        tone: 'danger',
        title: 'Registration Failed',
        message: (err as unknown as ApiError).message,
        confirmLabel: 'OK',
      }),
  });

  const updateAvailabilityMutation = useMutation({
    mutationFn: (availability: 'AVAILABLE' | 'BUSY' | 'UNAVAILABLE') =>
      volunteersApi.updateMe({availability}),
    onSuccess: () => queryClient.invalidateQueries({queryKey: ['volunteer-me']}),
  });

  const respondMembershipMutation = useMutation({
    mutationFn: ({
      ngoId,
      membershipId,
      status,
    }: {
      ngoId: number;
      membershipId: number;
      status: 'ACTIVE' | 'REJECTED';
    }) => ngosApi.respondToMembership(ngoId, membershipId, status),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({queryKey: ['volunteer-memberships']});
      queryClient.invalidateQueries({queryKey: ['notifications']});
      queryClient.invalidateQueries({queryKey: ['unread-notifications']});
      showDialog({
        tone: vars.status === 'ACTIVE' ? 'success' : 'info',
        badgeLabel: 'Team Membership',
        title:
          vars.status === 'ACTIVE'
            ? 'Invitation Accepted!'
            : 'Invitation Declined',
        message:
          vars.status === 'ACTIVE'
            ? 'You are now an active volunteer with this NGO team.'
            : 'The NGO invitation has been declined.',
        confirmLabel: 'OK',
      });
    },
    onError: err =>
      showDialog({
        tone: 'danger',
        title: 'Update Failed',
        message: (err as unknown as ApiError).message,
        confirmLabel: 'OK',
      }),
  });

  const completeDistMutation = useMutation({
    mutationFn: (id: number) => distributionsApi.complete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: ['my-distributions']});
      queryClient.invalidateQueries({queryKey: ['ngo-distributions']});
      queryClient.invalidateQueries({queryKey: ['notifications']});
      queryClient.invalidateQueries({queryKey: ['unread-notifications']});
      showDialog({
        tone: 'success',
        badgeLabel: 'Delivery Recorded',
        title: 'Distribution Delivered!',
        message: 'Thank you for completing this community food delivery.',
        confirmLabel: 'Done',
      });
    },
  });

  const profile = profileQuery.data;
  const memberships = membershipsQuery.data ?? [];
  const distributions = distributionsQuery.data ?? [];

  return (
    <SafeAreaView style={styles.safe}>
      <AppHeader title="Volunteer Portal" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        {profileQuery.isLoading ? (
          <LoadingSkeleton height={120} />
        ) : !profile ? (
          <View style={[styles.card, shadows.card]}>
            <Text style={styles.sectionTitle}>Become a Volunteer</Text>
            <AppInput
              label="Short Bio"
              placeholder="Available weekends in Hyderabad"
              value={bio}
              onChangeText={setBio}
            />
            <PrimaryButton
              title="Register Volunteer Profile"
              loading={registerMutation.isPending}
              onPress={() => registerMutation.mutate()}
            />
          </View>
        ) : (
          <>
            <View style={[styles.card, shadows.card]}>
              <View style={styles.rowBetween}>
                <Text style={styles.sectionTitle}>Availability</Text>
                <StatusBadge label={profile.verification_status} />
              </View>
              <View style={styles.chips}>
                {AVAILABILITIES.map(av => {
                  const active = profile.availability === av;
                  return (
                    <Pressable
                      key={av}
                      onPress={() => updateAvailabilityMutation.mutate(av)}
                      style={[styles.chip, active && styles.chipActive]}>
                      <Text
                        style={[
                          styles.chipText,
                          active && styles.chipTextActive,
                        ]}>
                        {av}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <Text style={styles.sectionTitle}>
              NGO Memberships ({memberships.length})
            </Text>
            {memberships.length === 0 ? (
              <EmptyState
                title="No NGO memberships"
                description="NGO invitations will appear here."
              />
            ) : (
              memberships.map(m => (
                <View key={m.id} style={[styles.card, shadows.card]}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle}>
                      NGO #{m.ngo_id} · {m.role}
                    </Text>
                    <StatusBadge label={m.status} />
                  </View>
                  {m.status === 'PENDING' ? (
                    <View style={styles.row}>
                      <SecondaryButton
                        title="Reject"
                        onPress={() =>
                          respondMembershipMutation.mutate({
                            ngoId: m.ngo_id,
                            membershipId: m.id,
                            status: 'REJECTED',
                          })
                        }
                        style={styles.half}
                      />
                      <PrimaryButton
                        title="Accept"
                        onPress={() =>
                          respondMembershipMutation.mutate({
                            ngoId: m.ngo_id,
                            membershipId: m.id,
                            status: 'ACTIVE',
                          })
                        }
                        style={styles.half}
                      />
                    </View>
                  ) : null}
                </View>
              ))
            )}

            <Text style={styles.sectionTitle}>
              Assigned Distributions ({distributions.length})
            </Text>
            {distributions.map(dist => (
              <View key={dist.id} style={[styles.card, shadows.card]}>
                <View style={styles.rowBetween}>
                  <Text style={styles.cardTitle}>
                    Distribution #{dist.id} · Qty {dist.quantity}
                  </Text>
                  <StatusBadge label={dist.status} />
                </View>
                {dist.delivery_address ? (
                  <Text style={styles.meta}>{dist.delivery_address}</Text>
                ) : null}
                {dist.status === 'ASSIGNED' || dist.status === 'PENDING' ? (
                  <PrimaryButton
                    title="Mark Delivered"
                    onPress={() => completeDistMutation.mutate(dist.id)}
                    style={styles.mt}
                  />
                ) : null}
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: colors.background},
  content: {padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl},
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: {...typography.h3, marginBottom: spacing.sm},
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  cardTitle: {...typography.bodyMedium},
  meta: {...typography.caption, marginBottom: spacing.sm},
  chips: {flexDirection: 'row', gap: spacing.sm},
  chip: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.full,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  chipActive: {backgroundColor: colors.primaryGreen, borderColor: colors.primaryGreen},
  chipText: {...typography.caption, fontWeight: '700'},
  chipTextActive: {color: colors.white},
  row: {flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm},
  half: {flex: 1},
  mt: {marginTop: spacing.sm},
});

