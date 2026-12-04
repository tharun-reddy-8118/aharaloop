import React from 'react';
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
import {CheckCheck, Trash2} from 'lucide-react-native';

import {notificationsApi} from '../../../api/endpoints/notifications.api';
import {ApiError} from '../../../api/interceptors';
import {
  AppHeader,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from '../../../components/common';
import {AppStackParamList} from '../../../navigation/AppNavigator';
import {colors, radius, shadows, spacing, typography} from '../../../theme/tokens';

type Props = NativeStackScreenProps<AppStackParamList, 'Notifications'>;

export const NotificationsScreen: React.FC<Props> = ({navigation}) => {
  const queryClient = useQueryClient();

  const {data, isLoading, isRefetching, error, refetch} = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsApi.list(false, 0, 50),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: number) => notificationsApi.markAsRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: ['notifications']});
      queryClient.invalidateQueries({queryKey: ['unread-notifications']});
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllAsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: ['notifications']});
      queryClient.invalidateQueries({queryKey: ['unread-notifications']});
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => notificationsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: ['notifications']});
      queryClient.invalidateQueries({queryKey: ['unread-notifications']});
    },
  });

  const items = data ?? [];

  return (
    <SafeAreaView style={styles.safe}>
      <AppHeader
        title="Notifications"
        onBack={() => navigation.goBack()}
        rightSlot={
          items.length > 0 ? (
            <Pressable
              onPress={() => markAllMutation.mutate()}
              style={styles.readAllBtn}>
              <CheckCheck size={16} color={colors.primaryGreen} />
              <Text style={styles.readAllText}>Read All</Text>
            </Pressable>
          ) : undefined
        }
      />

      {isLoading ? (
        <View style={styles.padded}>
          <LoadingSkeleton height={80} />
          <LoadingSkeleton height={80} />
        </View>
      ) : error ? (
        <ErrorState
          message={(error as unknown as ApiError).message}
          onRetry={() => refetch()}
        />
      ) : (
        <FlatList
          data={items}
          keyExtractor={item => String(item.id)}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                refetch();
              }}
            />
          }
          renderItem={({item}) => (
            <Pressable
              onPress={() => {
                if (!item.is_read) {
                  markReadMutation.mutate(item.id);
                }
              }}
              style={[
                styles.card,
                shadows.card,
                !item.is_read && styles.unreadCard,
              ]}>
              <View style={styles.row}>
                <Text style={styles.title}>{item.title}</Text>
                <Pressable
                  onPress={() => deleteMutation.mutate(item.id)}
                  hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
                  <Trash2 size={16} color={colors.textSecondary} />
                </Pressable>
              </View>
              <Text style={styles.body}>{item.message}</Text>
              <Text style={styles.time}>
                {new Date(item.created_at).toLocaleString()}
              </Text>
            </Pressable>
          )}
          ListEmptyComponent={
            <EmptyState
              title="All caught up"
              description="You have no notifications right now."
            />
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: colors.background},
  padded: {padding: spacing.lg},
  readAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.lightGreen,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
  },
  readAllText: {...typography.caption, color: colors.primaryGreen, fontWeight: '700'},
  list: {padding: spacing.lg, gap: spacing.md},
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  unreadCard: {
    borderColor: colors.primaryGreen,
    backgroundColor: colors.lightGreen,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  title: {...typography.bodyMedium, flex: 1},
  body: {...typography.body, color: colors.textSecondary, marginBottom: spacing.xs},
  time: {...typography.caption},
});
