import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  View,
  type ListRenderItem,
} from 'react-native';
import { ActivityIndicator, TextInput } from 'react-native-paper';

import type { Order } from '@/api/types';
import { OrderRow } from '@/components/order/OrderRow';
import { AppText } from '@/components/ui/AppText';
import { Screen } from '@/components/ui/Screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { FilterChips } from '@/components/ui/Tabs';
import { TextField } from '@/components/ui/TextField';
import { TopCurvedHeader } from '@/components/ui/TopCurvedHeader';
import { useTabBackToHome } from '@/hooks/useBackHandler';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useOrders } from '@/hooks/useOrders';
import {
  colors,
  fonts,
  layout,
  orderStatusFilters,
  radius,
  spacing,
} from '@/theme/tokens';

export default function OrdersScreen() {
  const [status, setStatus] = useState('ALL');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 200);
  const ordersQuery = useOrders(status);

  useTabBackToHome();

  const orders = useMemo(
    () => ordersQuery.data?.pages.flatMap((page) => page?.data ?? []) ?? [],
    [ordersQuery.data],
  );

  const filteredOrders = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter((order) => {
      const details = order.account_details || {};
      const target =
        details.customer_number ||
        details.customer_id ||
        details.user_id ||
        details.target ||
        '';
      return (
        order.id.toLowerCase().includes(q) ||
        order.product?.toLowerCase().includes(q) ||
        order.variant?.toLowerCase().includes(q) ||
        String(target).toLowerCase().includes(q)
      );
    });
  }, [orders, debouncedSearch]);

  const renderItem: ListRenderItem<Order> = ({ item }) => (
    <View style={styles.itemWrapper}>
      <OrderRow
        order={item}
        onPress={() =>
          router.push({
            pathname: '/pesanan/[id]',
            params: { id: item.id },
          })
        }
      />
    </View>
  );

  const totalCount =
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (ordersQuery.data?.pages[0] as any)?.meta?.total ??
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (ordersQuery.data?.pages[0] as any)?.pagination?.total ??
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (ordersQuery.data?.pages[0] as any)?.total ??
    orders.length;

  return (
    <Screen
      edges={['left', 'right']}
      safeStyle={{ backgroundColor: colors.coral }}
      style={styles.screenBody}
    >
      <TopCurvedHeader
        title="Pesanan"
        badge={`${totalCount} Pesanan`}
        curved
        watermarkIcon="receipt-text-outline"
      />

      <View style={styles.curvedSheet}>
      <FlatList
        data={filteredOrders}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onEndReachedThreshold={0.45}
        onEndReached={() => {
          if (ordersQuery.hasNextPage && !ordersQuery.isFetchingNextPage) {
            void ordersQuery.fetchNextPage();
          }
        }}
        refreshControl={
          <RefreshControl
            refreshing={
              ordersQuery.isRefetching && !ordersQuery.isFetchingNextPage
            }
            onRefresh={() => void ordersQuery.refetch()}
            colors={[colors.coral, colors.teal, colors.gold]}
            tintColor={colors.coral}
            progressBackgroundColor="#FFFFFF"
            progressViewOffset={8}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <View style={styles.searchSection}>
              <TextField
                placeholder="Cari invoice atau produk…"
                value={search}
                onChangeText={setSearch}
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="search"
                left={<TextInput.Icon icon="magnify" color={colors.muted} />}
                right={
                  search ? (
                    <TextInput.Icon
                      icon="close-circle"
                      color={colors.muted}
                      forceTextInputFocus={false}
                      onPress={() => setSearch('')}
                      accessibilityLabel="Hapus pencarian"
                    />
                  ) : undefined
                }
              />
            </View>
            <View style={styles.filterSection}>
              <FilterChips
                items={orderStatusFilters}
                value={status}
                onChange={setStatus}
                style={styles.filtersScroll}
                contentContainerStyle={styles.filtersContent}
              />
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyWrapper}>
            {ordersQuery.isPending ? (
              <LoadingState label="Memuat pesanan…" />
            ) : ordersQuery.isError ? (
              <ErrorState
                error={ordersQuery.error}
                title="Pesanan gagal dimuat"
                onRetry={() => void ordersQuery.refetch()}
              />
            ) : (
              <EmptyState
                icon={search.trim() ? 'magnify-close' : 'receipt-text-outline'}
                title={
                  search.trim()
                    ? 'Pesanan tidak ditemukan'
                    : status === 'ALL'
                      ? 'Belum ada pesanan'
                      : 'Tidak ada pesanan di filter ini'
                }
                description={
                  search.trim()
                    ? `Tidak ada transaksi yang cocok dengan "${search.trim()}".`
                    : status === 'ALL'
                      ? 'Semua transaksi yang kamu buat akan muncul di sini.'
                      : 'Coba pilih status lain untuk melihat pesanan lainnya.'
                }
                actionLabel={
                  search.trim()
                    ? 'Hapus pencarian'
                    : status === 'ALL'
                      ? 'Mulai belanja'
                      : 'Lihat semua'
                }
                onAction={() => {
                  if (search.trim()) {
                    setSearch('');
                  } else if (status === 'ALL') {
                    router.push('/(tabs)/katalog');
                  } else {
                    setStatus('ALL');
                  }
                }}
              />
            )}
          </View>
        }
        ListFooterComponent={
          ordersQuery.isFetchingNextPage ? (
            <View style={styles.footer}>
              <ActivityIndicator color={colors.coralDark} size="small" />
            </View>
          ) : filteredOrders.length && !ordersQuery.hasNextPage ? (
            <AppText
              variant="bodySmall"
              color={colors.muted}
              align="center"
              style={styles.footer}
            >
              Itu semua pesananmu.
            </AppText>
          ) : undefined
        }
      />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenBody: {
    flex: 1,
    backgroundColor: colors.coral,
  },
  curvedSheet: {
    flex: 1,
    backgroundColor: colors.paper,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    marginTop: -14,
    overflow: 'hidden',
    zIndex: 20,
  },
  headerBlock: {
    backgroundColor: colors.paper,
    marginBottom: spacing.xs,
  },
  searchSection: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
  },
  filterSection: {
    paddingTop: spacing.sm + 2,
    paddingBottom: spacing.xs,
    backgroundColor: colors.paper,
  },
  listContent: {
    paddingBottom: 32,
    flexGrow: 1,
    backgroundColor: colors.paper,
  },
  itemWrapper: {
    paddingHorizontal: layout.screenPadding,
  },
  emptyWrapper: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
  },
  filtersScroll: {
    marginHorizontal: 0,
  },
  filtersContent: {
    paddingHorizontal: layout.screenPadding,
  },
  footer: {
    paddingVertical: spacing.lg,
    paddingHorizontal: layout.screenPadding,
    fontFamily: fonts.regular,
  },
});
