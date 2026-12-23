import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  View,
  type ListRenderItem,
} from 'react-native';
import { ActivityIndicator } from 'react-native-paper';

import type { BalanceTransaction } from '@/api/types';
import { AppHeader } from '@/components/ui/AppHeader';
import { AppText } from '@/components/ui/AppText';
import { Screen } from '@/components/ui/Screen';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { FilterChips } from '@/components/ui/Tabs';
import { useBalance } from '@/hooks/useBalance';
import { useBalanceHistory } from '@/hooks/useBalanceHistory';
import { useSafeBack } from '@/hooks/useBackHandler';
import { formatDate, formatRupiah } from '@/lib/format';
import { colors, fonts, layout, spacing } from '@/theme/tokens';

const FILTERS = [
  { key: 'ALL', label: 'Semua' },
  { key: 'topup', label: 'Top up' },
  { key: 'purchase', label: 'Pembelian' },
  { key: 'refund', label: 'Refund' },
] as const;

const TYPE_META: Record<
  string,
  {
    label: string;
    icon: 'wallet-plus-outline' | 'shopping-outline' | 'cash-refund' | 'swap-horizontal';
    direction: 'in' | 'out';
  }
> = {
  topup: { label: 'Top up saldo', icon: 'wallet-plus-outline', direction: 'in' },
  purchase: { label: 'Pembelian', icon: 'shopping-outline', direction: 'out' },
  refund: { label: 'Refund', icon: 'cash-refund', direction: 'in' },
};

export default function BalanceHistoryScreen() {
  useSafeBack('/(tabs)');

  const [type, setType] = useState('ALL');
  const balanceQuery = useBalance();
  const historyQuery = useBalanceHistory(type);

  const items = useMemo(
    () => historyQuery.data?.pages.flatMap((page) => page?.data ?? []) ?? [],
    [historyQuery.data],
  );

  const renderItem: ListRenderItem<BalanceTransaction> = ({ item }) => {
    const meta = TYPE_META[item.type || ''] || {
      label: item.description || 'Transaksi saldo',
      icon: 'swap-horizontal' as const,
      direction: 'in' as const,
    };
    const isPending = item.status && item.status !== 'completed';
    const signed =
      meta.direction === 'in'
        ? `+ ${formatRupiah(Math.abs(item.amount))}`
        : `- ${formatRupiah(Math.abs(item.amount))}`;

    return (
      <View style={styles.row}>
        <View
          style={[
            styles.rowIcon,
            meta.direction === 'in' ? styles.iconIn : styles.iconOut,
          ]}
        >
          <MaterialCommunityIcons
            name={meta.icon}
            size={17}
            color={
              meta.direction === 'in' ? colors.teal : colors.coralDark
            }
          />
        </View>

        <View style={styles.rowCopy}>
          <View style={styles.rowTop}>
            <AppText
              variant="titleSmall"
              numberOfLines={2}
              style={styles.rowTitle}
            >
              {item.description || meta.label}
            </AppText>

            <AppText
              variant="bodyMedium"
              color={meta.direction === 'in' ? colors.teal : colors.ink}
              style={styles.amount}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              {signed}
            </AppText>
          </View>

          <AppText
            variant="bodySmall"
            color={colors.muted}
            numberOfLines={2}
            style={styles.rowMeta}
          >
            {formatDate(item.created_at || item.credited_at)}
            {item.reference_id ? ` · ${item.reference_id}` : ''}
          </AppText>

          {isPending ? (
            <AppText variant="labelSmall" color={colors.goldInk} style={styles.rowSub}>
              {String(item.status).toUpperCase()}
            </AppText>
          ) : typeof item.balance_after === 'number' ? (
            <AppText variant="labelSmall" color={colors.muted} style={styles.rowSub}>
              Saldo akhir {formatRupiah(item.balance_after)}
            </AppText>
          ) : null}
        </View>
      </View>
    );
  };

  return (
    <Screen edges={['top', 'left', 'right']}>
      <AppHeader title="Riwayat saldo" subtitle="Mutasi transaksi saldo" />
      <FlatList
        data={items}
        keyExtractor={(item) => item.id || item.reference_id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        onEndReachedThreshold={0.45}
        onEndReached={() => {
          if (historyQuery.hasNextPage && !historyQuery.isFetchingNextPage) {
            void historyQuery.fetchNextPage();
          }
        }}
        refreshControl={
          <RefreshControl
            refreshing={
              historyQuery.isRefetching && !historyQuery.isFetchingNextPage
            }
            onRefresh={() => {
              void historyQuery.refetch();
              void balanceQuery.refetch();
            }}
            colors={[colors.coral, colors.teal, colors.gold]}
            tintColor={colors.coral}
            progressBackgroundColor="#FFFFFF"
            progressViewOffset={8}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.balanceBox}>
              <View style={styles.balanceBoxLeft}>
                <AppText variant="labelSmall" color={colors.muted}>
                  SALDO SAAT INI
                </AppText>
                <AppText
                  style={styles.balanceValue}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {formatRupiah(balanceQuery.data?.balance ?? 0)}
                </AppText>
              </View>
            </View>

            <FilterChips
              items={FILTERS}
              value={type}
              onChange={setType}
              style={styles.filtersScroll}
              contentContainerStyle={styles.filtersContent}
            />
          </View>
        }
        ListEmptyComponent={
          historyQuery.isPending ? (
            <LoadingState label="Memuat riwayat…" />
          ) : historyQuery.isError ? (
            <ErrorState
              error={historyQuery.error}
              title="Riwayat gagal dimuat"
              onRetry={() => void historyQuery.refetch()}
            />
          ) : (
            <EmptyState
              icon="history"
              title="Belum ada transaksi"
              description="Top up saldo atau beli produk untuk melihat mutasi di sini."
              actionLabel="Top up saldo"
              onAction={() => router.push('/topup')}
            />
          )
        }
        ListFooterComponent={
          historyQuery.isFetchingNextPage ? (
            <View style={styles.footer}>
              <ActivityIndicator color={colors.coralDark} size="small" />
            </View>
          ) : items.length && !historyQuery.hasNextPage ? (
            <AppText
              variant="bodySmall"
              color={colors.muted}
              align="center"
              style={styles.footer}
            >
              Semua mutasi sudah ditampilkan.
            </AppText>
          ) : undefined
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: layout.screenPadding,
    paddingBottom: 32,
    flexGrow: 1,
  },
  header: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
    gap: spacing.sm + 2,
  },
  balanceBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.md,
    shadowColor: colors.coralDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  balanceBoxLeft: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  balanceValue: {
    fontFamily: fonts.monoMedium,
    fontSize: 21,
    lineHeight: 27,
    color: colors.ink,
  },
  filtersScroll: {
    marginHorizontal: -layout.screenPadding,
  },
  filtersContent: {
    paddingHorizontal: layout.screenPadding,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm + 2,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    marginBottom: spacing.sm,
    shadowColor: colors.coralDark,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginTop: 1,
  },
  iconIn: {
    backgroundColor: colors.tealSoft,
  },
  iconOut: {
    backgroundColor: colors.coralSoft,
  },
  rowCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  rowTitle: {
    flex: 1,
    minWidth: 0,
    fontFamily: fonts.semiBold,
    fontSize: 13,
    lineHeight: 17,
    color: colors.ink,
  },
  rowMeta: {
    fontSize: 11,
    lineHeight: 15,
  },
  rowSub: {
    fontSize: 10,
    lineHeight: 14,
  },
  amount: {
    fontFamily: fonts.monoMedium,
    fontSize: 12.5,
    lineHeight: 17,
    textAlign: 'right',
    flexShrink: 0,
  },
  footer: {
    paddingVertical: spacing.lg,
    fontFamily: fonts.regular,
  },
});
