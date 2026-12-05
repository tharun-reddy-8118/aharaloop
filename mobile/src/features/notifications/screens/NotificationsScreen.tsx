import React, {useMemo, useState} from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {Bell, CheckCheck, Trash2} from 'lucide-react-native';

import {notificationsApi} from '../../../api/endpoints/notifications.api';
import {ApiError} from '../../../api/interceptors';
import {
  AppHeader,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  StatusBadge,
  useFeedbackDialog,
} from '../../../components/common';
import {AppStackParamList} from '../../../navigation/AppNavigator';
import {colors, radius, shadows, spacing, typography} from '../../../theme/tokens';
import {NotificationItem} from '../../../types/models';

type Props = NativeStackScreenProps<AppStackParamList, 'Notifications'>;

const TYPE_LABELS: Record<string, string> = {
  FOOD_LISTING: 'Listing',
  RESERVATION: 'Pickup',
  HANDOVER: 'Handover',
  DONATION: 'NGO Relief',
  NGO: 'NGO',
  VOLUNTEER: 'Volunteer',
  FOOD_SAFETY: 'Safety',
  SYSTEM: 'Account',
};

function formatTimeAgo(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 60_000) {
    return 'Just now';
  }
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) {
    return `${mins}m ago`;
  }
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) {
    return `${hrs}h ago`;
  }
  return new Date(isoDate).toLocaleDateString();
}

export const NotificationsScreen: React.FC<Props> = ({navigation}) => {
  const queryClient = useQueryClient();
  const {showDialog} = useFeedbackDialog();
  const [unreadOnly, setUnreadOnly] = useState(false);

  const listQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsApi.list(false, 0, 50),
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({queryKey: ['notifications']});
    queryClient.invalidateQueries({queryKey: ['unread-notifications']});
  };

  const markReadMutation = useMutation({
    mutationFn: (id: number) => notificationsApi.markAsRead(id),
    onSuccess: invalidateAll,
    onError: err =>
      showDialog({
        tone: 'danger',
        title: 'Update Failed',
        message: (err as unknown as ApiError).message,
        confirmLabel: 'OK',
      }),
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllAsRead(),
    onSuccess: () => {
      invalidateAll();
      showDialog({
        tone: 'success',
        badgeLabel: 'All Caught Up',
        title: 'Notifications Cleared',
        message: 'All notifications have been marked as read.',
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

  const deleteMutation = useMutation({
    mutationFn: (id: number) => notificationsApi.delete(id),
    onSuccess: invalidateAll,
    onError: err =>
      showDialog({
        tone: 'danger',
        title: 'Delete Failed',
        message: (err as unknown as ApiError).message,
        confirmLabel: 'OK',
      }),
  });

  const allItems = useMemo(() => listQuery.data ?? [], [listQuery.data]);
  const unreadCount = useMemo(
    () => allItems.filter(item => !item.is_read).length,
    [allItems],
  );
  const items = useMemo(
    () => (unreadOnly ? allItems.filter(item => !item.is_read) : allItems),
    [allItems, unreadOnly],
  );

  const handleNotificationPress = (item: NotificationItem) => {
    if (!item.is_read) {
      markReadMutation.mutate(item.id);
    }
    const listingId =
      typeof item.data?.food_listing_id === 'number'
        ? item.data.food_listing_id
        : null;
    if (item.notification_type === 'FOOD_LISTING' && listingId) {
      navigation.navigate('FoodListingDetail', {listingId});
      return;
    }
    if (
      item.notification_type === 'RESERVATION' ||
      item.notification_type === 'HANDOVER'
    ) {
      navigation.navigate('MainTabs', {screen: 'Activity'});
      return;
    }
    if (
      item.notification_type === 'NGO' ||
      item.notification_type === 'DONATION'
    ) {
      navigation.navigate('NgoPortal');
      return;
    }
    if (item.notification_type === 'VOLUNTEER') {
      navigation.navigate('VolunteerPortal');
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <AppHeader
        title="Notifications"
        subtitle={
          unreadCount > 0 ? `${unreadCount} unread updates` : 'All caught up'
        }
        onBack={() => navigation.goBack()}
        rightSlot={
          unreadCount > 0 ? (
            <Pressable
              onPress={() => markAllMutation.mutate()}
              disabled={markAllMutation.isPending}
              style={styles.readAllBtn}>
              <CheckCheck size={14} color={colors.primaryGreen} />
              <Text style={styles.readAllText}>Read All</Text>
            </Pressable>
          ) : null
        }
      />

      <View style={styles.filterRow}>
        <Pressable
          onPress={() => setUnreadOnly(false)}
          style={[styles.filterPill, !unreadOnly && styles.filterPillActive]}>
          <Text
            style={[
              styles.filterText,
              !unreadOnly && styles.filterTextActive,
            ]}>
            All ({allItems.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setUnreadOnly(true)}
          style={[styles.filterPill, unreadOnly && styles.filterPillActive]}>
          <Text
            style={[
              styles.filterText,
              unreadOnly && styles.filterTextActive,
            ]}>
            Unread ({unreadCount})
          </Text>
        </Pressable>
      </View>

      {listQuery.isLoading ? (
        <View style={styles.list}>
          <LoadingSkeleton height={84} />
          <LoadingSkeleton height={84} />
          <LoadingSkeleton height={84} />
        </View>
      ) : listQuery.error ? (
        <View style={styles.list}>
          <ErrorState
            message={(listQuery.error as unknown as ApiError).message}
            onRetry={() => listQuery.refetch()}
          />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={item => String(item.id)}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={listQuery.isRefetching}
              onRefresh={() => {
                listQuery.refetch();
              }}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title={
                unreadOnly ? 'No unread notifications' : 'No notifications yet'
              }
              description={
                unreadOnly
                  ? 'You have read all incoming community alerts.'
                  : 'Reservations, handovers, NGO requests, and listing updates will appear here.'
              }
            />
          }
          renderItem={({item}) => (
            <Pressable
              onPress={() => handleNotificationPress(item)}
              style={[
                styles.card,
                shadows.card,
                !item.is_read && styles.unreadCard,
              ]}>
              <View style={styles.row}>
                <View style={styles.titleWrap}>
                  {!item.is_read ? <View style={styles.unreadDot} /> : null}
                  <StatusBadge
                    label={
                      TYPE_LABELS[item.notification_type] ??
                      item.notification_type
                    }
                  />
                  <Text style={styles.time}>
                    {formatTimeAgo(item.created_at)}
                  </Text>
                </View>
                <Pressable
                  onPress={() =>
                    showDialog({
                      tone: 'warning',
                      title: 'Delete Notification?',
                      message: 'Remove this alert from your inbox?',
                      confirmLabel: 'Delete',
                      onConfirm: () => deleteMutation.mutate(item.id),
                      secondaryLabel: 'Cancel',
                    })
                  }
                  hitSlop={10}>
                  <Trash2 size={16} color={colors.textSecondary} />
                </Pressable>
              </View>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.body}>{item.message}</Text>
              <View style={styles.footerRow}>
                <Bell size={12} color={colors.primaryGreen} />
                <Text style={styles.tapHint}>
                  {item.is_read ? 'Tap to open details' : 'Tap to view & mark read'}
                </Text>
              </View>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: colors.background},
  readAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    backgroundColor: colors.lightGreen,
  },
  readAllText: {...typography.caption, color: colors.primaryGreen, fontWeight: '700'},
  filterRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  filterPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterPillActive: {
    backgroundColor: colors.primaryGreen,
    borderColor: colors.primaryGreen,
  },
  filterText: {...typography.caption, color: colors.textSecondary, fontWeight: '600'},
  filterTextActive: {color: colors.white},
  list: {padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl},
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xs,
  },
  unreadCard: {
    borderColor: colors.primaryGreen,
    backgroundColor: colors.lightGreen,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  titleWrap: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2},
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primaryGreen,
  },
  title: {...typography.bodyMedium, color: colors.textPrimary, fontWeight: '700'},
  body: {...typography.body, color: colors.textSecondary},
  time: {...typography.caption, color: colors.textSecondary},
  footerRow: {flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2},
  tapHint: {...typography.caption, color: colors.primaryGreen, fontWeight: '600'},
});
