import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { donationsApi } from '../../../api/endpoints/donations.api';
import { ngosApi } from '../../../api/endpoints/ngos.api';
import { ApiError } from '../../../api/interceptors';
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
import { useCurrentLocation } from '../../../hooks/useCurrentLocation';
import { AppStackParamList } from '../../../navigation/AppNavigator';
import { colors, radius, shadows, spacing, typography } from '../../../theme/tokens';

type Props = NativeStackScreenProps<AppStackParamList, 'NgoPortal'>;

export const NgoPortalScreen: React.FC<Props> = ({ navigation }) => {
  const queryClient = useQueryClient();
  const { showDialog } = useFeedbackDialog();
  const { coords } = useCurrentLocation();
  const [showRegister, setShowRegister] = useState(false);
  const [name, setName] = useState('');
  const [regNo, setRegNo] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [address, setAddress] = useState('');

  const myNgosQuery = useQuery({
    queryKey: ['my-ngos'],
    queryFn: () => ngosApi.getMyNgos(),
  });

  const verifiedNgosQuery = useQuery({
    queryKey: ['verified-ngos'],
    queryFn: () => ngosApi.listVerified(undefined, 0, 20),
  });

  const donationsQuery = useQuery({
    queryKey: ['food-donations'],
    queryFn: () => donationsApi.list(0, 20),
  });

  const registerMutation = useMutation({
    mutationFn: () =>
      ngosApi.register({
        name: name.trim(),
        registration_number: regNo.trim(),
        contact_person: contactPerson.trim(),
        contact_email: contactEmail.trim(),
        contact_phone: contactPhone.trim(),
        address_line: address.trim(),
        city: 'Hyderabad',
        state: 'Telangana',
        postal_code: '500001',
        latitude: coords.latitude,
        longitude: coords.longitude,
      }),
    onSuccess: () => {
      setShowRegister(false);
      queryClient.invalidateQueries({ queryKey: ['my-ngos'] });
      showDialog({
        tone: 'success',
        badgeLabel: 'NGO Submitted',
        title: 'NGO Registered!',
        message: 'Your NGO application is pending administrator verification.',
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

  const myNgos = myNgosQuery.data ?? [];
  const verifiedNgos = verifiedNgosQuery.data ?? [];
  const donations = donationsQuery.data ?? [];

  return (
    <SafeAreaView style={styles.safe}>
      <AppHeader
        title="NGO Portal"
        onBack={() => navigation.goBack()}
        rightSlot={
          <SecondaryButton
            title={showRegister ? 'Close' : 'Register'}
            onPress={() => setShowRegister(s => !s)}
          />
        }
      />

      <ScrollView contentContainerStyle={styles.content}>
        {showRegister ? (
          <View style={[styles.card, shadows.card]}>
            <Text style={styles.sectionTitle}>Register NGO</Text>
            <AppInput label="Organization Name" value={name} onChangeText={setName} />
            <AppInput label="Registration Number" value={regNo} onChangeText={setRegNo} />
            <AppInput label="Contact Person" value={contactPerson} onChangeText={setContactPerson} />
            <AppInput label="Contact Email" value={contactEmail} onChangeText={setContactEmail} autoCapitalize="none" />
            <AppInput label="Contact Phone" value={contactPhone} onChangeText={setContactPhone} />
            <AppInput label="Address Line" value={address} onChangeText={setAddress} />
            <PrimaryButton
              title="Submit NGO Registration"
              loading={registerMutation.isPending}
              onPress={() => registerMutation.mutate()}
            />
          </View>
        ) : null}

        <Text style={styles.sectionTitle}>My NGOs</Text>
        {myNgosQuery.isLoading ? (
          <LoadingSkeleton height={90} />
        ) : myNgos.length === 0 ? (
          <EmptyState
            title="No NGOs managed yet"
            description="Register an NGO to coordinate assisted food donations and volunteers."
          />
        ) : (
          myNgos.map(ngo => (
            <View key={ngo.id} style={[styles.card, shadows.card]}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>{ngo.name}</Text>
                <StatusBadge label={ngo.verification_status} />
              </View>
              <Text style={styles.meta}>
                {ngo.city}, {ngo.state} · Reg: {ngo.registration_number}
              </Text>
            </View>
          ))
        )}

        <Text style={styles.sectionTitle}>Verified NGOs ({verifiedNgos.length})</Text>
        {verifiedNgos.map(ngo => (
          <View key={ngo.id} style={[styles.card, shadows.card]}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>{ngo.name}</Text>
              <StatusBadge label={ngo.verification_status} />
            </View>
            <Text style={styles.meta}>
              {ngo.address_line}, {ngo.city}
            </Text>
          </View>
        ))}

        <Text style={styles.sectionTitle}>Recent Donations ({donations.length})</Text>
        {donations.map(don => (
          <View key={don.id} style={[styles.card, shadows.card]}>
            <View style={styles.rowBetween}>
              <Text style={styles.cardTitle}>Donation #{don.id}</Text>
              <StatusBadge label={don.status} />
            </View>
            <Text style={styles.meta}>
              Listing #{don.food_listing_id} · Qty: {don.quantity}
            </Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  sectionTitle: { ...typography.h3, marginTop: spacing.sm },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  cardTitle: { ...typography.bodyMedium, flex: 1 },
  meta: { ...typography.caption },
});

