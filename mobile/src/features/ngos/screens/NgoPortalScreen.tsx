import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {
  Building2,
  MapPin,
  Pencil,
  Plus,
  Send,
  Trash2,
  Truck,
  Users,
} from 'lucide-react-native';

import {
  distributionsApi,
  FoodDistribution,
} from '../../../api/endpoints/distributions.api';
import {donationsApi, FoodDonation} from '../../../api/endpoints/donations.api';
import {
  MembershipItem,
  ngosApi,
  NGOUpdatePayload,
} from '../../../api/endpoints/ngos.api';
import {
  VolunteerProfile,
  volunteersApi,
} from '../../../api/endpoints/volunteers.api';
import {ApiError} from '../../../api/interceptors';
import {
  AppHeader,
  AppInput,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
  useFeedbackDialog,
} from '../../../components/common';
import {useCurrentLocation} from '../../../hooks/useCurrentLocation';
import {AppStackParamList} from '../../../navigation/AppNavigator';
import {useAuthStore} from '../../../store/authStore';
import {colors, radius, shadows, spacing, typography} from '../../../theme/tokens';
import {NGO} from '../../../types/models';

type Props = NativeStackScreenProps<AppStackParamList, 'NgoPortal'>;
type PortalTab = 'manage' | 'operations' | 'directory';
type InviteRole = 'VOLUNTEER' | 'COORDINATOR';

export const NgoPortalScreen: React.FC<Props> = ({navigation}) => {
  const queryClient = useQueryClient();
  const {showDialog} = useFeedbackDialog();
  const currentUser = useAuthStore(s => s.user);
  const {
    coords,
    hasGpsFix,
    placeName,
    cityName,
    stateName,
    postalCode: geoPostalCode,
    fullAddress,
    refreshLocation,
  } = useCurrentLocation();

  const [tab, setTab] = useState<PortalTab>('manage');
  const [selectedNgoId, setSelectedNgoId] = useState<number | null>(null);
  const [showRegisterForm, setShowRegisterForm] = useState(false);

  // Registration form fields (auto-filled from GPS once resolved)
  const [name, setName] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [description, setDescription] = useState('');
  const [contactPerson, setContactPerson] = useState(
    currentUser?.full_name ?? '',
  );
  const [contactEmail, setContactEmail] = useState(currentUser?.email ?? '');
  const [contactPhone, setContactPhone] = useState(currentUser?.phone ?? '');
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('');
  const [stateValue, setStateValue] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const geoPrefilledRef = useRef(false);

  // Team invite fields
  const [volunteerIdInput, setVolunteerIdInput] = useState('');
  const [inviteRole, setInviteRole] = useState<InviteRole>('VOLUNTEER');

  // Edit NGO modal fields
  const [editingNgo, setEditingNgo] = useState<NGO | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editContactPhone, setEditContactPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editOperationalStatus, setEditOperationalStatus] = useState<
    'ACTIVE' | 'INACTIVE'
  >('ACTIVE');

  // Schedule distribution modal fields
  const [distTargetDonation, setDistTargetDonation] =
    useState<FoodDonation | null>(null);
  const [distQuantity, setDistQuantity] = useState('1');
  const [distRecipientId, setDistRecipientId] = useState(
    currentUser ? String(currentUser.id) : '',
  );
  const [distAddress, setDistAddress] = useState('');
  const [distNotes, setDistNotes] = useState('');

  // Assign volunteer modal fields
  const [assignTargetDist, setAssignTargetDist] =
    useState<FoodDistribution | null>(null);
  const [assignVolunteerId, setAssignVolunteerId] = useState('');

  // Directory filter
  const [directoryCityFilter, setDirectoryCityFilter] = useState('');

  useEffect(() => {
    if (!hasGpsFix || geoPrefilledRef.current) {
      return;
    }
    if (cityName || stateName || geoPostalCode || fullAddress) {
      geoPrefilledRef.current = true;
      if (!addressLine && fullAddress) {
        setAddressLine(fullAddress);
      }
      if (!city && cityName) {
        setCity(cityName);
      }
      if (!stateValue && stateName) {
        setStateValue(stateName);
      }
      if (!postalCode && geoPostalCode) {
        setPostalCode(geoPostalCode);
      }
    }
  }, [
    addressLine,
    city,
    cityName,
    fullAddress,
    geoPostalCode,
    hasGpsFix,
    postalCode,
    stateName,
    stateValue,
  ]);

  const myNgosQuery = useQuery({
    queryKey: ['my-ngos'],
    queryFn: () => ngosApi.getMyNgos(),
  });

  const myNgos = useMemo(() => myNgosQuery.data ?? [], [myNgosQuery.data]);
  const activeNgo = useMemo(
    () => myNgos.find(n => n.id === selectedNgoId) ?? myNgos[0] ?? null,
    [myNgos, selectedNgoId],
  );

  const membersQuery = useQuery({
    queryKey: ['ngo-members', activeNgo?.id],
    queryFn: () => ngosApi.listMembers(activeNgo!.id),
    enabled: Boolean(activeNgo),
  });

  const volunteersQuery = useQuery({
    queryKey: ['available-volunteers'],
    queryFn: () => volunteersApi.listVolunteers(0, 30),
    enabled: Boolean(activeNgo),
    retry: false,
  });

  const donationsQuery = useQuery({
    queryKey: ['ngo-donations'],
    queryFn: () => donationsApi.list(0, 30),
    enabled: Boolean(activeNgo),
  });

  const distributionsQuery = useQuery({
    queryKey: ['ngo-distributions'],
    queryFn: () => distributionsApi.list(0, 30),
    enabled: Boolean(activeNgo),
  });

  const directoryQuery = useQuery({
    queryKey: ['verified-ngos', directoryCityFilter.trim()],
    queryFn: () =>
      ngosApi.listVerified(directoryCityFilter.trim() || undefined, 0, 30),
  });

  const invalidateNgoQueries = () => {
    queryClient.invalidateQueries({queryKey: ['my-ngos']});
    queryClient.invalidateQueries({queryKey: ['verified-ngos']});
    queryClient.invalidateQueries({queryKey: ['notifications']});
    queryClient.invalidateQueries({queryKey: ['unread-notifications']});
  };

  const registerMutation = useMutation({
    mutationFn: () =>
      ngosApi.register({
        name: name.trim(),
        registration_number: regNumber.trim(),
        description: description.trim() || undefined,
        contact_person: contactPerson.trim(),
        contact_email: contactEmail.trim(),
        contact_phone: contactPhone.trim(),
        address_line: addressLine.trim(),
        city: city.trim(),
        state: stateValue.trim(),
        postal_code: postalCode.trim(),
        country: 'India',
        latitude: coords.latitude,
        longitude: coords.longitude,
      }),
    onSuccess: created => {
      invalidateNgoQueries();
      setSelectedNgoId(created.id);
      setShowRegisterForm(false);
      setName('');
      setRegNumber('');
      setDescription('');
      showDialog({
        tone: 'success',
        badgeLabel: 'NGO Submitted',
        title: 'Registration Received!',
        message: `"${created.name}" is registered (${created.verification_status}). You can start adding team members now.`,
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

  const updateNgoMutation = useMutation({
    mutationFn: ({
      ngoId,
      payload,
    }: {
      ngoId: number;
      payload: NGOUpdatePayload;
    }) => ngosApi.update(ngoId, payload),
    onSuccess: () => {
      invalidateNgoQueries();
      setEditingNgo(null);
      showDialog({
        tone: 'success',
        badgeLabel: 'Profile Saved',
        title: 'NGO Updated!',
        message: 'Your organization details and availability status are saved.',
        confirmLabel: 'Done',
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

  const inviteMutation = useMutation({
    mutationFn: ({ngoId, volunteerId}: {ngoId: number; volunteerId: number}) =>
      ngosApi.inviteVolunteer(ngoId, volunteerId, inviteRole),
    onSuccess: () => {
      setVolunteerIdInput('');
      queryClient.invalidateQueries({queryKey: ['ngo-members', activeNgo?.id]});
      queryClient.invalidateQueries({queryKey: ['notifications']});
      queryClient.invalidateQueries({queryKey: ['unread-notifications']});
      showDialog({
        tone: 'success',
        badgeLabel: 'Team Invite Sent',
        title: 'Volunteer Invited!',
        message:
          'Invitation delivered. They can accept it from Volunteer Portal.',
        confirmLabel: 'OK',
      });
    },
    onError: err =>
      showDialog({
        tone: 'danger',
        title: 'Invite Failed',
        message: (err as unknown as ApiError).message,
        confirmLabel: 'OK',
      }),
  });

  const removeMemberMutation = useMutation({
    mutationFn: ({ngoId, membershipId}: {ngoId: number; membershipId: number}) =>
      ngosApi.removeMember(ngoId, membershipId),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: ['ngo-members', activeNgo?.id]});
      showDialog({
        tone: 'info',
        badgeLabel: 'Team Updated',
        title: 'Member Removed',
        message: 'Volunteer membership has been removed from this NGO.',
        confirmLabel: 'OK',
      });
    },
    onError: err =>
      showDialog({
        tone: 'danger',
        title: 'Remove Failed',
        message: (err as unknown as ApiError).message,
        confirmLabel: 'OK',
      }),
  });

  const createDistMutation = useMutation({
    mutationFn: () => {
      if (!distTargetDonation) {
        throw new Error('No donation selected.');
      }
      return distributionsApi.create({
        donation_id: distTargetDonation.id,
        recipient_id: Math.max(1, Number(distRecipientId) || 1),
        quantity: Math.max(1, Number(distQuantity) || 1),
        delivery_address: distAddress.trim() || undefined,
        recipient_notes: distNotes.trim() || undefined,
      });
    },
    onSuccess: created => {
      setDistTargetDonation(null);
      setDistNotes('');
      queryClient.invalidateQueries({queryKey: ['ngo-distributions']});
      queryClient.invalidateQueries({queryKey: ['my-distributions']});
      queryClient.invalidateQueries({queryKey: ['notifications']});
      queryClient.invalidateQueries({queryKey: ['unread-notifications']});
      showDialog({
        tone: 'success',
        badgeLabel: 'Distribution Scheduled',
        title: 'Relief Dispatch Created!',
        message: `Distribution #${created.id} for ${created.quantity} units is queued. Assign a volunteer below.`,
        confirmLabel: 'OK',
      });
    },
    onError: err =>
      showDialog({
        tone: 'danger',
        title: 'Distribution Failed',
        message: (err as unknown as ApiError).message,
        confirmLabel: 'OK',
      }),
  });

  const assignVolunteerMutation = useMutation({
    mutationFn: ({
      distributionId,
      volunteerId,
    }: {
      distributionId: number;
      volunteerId: number;
    }) => distributionsApi.assignVolunteer(distributionId, volunteerId),
    onSuccess: updated => {
      setAssignTargetDist(null);
      setAssignVolunteerId('');
      queryClient.invalidateQueries({queryKey: ['ngo-distributions']});
      queryClient.invalidateQueries({queryKey: ['my-distributions']});
      queryClient.invalidateQueries({queryKey: ['notifications']});
      queryClient.invalidateQueries({queryKey: ['unread-notifications']});
      showDialog({
        tone: 'success',
        badgeLabel: 'Volunteer Assigned',
        title: 'Dispatch Assigned!',
        message: `Volunteer #${updated.volunteer_id} has been assigned to Distribution #${updated.id}.`,
        confirmLabel: 'Done',
      });
    },
    onError: err =>
      showDialog({
        tone: 'danger',
        title: 'Assignment Failed',
        message: (err as unknown as ApiError).message,
        confirmLabel: 'OK',
      }),
  });

  const completeDistMutation = useMutation({
    mutationFn: (distributionId: number) =>
      distributionsApi.complete(distributionId),
    onSuccess: completed => {
      queryClient.invalidateQueries({queryKey: ['ngo-distributions']});
      queryClient.invalidateQueries({queryKey: ['ngo-donations']});
      queryClient.invalidateQueries({queryKey: ['my-distributions']});
      queryClient.invalidateQueries({queryKey: ['notifications']});
      queryClient.invalidateQueries({queryKey: ['unread-notifications']});
      showDialog({
        tone: 'success',
        badgeLabel: 'Relief Delivered',
        title: 'Delivery Completed!',
        message: `Distribution #${completed.id} (${completed.quantity} units) is marked delivered.`,
        confirmLabel: 'Done',
      });
    },
    onError: err =>
      showDialog({
        tone: 'danger',
        title: 'Completion Failed',
        message: (err as unknown as ApiError).message,
        confirmLabel: 'OK',
      }),
  });

  const myNgoIdSet = useMemo(() => new Set(myNgos.map(n => n.id)), [myNgos]);
  const ngoDonations = useMemo(
    () => (donationsQuery.data ?? []).filter(d => myNgoIdSet.has(d.ngo_id)),
    [donationsQuery.data, myNgoIdSet],
  );
  const ngoDonationIdSet = useMemo(
    () => new Set(ngoDonations.map(d => d.id)),
    [ngoDonations],
  );
  const ngoDistributions = useMemo(
    () =>
      (distributionsQuery.data ?? []).filter(dist =>
        ngoDonationIdSet.has(dist.donation_id),
      ),
    [distributionsQuery.data, ngoDonationIdSet],
  );

  const members: MembershipItem[] = membersQuery.data ?? [];
  const activeMembers = members.filter(m => m.status === 'ACTIVE');
  const availableVolunteers: VolunteerProfile[] = volunteersQuery.data ?? [];
  const verifiedNgos: NGO[] = directoryQuery.data ?? [];

  const canSubmitRegister =
    name.trim().length > 1 &&
    regNumber.trim().length > 1 &&
    contactPerson.trim().length > 1 &&
    contactEmail.trim().length > 3 &&
    contactPhone.trim().length > 5 &&
    addressLine.trim().length > 2 &&
    city.trim().length > 1 &&
    stateValue.trim().length > 1 &&
    postalCode.trim().length > 2;

  const openEditModal = (ngo: NGO) => {
    setEditingNgo(ngo);
    setEditName(ngo.name);
    setEditDescription(ngo.description ?? '');
    setEditContactPhone(ngo.contact_phone);
    setEditAddress(ngo.address_line);
    setEditOperationalStatus(
      ngo.operational_status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    );
  };

  const openDistModal = (don: FoodDonation) => {
    setDistTargetDonation(don);
    const allocated = ngoDistributions
      .filter(d => d.donation_id === don.id && d.status !== 'CANCELLED')
      .reduce((acc, cur) => acc + cur.quantity, 0);
    setDistQuantity(String(Math.max(1, don.quantity - allocated)));
    setDistRecipientId(currentUser ? String(currentUser.id) : '');
    setDistAddress(activeNgo?.address_line || fullAddress || '');
    setDistNotes('');
  };

  return (
    <SafeAreaView style={styles.safe}>
      <AppHeader
        title="NGO Portal"
        subtitle={
          placeName
            ? `Relief Operations · ${placeName}`
            : 'NGO Management & Relief Ops'
        }
        onBack={() => navigation.goBack()}
      />

      <View style={styles.segmentRow}>
        {(
          [
            {key: 'manage', label: 'My NGO'},
            {key: 'operations', label: `Relief (${ngoDonations.length})`},
            {key: 'directory', label: `Directory (${verifiedNgos.length})`},
          ] as Array<{key: PortalTab; label: string}>
        ).map(seg => {
          const active = tab === seg.key;
          return (
            <Pressable
              key={seg.key}
              onPress={() => setTab(seg.key)}
              style={[styles.segment, active && styles.segmentActive]}>
              <Text
                style={[styles.segmentText, active && styles.segmentTextActive]}>
                {seg.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={
              myNgosQuery.isRefetching ||
              donationsQuery.isRefetching ||
              directoryQuery.isRefetching
            }
            onRefresh={() => {
              myNgosQuery.refetch();
              directoryQuery.refetch();
              if (activeNgo) {
                membersQuery.refetch();
                donationsQuery.refetch();
                distributionsQuery.refetch();
              }
            }}
          />
        }>
        {tab === 'manage' ? (
          myNgosQuery.isLoading ? (
            <LoadingSkeleton height={160} />
          ) : myNgos.length === 0 || showRegisterForm ? (
            <View style={[styles.card, shadows.card]}>
              <View style={styles.rowBetween}>
                <Text style={styles.sectionTitle}>Register Your NGO</Text>
                {myNgos.length > 0 ? (
                  <Pressable onPress={() => setShowRegisterForm(false)}>
                    <Text style={styles.linkText}>Cancel</Text>
                  </Pressable>
                ) : null}
              </View>
              <View style={styles.locationBanner}>
                <MapPin size={15} color={colors.primaryGreen} />
                <Text style={styles.locationBannerText} numberOfLines={1}>
                  {hasGpsFix
                    ? `${placeName ?? `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`}`
                    : 'Tap refresh to auto-fill city from present GPS'}
                </Text>
                <Pressable onPress={() => refreshLocation()}>
                  <Text style={styles.linkText}>Refresh GPS</Text>
                </Pressable>
              </View>
              <AppInput
                label="Organization Name *"
                placeholder="AharaLoop Seva Foundation"
                value={name}
                onChangeText={setName}
              />
              <AppInput
                label="Registration Number *"
                placeholder="NGO-TG-2026-001"
                value={regNumber}
                onChangeText={setRegNumber}
              />
              <AppInput
                label="Description"
                placeholder="Community kitchen and daily surplus rescue drives"
                value={description}
                onChangeText={setDescription}
              />
              <AppInput
                label="Contact Person *"
                placeholder="Coordinator full name"
                value={contactPerson}
                onChangeText={setContactPerson}
              />
              <AppInput
                label="Contact Email *"
                placeholder="ngo@example.org"
                keyboardType="email-address"
                autoCapitalize="none"
                value={contactEmail}
                onChangeText={setContactEmail}
              />
              <AppInput
                label="Contact Phone *"
                placeholder="+919876543210"
                keyboardType="phone-pad"
                value={contactPhone}
                onChangeText={setContactPhone}
              />
              <AppInput
                label="Address Line *"
                placeholder="Street, area or community hub"
                value={addressLine}
                onChangeText={setAddressLine}
              />
              <View style={styles.twoCol}>
                <View style={styles.half}>
                  <AppInput
                    label="City *"
                    placeholder="Hyderabad"
                    value={city}
                    onChangeText={setCity}
                  />
                </View>
                <View style={styles.half}>
                  <AppInput
                    label="Postal Code *"
                    placeholder="500081"
                    value={postalCode}
                    onChangeText={setPostalCode}
                  />
                </View>
              </View>
              <AppInput
                label="State *"
                placeholder="Telangana"
                value={stateValue}
                onChangeText={setStateValue}
              />
              <PrimaryButton
                title="Register NGO"
                disabled={!canSubmitRegister}
                loading={registerMutation.isPending}
                onPress={() => registerMutation.mutate()}
              />
            </View>
          ) : activeNgo ? (
            <>
              <View style={styles.selectorRow}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.selectorList}>
                  {myNgos.map(n => {
                    const selected = n.id === activeNgo.id;
                    return (
                      <Pressable
                        key={n.id}
                        onPress={() => setSelectedNgoId(n.id)}
                        style={[
                          styles.selectorChip,
                          selected && styles.selectorChipActive,
                        ]}>
                        <Text
                          style={[
                            styles.selectorText,
                            selected && styles.selectorTextActive,
                          ]}>
                          {n.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                  <Pressable
                    onPress={() => setShowRegisterForm(true)}
                    style={styles.addChip}>
                    <Plus size={14} color={colors.primaryGreen} />
                    <Text style={styles.addChipText}>Add NGO</Text>
                  </Pressable>
                </ScrollView>
              </View>

              <View style={[styles.card, shadows.card]}>
                <View style={styles.rowBetween}>
                  <View style={styles.iconTitle}>
                    <Building2 size={18} color={colors.primaryGreen} />
                    <Text style={styles.ngoName}>{activeNgo.name}</Text>
                  </View>
                  <StatusBadge label={activeNgo.verification_status} />
                </View>
                <Text style={styles.metaText}>
                  Reg: {activeNgo.registration_number} · Status:{' '}
                  {activeNgo.operational_status}
                </Text>
                <Text style={styles.metaText}>
                  {activeNgo.address_line}, {activeNgo.city}, {activeNgo.state}{' '}
                  {activeNgo.postal_code}
                </Text>
                {activeNgo.description ? (
                  <Text style={styles.descText}>{activeNgo.description}</Text>
                ) : null}

                <View style={styles.switchRow}>
                  <View style={styles.switchLabelWrap}>
                    <Text style={styles.switchTitle}>Accepting Bulk Donations</Text>
                    <Text style={styles.switchSub}>
                      Allow partner donors to coordinate pickups with your NGO
                    </Text>
                  </View>
                  <Switch
                    value={activeNgo.is_accepting_donations}
                    onValueChange={val =>
                      updateNgoMutation.mutate({
                        ngoId: activeNgo.id,
                        payload: {is_accepting_donations: val},
                      })
                    }
                    trackColor={{true: colors.primaryGreen}}
                  />
                </View>

                <View style={styles.buttonRow}>
                  <SecondaryButton
                    title="Edit Details"
                    onPress={() => openEditModal(activeNgo)}
                    style={styles.half}
                  />
                  {activeNgo.verification_status === 'VERIFIED' ? (
                    <PrimaryButton
                      title="Browse Surplus"
                      onPress={() =>
                        navigation.navigate('MainTabs', {screen: 'Explore'})
                      }
                      style={styles.half}
                    />
                  ) : null}
                </View>
              </View>

              <View style={[styles.card, shadows.card]}>
                <View style={styles.rowBetween}>
                  <View style={styles.iconTitle}>
                    <Users size={18} color={colors.primaryGreen} />
                    <Text style={styles.sectionTitleCompact}>
                      NGO Team ({members.length})
                    </Text>
                  </View>
                  <Pencil size={14} color={colors.textSecondary} />
                </View>

                {membersQuery.isLoading ? (
                  <LoadingSkeleton height={64} />
                ) : members.length === 0 ? (
                  <Text style={styles.metaText}>
                    No volunteers invited yet. Pick or enter a Volunteer ID below.
                  </Text>
                ) : (
                  members.map(mem => (
                    <View key={mem.id} style={styles.memberRow}>
                      <View style={styles.memberInfo}>
                        <Text style={styles.memberTitle}>
                          Volunteer #{mem.volunteer_id} · {mem.role}
                        </Text>
                        <Text style={styles.metaText}>
                          {mem.joined_at
                            ? `Joined ${new Date(mem.joined_at).toLocaleDateString()}`
                            : 'Invitation pending'}
                        </Text>
                      </View>
                      <StatusBadge label={mem.status} />
                      <Pressable
                        onPress={() =>
                          showDialog({
                            tone: 'warning',
                            title: 'Remove Team Member?',
                            message: `Remove Volunteer #${mem.volunteer_id} from ${activeNgo.name}?`,
                            confirmLabel: 'Remove',
                            onConfirm: () =>
                              removeMemberMutation.mutate({
                                ngoId: activeNgo.id,
                                membershipId: mem.id,
                              }),
                            secondaryLabel: 'Cancel',
                          })
                        }
                        hitSlop={8}>
                        <Trash2 size={16} color={colors.danger} />
                      </Pressable>
                    </View>
                  ))
                )}

                <Text style={styles.subHeader}>Invite Volunteer</Text>
                {availableVolunteers.length > 0 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.volunteerStrip}>
                    {availableVolunteers.map(v => {
                      const picked = volunteerIdInput === String(v.id);
                      return (
                        <Pressable
                          key={v.id}
                          onPress={() => setVolunteerIdInput(String(v.id))}
                          style={[
                            styles.volCardChip,
                            picked && styles.volCardChipActive,
                          ]}>
                          <Text
                            style={[
                              styles.volCardTitle,
                              picked && styles.volCardTitleActive,
                            ]}>
                            Volunteer #{v.id}
                          </Text>
                          <Text style={styles.volCardMeta} numberOfLines={1}>
                            {v.availability} · {v.preferred_travel_distance_km} km
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                ) : null}

                <View style={styles.roleRow}>
                  {(['VOLUNTEER', 'COORDINATOR'] as InviteRole[]).map(role => {
                    const active = inviteRole === role;
                    return (
                      <Pressable
                        key={role}
                        onPress={() => setInviteRole(role)}
                        style={[
                          styles.rolePill,
                          active && styles.rolePillActive,
                        ]}>
                        <Text
                          style={[
                            styles.rolePillText,
                            active && styles.rolePillTextActive,
                          ]}>
                          {role}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <AppInput
                  label="Volunteer ID"
                  keyboardType="number-pad"
                  placeholder="Tap a volunteer above or enter ID"
                  value={volunteerIdInput}
                  onChangeText={setVolunteerIdInput}
                />
                <PrimaryButton
                  title="Send Team Invite"
                  disabled={!volunteerIdInput.trim()}
                  loading={inviteMutation.isPending}
                  onPress={() =>
                    inviteMutation.mutate({
                      ngoId: activeNgo.id,
                      volunteerId: Number(volunteerIdInput),
                    })
                  }
                />
              </View>
            </>
          ) : null
        ) : tab === 'operations' ? (
          !activeNgo ? (
            <EmptyState
              title="Register an NGO First"
              description="Create your NGO profile in the My NGO tab to coordinate bulk food rescues and relief distributions."
              actionLabel="Go to My NGO"
              onAction={() => setTab('manage')}
            />
          ) : (
            <>
              <View style={styles.summaryBar}>
                <View style={[styles.statBox, shadows.card]}>
                  <Text style={styles.statVal}>{ngoDonations.length}</Text>
                  <Text style={styles.statLabel}>Donations</Text>
                </View>
                <View style={[styles.statBox, shadows.card]}>
                  <Text style={styles.statVal}>{ngoDistributions.length}</Text>
                  <Text style={styles.statLabel}>Distributions</Text>
                </View>
                <View style={[styles.statBox, shadows.card]}>
                  <Text style={styles.statVal}>{activeMembers.length}</Text>
                  <Text style={styles.statLabel}>Active Staff</Text>
                </View>
              </View>

              <View style={styles.rowBetween}>
                <Text style={styles.sectionTitle}>Bulk Food Donations</Text>
                {activeNgo.verification_status === 'VERIFIED' ? (
                  <Pressable
                    onPress={() =>
                      navigation.navigate('MainTabs', {screen: 'Explore'})
                    }>
                    <Text style={styles.linkText}>+ Request Surplus</Text>
                  </Pressable>
                ) : null}
              </View>

              {donationsQuery.isLoading ? (
                <LoadingSkeleton height={110} />
              ) : ngoDonations.length === 0 ? (
                <EmptyState
                  title="No bulk donations yet"
                  description="Open any Assisted or Both surplus listing in Explore and tap Request NGO Donation."
                  actionLabel="Browse Surplus"
                  onAction={() =>
                    navigation.navigate('MainTabs', {screen: 'Explore'})
                  }
                />
              ) : (
                ngoDonations.map(don => {
                  const canSchedule =
                    don.status === 'ACCEPTED' ||
                    don.status === 'READY_FOR_COLLECTION' ||
                    don.status === 'COLLECTED';
                  return (
                    <View key={don.id} style={[styles.card, shadows.card]}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.ngoName}>
                          Donation #{don.id} · Listing #{don.food_listing_id}
                        </Text>
                        <StatusBadge label={don.status} />
                      </View>
                      <Text style={styles.metaText}>
                        Quantity: {don.quantity} portions · NGO #{don.ngo_id}
                      </Text>
                      {don.ngo_message ? (
                        <Text style={styles.descText}>{don.ngo_message}</Text>
                      ) : null}
                      {canSchedule ? (
                        <PrimaryButton
                          title="Schedule Relief Distribution"
                          onPress={() => openDistModal(don)}
                        />
                      ) : null}
                    </View>
                  );
                })
              )}

              <View style={styles.rowBetween}>
                <View style={styles.iconTitle}>
                  <Truck size={18} color={colors.primaryGreen} />
                  <Text style={styles.sectionTitleCompact}>
                    Distributions & Volunteer Dispatch
                  </Text>
                </View>
              </View>

              {distributionsQuery.isLoading ? (
                <LoadingSkeleton height={110} />
              ) : ngoDistributions.length === 0 ? (
                <EmptyState
                  title="No distributions scheduled"
                  description="Once a donor accepts your NGO request, schedule relief distributions here."
                />
              ) : (
                ngoDistributions.map(dist => (
                  <View key={dist.id} style={[styles.card, shadows.card]}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.ngoName}>
                        Dispatch #{dist.id} · {dist.quantity} units
                      </Text>
                      <StatusBadge label={dist.status} />
                    </View>
                    <Text style={styles.metaText}>
                      Donation #{dist.donation_id} · Volunteer:{' '}
                      {dist.volunteer_id
                        ? `#${dist.volunteer_id}`
                        : 'Unassigned'}
                    </Text>
                    {dist.delivery_address ? (
                      <Text style={styles.descText}>
                        To: {dist.delivery_address}
                      </Text>
                    ) : null}
                    <View style={styles.buttonRow}>
                      {dist.status === 'PENDING' ? (
                        <SecondaryButton
                          title="Assign Volunteer"
                          onPress={() => {
                            setAssignTargetDist(dist);
                            setAssignVolunteerId(
                              activeMembers[0]
                                ? String(activeMembers[0].volunteer_id)
                                : '',
                            );
                          }}
                          style={styles.half}
                        />
                      ) : null}
                      {dist.status === 'PENDING' ||
                      dist.status === 'ASSIGNED' ? (
                        <PrimaryButton
                          title="Mark Delivered"
                          loading={completeDistMutation.isPending}
                          onPress={() => completeDistMutation.mutate(dist.id)}
                          style={styles.half}
                        />
                      ) : null}
                    </View>
                  </View>
                ))
              )}
            </>
          )
        ) : (
          <>
            <View style={[styles.card, shadows.card]}>
              <AppInput
                label="Filter Verified NGOs by City"
                placeholder={cityName || 'Enter city (e.g. Hyderabad)'}
                value={directoryCityFilter}
                onChangeText={setDirectoryCityFilter}
              />
              {cityName && directoryCityFilter !== cityName ? (
                <Pressable
                  onPress={() => setDirectoryCityFilter(cityName)}
                  style={styles.cityQuickChip}>
                  <MapPin size={13} color={colors.primaryGreen} />
                  <Text style={styles.linkText}>Use My City ({cityName})</Text>
                </Pressable>
              ) : null}
            </View>

            {directoryQuery.isLoading ? (
              <LoadingSkeleton height={110} />
            ) : directoryQuery.error ? (
              <ErrorState
                message={(directoryQuery.error as unknown as ApiError).message}
                onRetry={() => directoryQuery.refetch()}
              />
            ) : verifiedNgos.length === 0 ? (
              <EmptyState
                title="No verified NGOs found"
                description="Verified NGO partners in this area will appear here."
              />
            ) : (
              verifiedNgos.map(ngo => (
                <View key={ngo.id} style={[styles.card, shadows.card]}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.ngoName}>{ngo.name}</Text>
                    <StatusBadge
                      label={
                        ngo.is_accepting_donations ? 'ACCEPTING' : 'PAUSED'
                      }
                      tone={ngo.is_accepting_donations ? 'success' : 'neutral'}
                    />
                  </View>
                  <Text style={styles.metaText}>
                    {ngo.address_line}, {ngo.city}, {ngo.state} ·{' '}
                    {ngo.contact_person}
                  </Text>
                  <Text style={styles.metaText}>{ngo.contact_phone}</Text>
                  {ngo.description ? (
                    <Text style={styles.descText}>{ngo.description}</Text>
                  ) : null}
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>

      {/* Edit NGO Modal */}
      <Modal
        transparent
        visible={editingNgo !== null}
        animationType="fade"
        onRequestClose={() => setEditingNgo(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, shadows.elevated]}>
            <Text style={styles.sectionTitle}>Edit NGO Details</Text>
            <AppInput
              label="Organization Name"
              value={editName}
              onChangeText={setEditName}
            />
            <AppInput
              label="Description"
              value={editDescription}
              onChangeText={setEditDescription}
            />
            <AppInput
              label="Contact Phone"
              keyboardType="phone-pad"
              value={editContactPhone}
              onChangeText={setEditContactPhone}
            />
            <AppInput
              label="Address Line"
              value={editAddress}
              onChangeText={setEditAddress}
            />
            <View style={styles.roleRow}>
              {(['ACTIVE', 'INACTIVE'] as const).map(op => {
                const active = editOperationalStatus === op;
                return (
                  <Pressable
                    key={op}
                    onPress={() => setEditOperationalStatus(op)}
                    style={[styles.rolePill, active && styles.rolePillActive]}>
                    <Text
                      style={[
                        styles.rolePillText,
                        active && styles.rolePillTextActive,
                      ]}>
                      {op}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.buttonRow}>
              <SecondaryButton
                title="Cancel"
                onPress={() => setEditingNgo(null)}
                style={styles.half}
              />
              <PrimaryButton
                title="Save"
                loading={updateNgoMutation.isPending}
                onPress={() =>
                  editingNgo &&
                  updateNgoMutation.mutate({
                    ngoId: editingNgo.id,
                    payload: {
                      name: editName.trim() || undefined,
                      description: editDescription.trim() || null,
                      contact_phone: editContactPhone.trim() || undefined,
                      address_line: editAddress.trim() || undefined,
                      operational_status: editOperationalStatus,
                    },
                  })
                }
                style={styles.half}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Schedule Distribution Modal */}
      <Modal
        transparent
        visible={distTargetDonation !== null}
        animationType="fade"
        onRequestClose={() => setDistTargetDonation(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, shadows.elevated]}>
            <Text style={styles.sectionTitle}>Schedule Relief Distribution</Text>
            <AppInput
              label="Quantity to Distribute"
              keyboardType="number-pad"
              value={distQuantity}
              onChangeText={setDistQuantity}
            />
            <AppInput
              label="Recipient User ID"
              placeholder="Beneficiary or Coordinator User ID"
              keyboardType="number-pad"
              value={distRecipientId}
              onChangeText={setDistRecipientId}
            />
            <AppInput
              label="Delivery Address"
              placeholder="Community kitchen or shelter address"
              value={distAddress}
              onChangeText={setDistAddress}
            />
            <AppInput
              label="Relief Notes (optional)"
              placeholder="Meal packets for evening shelter distribution"
              value={distNotes}
              onChangeText={setDistNotes}
            />
            <View style={styles.buttonRow}>
              <SecondaryButton
                title="Cancel"
                onPress={() => setDistTargetDonation(null)}
                style={styles.half}
              />
              <PrimaryButton
                title="Schedule"
                loading={createDistMutation.isPending}
                onPress={() => createDistMutation.mutate()}
                style={styles.half}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Assign Volunteer Modal */}
      <Modal
        transparent
        visible={assignTargetDist !== null}
        animationType="fade"
        onRequestClose={() => setAssignTargetDist(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, shadows.elevated]}>
            <View style={styles.iconTitle}>
              <Send size={16} color={colors.primaryGreen} />
              <Text style={styles.sectionTitleCompact}>
                Assign Volunteer to Dispatch #{assignTargetDist?.id}
              </Text>
            </View>
            {activeMembers.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.volunteerStrip}>
                {activeMembers.map(mem => {
                  const picked = assignVolunteerId === String(mem.volunteer_id);
                  return (
                    <Pressable
                      key={mem.id}
                      onPress={() =>
                        setAssignVolunteerId(String(mem.volunteer_id))
                      }
                      style={[
                        styles.volCardChip,
                        picked && styles.volCardChipActive,
                      ]}>
                      <Text
                        style={[
                          styles.volCardTitle,
                          picked && styles.volCardTitleActive,
                        ]}>
                        Volunteer #{mem.volunteer_id}
                      </Text>
                      <Text style={styles.volCardMeta}>{mem.role}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : (
              <Text style={styles.metaText}>
                Invite and activate a volunteer in My NGO first, or enter an active team Volunteer ID.
              </Text>
            )}
            <AppInput
              label="Active Volunteer ID"
              keyboardType="number-pad"
              value={assignVolunteerId}
              onChangeText={setAssignVolunteerId}
            />
            <View style={styles.buttonRow}>
              <SecondaryButton
                title="Cancel"
                onPress={() => setAssignTargetDist(null)}
                style={styles.half}
              />
              <PrimaryButton
                title="Assign"
                disabled={!assignVolunteerId.trim()}
                loading={assignVolunteerMutation.isPending}
                onPress={() =>
                  assignTargetDist &&
                  assignVolunteerMutation.mutate({
                    distributionId: assignTargetDist.id,
                    volunteerId: Number(assignVolunteerId),
                  })
                }
                style={styles.half}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: colors.background},
  segmentRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.xs + 2,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  segment: {
    flex: 1,
    paddingVertical: spacing.sm + 1,
    borderRadius: radius.full,
    backgroundColor: colors.background,
    alignItems: 'center',
  },
  segmentActive: {backgroundColor: colors.primaryGreen},
  segmentText: {...typography.caption, color: colors.textSecondary, fontWeight: '700'},
  segmentTextActive: {color: colors.white},
  content: {padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl},
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  sectionTitle: {...typography.h3, color: colors.textPrimary},
  sectionTitleCompact: {...typography.h3, color: colors.textPrimary, fontSize: 16},
  subHeader: {...typography.label, color: colors.textPrimary, marginTop: spacing.xs},
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconTitle: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2, flex: 1},
  ngoName: {...typography.bodyMedium, color: colors.textPrimary, fontWeight: '700', flex: 1},
  metaText: {...typography.caption, color: colors.textSecondary},
  descText: {...typography.body, color: colors.textPrimary},
  linkText: {...typography.caption, color: colors.primaryGreen, fontWeight: '700'},
  locationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: colors.lightGreen,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  locationBannerText: {...typography.caption, color: colors.deepGreen, flex: 1},
  twoCol: {flexDirection: 'row', gap: spacing.sm},
  half: {flex: 1},
  selectorRow: {marginBottom: -spacing.xs},
  selectorList: {gap: spacing.xs + 2, paddingVertical: 2},
  selectorChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  selectorChipActive: {
    backgroundColor: colors.primaryGreen,
    borderColor: colors.primaryGreen,
  },
  selectorText: {...typography.caption, color: colors.textSecondary, fontWeight: '600'},
  selectorTextActive: {color: colors.white},
  addChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.full,
    backgroundColor: colors.lightGreen,
    borderWidth: 1,
    borderColor: colors.primaryGreen,
  },
  addChipText: {...typography.caption, color: colors.primaryGreen, fontWeight: '700'},
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  switchLabelWrap: {flex: 1},
  switchTitle: {...typography.bodyMedium, color: colors.textPrimary},
  switchSub: {...typography.caption, color: colors.textSecondary},
  buttonRow: {flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs},
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  memberInfo: {flex: 1},
  memberTitle: {...typography.bodyMedium, color: colors.textPrimary, fontSize: 14},
  volunteerStrip: {gap: spacing.xs + 2, paddingVertical: spacing.xs},
  volCardChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    minWidth: 120,
  },
  volCardChipActive: {
    backgroundColor: colors.lightGreen,
    borderColor: colors.primaryGreen,
  },
  volCardTitle: {...typography.caption, color: colors.textPrimary, fontWeight: '700'},
  volCardTitleActive: {color: colors.primaryGreen},
  volCardMeta: {...typography.caption, color: colors.textSecondary, fontSize: 11},
  roleRow: {flexDirection: 'row', gap: spacing.sm},
  rolePill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.full,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rolePillActive: {
    backgroundColor: colors.primaryGreen,
    borderColor: colors.primaryGreen,
  },
  rolePillText: {...typography.caption, color: colors.textSecondary, fontWeight: '700'},
  rolePillTextActive: {color: colors.white},
  summaryBar: {flexDirection: 'row', gap: spacing.sm},
  statBox: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  statVal: {...typography.h2, color: colors.primaryGreen},
  statLabel: {...typography.caption, color: colors.textSecondary},
  cityQuickChip: {flexDirection: 'row', alignItems: 'center', gap: 5},
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
    gap: spacing.sm,
  },
});
