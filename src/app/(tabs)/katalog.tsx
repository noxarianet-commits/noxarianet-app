import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { ActivityIndicator, TextInput } from 'react-native-paper';

import type { Product } from '@/api/types';
import { ProductArtwork } from '@/components/product/ProductArtwork';
import { AppText } from '@/components/ui/AppText';
import { Screen } from '@/components/ui/Screen';
import { CatalogGridSkeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { FilterChips } from '@/components/ui/Tabs';
import { TextField } from '@/components/ui/TextField';
import { TopCurvedHeader } from '@/components/ui/TopCurvedHeader';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useAppConfig } from '@/hooks/useAppConfig';
import { useTabBackToHome } from '@/hooks/useBackHandler';
import { useHome } from '@/hooks/useHome';
import { useProducts, type CatalogType } from '@/hooks/useProducts';
import { cleanProductName, mergeProductRows } from '@/lib/products';
import { colors, fonts, layout, radius, spacing } from '@/theme/tokens';

const TYPE_TABS = [
  {
    key: 'prepaid',
    label: 'Prepaid',
    sub: 'Top Up & Produk',
    icon: 'lightning-bolt-outline' as const,
  },
  {
    key: 'postpaid',
    label: 'Bayar Tagihan',
    sub: 'BPJS, PLN & Pajak',
    icon: 'receipt-text-outline' as const,
  },
] as const;

type CategoryGroup = {
  name: string;
  products: Product[];
};

function matchesCategory(
  productCategory?: string | null,
  targetCategory?: string | null,
) {
  if (!productCategory || !targetCategory) return false;
  const p = cleanProductName(productCategory).toLowerCase().trim();
  const t = cleanProductName(targetCategory).toLowerCase().trim();
  return p === t || p.includes(t) || t.includes(p);
}

const INITIAL_CATEGORY_LIMIT = 8;

function getCategoryIcon(
  name: string,
): React.ComponentProps<typeof MaterialCommunityIcons>['name'] {
  const lower = name.toLowerCase();
  if (lower.includes('game')) return 'gamepad-variant';
  if (lower.includes('wallet') || lower.includes('dompet')) return 'wallet';
  if (lower.includes('aplikasi') || lower.includes('premium')) return 'crown';
  if (lower.includes('pln') || lower.includes('listrik') || lower.includes('token')) {
    return 'lightning-bolt';
  }
  if (lower.includes('pulsa') || lower.includes('data') || lower.includes('paket')) {
    return 'cellphone';
  }
  if (lower.includes('bpjs') || lower.includes('pajak') || lower.includes('tagihan')) {
    return 'receipt-text';
  }
  return 'apps';
}

function ProductIconTile({
  product,
  onPress,
}: {
  product: Product;
  onPress: () => void;
}) {
  const cleanName = cleanProductName(product.name);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={cleanName}
      style={({ pressed }) => [styles.iconTile, pressed && styles.tilePressed]}
    >
      <View style={styles.iconTileBox}>
        <ProductArtwork
          product={product}
          size={44}
          cornerRadius={12}
          fit="contain"
        />
      </View>
      <AppText
        variant="labelMedium"
        numberOfLines={2}
        ellipsizeMode="tail"
        style={styles.iconTileName}
      >
        {cleanName}
      </AppText>
    </Pressable>
  );
}

function CategorySection({
  group,
  onProductPress,
}: {
  group: CategoryGroup;
  onProductPress: (id: number | string) => void;
}) {
  const cleanGroupName = cleanProductName(group.name);
  const [collapsed, setCollapsed] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const hasMore = group.products.length > INITIAL_CATEGORY_LIMIT;
  const visibleProducts =
    expanded || !hasMore
      ? group.products
      : group.products.slice(0, INITIAL_CATEGORY_LIMIT);

  return (
    <View style={styles.categoryCard}>
      <Pressable
        onPress={() => setCollapsed((prev) => !prev)}
        accessibilityRole="button"
        accessibilityLabel={`${cleanGroupName}, ${collapsed ? 'buka' : 'tutup'}`}
        style={({ pressed }) => [
          styles.categorySectionHeader,
          pressed && styles.pressed,
        ]}
      >
        <View style={styles.categoryTitleWrap}>
          <View style={styles.categoryHeaderIcon}>
            <MaterialCommunityIcons
              name={getCategoryIcon(cleanGroupName)}
              size={18}
              color={colors.coral}
            />
          </View>
          <AppText
            variant="titleMedium"
            style={styles.categoryTitleText}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.82}
          >
            {cleanGroupName}
          </AppText>
        </View>

        <MaterialCommunityIcons
          name={collapsed ? 'chevron-down' : 'chevron-up'}
          size={20}
          color={colors.mutedStrong}
        />
      </Pressable>

      {!collapsed ? (
        <>
          <View style={styles.iconGrid}>
            {visibleProducts.map((item) => (
              <View key={`${item.vendor}-${item.id}`} style={styles.iconGridItem}>
                <ProductIconTile
                  product={item}
                  onPress={() => onProductPress(item.id)}
                />
              </View>
            ))}
          </View>

          {hasMore ? (
            <Pressable
              onPress={() => setExpanded((prev) => !prev)}
              hitSlop={8}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.showMoreBtn,
                pressed && styles.pressed,
              ]}
            >
              <AppText style={styles.showMoreText}>
                {expanded ? 'Tampilkan lebih sedikit' : 'Tampilkan lebih banyak'}
              </AppText>
            </Pressable>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

export default function CatalogScreen() {
  const params = useLocalSearchParams<{ category?: string; type?: string }>();
  const homeQuery = useHome();
  const configQuery = useAppConfig();

  useTabBackToHome();

  const billsEnabled = configQuery.data?.features?.bills !== false;

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 200);
  const [selectedCategory, setSelectedCategory] = useState<string>(params.category || 'ALL');

  useEffect(() => {
    if (params.category && params.category !== selectedCategory) {
      setSelectedCategory(params.category);
    }
  }, [params.category]);

  const requestedType: CatalogType =
    params.type === 'postpaid' ? 'postpaid' : 'prepaid';
  const type: CatalogType = billsEnabled ? requestedType : 'prepaid';

  // Mengambil katalog produk lengkap untuk tipe ini (prepaid / postpaid)
  // Query key stabil berdasarkan type agar TanStack Query TIDAK fetch ulang saat user mengetik search (0 ms in-memory search!)
  const productsQuery = useProducts({
    type,
  });

  const products = useMemo(
    () =>
      mergeProductRows(
        productsQuery.data?.pages.flatMap((page) => page?.data ?? []) ?? [],
      ),
    [productsQuery.data],
  );

  const categoryItems = useMemo(() => {
    const categories =
      type === 'postpaid'
        ? (homeQuery.data?.bill_categories ?? [])
        : (homeQuery.data?.prepaid_categories ?? []);
    return [
      { key: 'ALL', label: 'Semua Kategori' },
      ...categories.map((item) => {
        const clean = cleanProductName(item.name);
        return { key: clean, label: clean };
      }),
    ];
  }, [homeQuery.data?.bill_categories, homeQuery.data?.prepaid_categories, type]);

  const setType = (next: string) => {
    setSelectedCategory('ALL');
    router.setParams({
      type: next === 'postpaid' && billsEnabled ? 'postpaid' : undefined,
      category: undefined,
    });
  };

  const handleSelectCategory = (key: string) => {
    setSelectedCategory(key);
    router.setParams({ category: key === 'ALL' ? undefined : key });
  };

  const resetFilters = () => {
    setSearch('');
    setSelectedCategory('ALL');
    router.setParams({ category: undefined });
  };

  const displayedProducts = useMemo(() => {
    if (selectedCategory === 'ALL') return products;
    return products.filter((p) => matchesCategory(p.category, selectedCategory));
  }, [products, selectedCategory]);

  const searchFilteredProducts = useMemo(() => {
    if (!debouncedSearch.trim()) return displayedProducts;
    const query = debouncedSearch.toLowerCase().trim();
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(query) ||
        p.category?.toLowerCase().includes(query) ||
        p.brand?.toLowerCase().includes(query),
    );
  }, [displayedProducts, products, debouncedSearch]);

  const isGroupedView = selectedCategory === 'ALL' && !debouncedSearch.trim();

  const groupedCategories = useMemo(() => {
    if (!isGroupedView) return [];

    const list =
      type === 'postpaid'
        ? (homeQuery.data?.bill_categories ?? [])
        : (homeQuery.data?.prepaid_categories ?? []);

    const groups: CategoryGroup[] = [];
    const usedProductIds = new Set<number>();

    // 1. Kelompokkan produk sesuai urutan kategori toko
    for (const cat of list) {
      const catProducts = products.filter((p) => {
        if (usedProductIds.has(p.id)) return false;
        if (matchesCategory(p.category, cat.name)) {
          usedProductIds.add(p.id);
          return true;
        }
        return false;
      });

      if (catProducts.length > 0) {
        groups.push({
          name: cleanProductName(cat.name),
          products: catProducts,
        });
      }
    }

    // 2. Kategori lain yang belum terdaftar di list utama
    const remaining = products.filter((p) => !usedProductIds.has(p.id));
    if (remaining.length > 0) {
      const remainingMap = new Map<string, Product[]>();
      for (const p of remaining) {
        const cName = cleanProductName(p.category?.trim() || 'Lainnya');
        if (!remainingMap.has(cName)) remainingMap.set(cName, []);
        remainingMap.get(cName)!.push(p);
      }
      for (const [cName, prods] of remainingMap.entries()) {
        groups.push({ name: cName, products: prods });
      }
    }

    return groups;
  }, [isGroupedView, type, homeQuery.data, products]);

  const productRows = useMemo(() => {
    const rows: Product[][] = [];
    for (let i = 0; i < searchFilteredProducts.length; i += 4) {
      rows.push(searchFilteredProducts.slice(i, i + 4));
    }
    return rows;
  }, [searchFilteredProducts]);

  const listData = isGroupedView ? groupedCategories : productRows;

  const renderItem = ({ item }: { item: CategoryGroup | Product[] }) => {
    if (isGroupedView) {
      return (
        <View style={styles.groupWrapper}>
          <CategorySection
            group={item as CategoryGroup}
            onProductPress={(id) =>
              router.push({
                pathname: '/produk/[id]',
                params: { id: String(id) },
              })
            }
          />
        </View>
      );
    }

    const row = item as Product[];
    return (
      <View style={styles.gridRow}>
        {row.map((product) => (
          <View key={`${product.vendor}-${product.id}`} style={styles.iconGridItem}>
            <ProductIconTile
              product={product}
              onPress={() =>
                router.push({
                  pathname: '/produk/[id]',
                  params: { id: String(product.id) },
                })
              }
            />
          </View>
        ))}
      </View>
    );
  };

  const keyExtractor = (item: CategoryGroup | Product[]) => {
    if (isGroupedView) {
      return (item as CategoryGroup).name;
    }
    const pair = item as Product[];
    return pair.map((p) => p.canonical_key || `${p.vendor}-${p.id}`).join('_');
  };

  const totalCatalogCount = `${
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (productsQuery.data?.pages[0] as any)?.meta?.total ??
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (productsQuery.data?.pages[0] as any)?.pagination?.total ??
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (productsQuery.data?.pages[0] as any)?.total ??
    products.length
  } Produk`;

  const emptyComponent = productsQuery.isPending ? (
    <CatalogGridSkeleton />
  ) : productsQuery.isError ? (
    <ErrorState
      error={productsQuery.error}
      title="Katalog gagal dimuat"
      onRetry={() => void productsQuery.refetch()}
    />
  ) : (
    <EmptyState
      icon="magnify-close"
      title="Produk tidak ditemukan"
      description="Coba kata kunci lain atau pilih kategori yang berbeda."
      actionLabel="Reset filter"
      onAction={resetFilters}
    />
  );

  const footerComponent = productsQuery.isFetchingNextPage ? (
    <View style={styles.footer}>
      <ActivityIndicator color={colors.coralDark} size="small" />
    </View>
  ) : displayedProducts.length && !productsQuery.hasNextPage ? (
    <AppText
      variant="bodySmall"
      color={colors.muted}
      align="center"
      style={styles.footer}
    >
      Semua produk sudah ditampilkan.
    </AppText>
  ) : undefined;

  const refreshControl = (
    <RefreshControl
      refreshing={productsQuery.isRefetching && !productsQuery.isFetchingNextPage}
      onRefresh={() => void productsQuery.refetch()}
      colors={[colors.coral, colors.teal, colors.gold]}
      tintColor={colors.coral}
      progressBackgroundColor="#FFFFFF"
      progressViewOffset={8}
    />
  );

  return (
    <Screen
      edges={['left', 'right']}
      safeStyle={{ backgroundColor: colors.coral }}
      style={styles.screenBody}
    >
      <TopCurvedHeader
        title={selectedCategory !== 'ALL' ? selectedCategory : 'Katalog'}
        badge={selectedCategory !== 'ALL' ? `${displayedProducts.length} Produk` : totalCatalogCount}
        curved
        watermarkIcon="storefront-outline"
      />

      <View style={styles.curvedSheet}>
      <FlatList
        key="catalog-list"
        data={listData as any}
        keyExtractor={keyExtractor as any}
        renderItem={renderItem as any}
        numColumns={1}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onEndReachedThreshold={0.45}
        onEndReached={() => {
          if (!isGroupedView && productsQuery.hasNextPage && !productsQuery.isFetchingNextPage) {
            void productsQuery.fetchNextPage();
          }
        }}
        refreshControl={refreshControl}
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <View style={styles.fixedHeader}>
              {billsEnabled ? (
                <View style={styles.typeSwitcher}>
                  {TYPE_TABS.map((tab) => {
                    const active = type === tab.key;
                    const isBill = tab.key === 'postpaid';
                    return (
                      <Pressable
                        key={tab.key}
                        onPress={() => setType(tab.key)}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: active }}
                        style={({ pressed }) => [
                          styles.typePill,
                          active
                            ? isBill
                              ? styles.typePillActiveTeal
                              : styles.typePillActive
                            : styles.typePillIdle,
                          pressed && styles.pressed,
                        ]}
                      >
                        <View
                          style={[
                            styles.typePillIcon,
                            active
                              ? styles.typePillIconActive
                              : isBill
                                ? styles.typePillIconTeal
                                : styles.typePillIconIdle,
                          ]}
                        >
                          <MaterialCommunityIcons
                            name={tab.icon}
                            size={18}
                            color={
                              active
                                ? '#FFFFFF'
                                : isBill
                                  ? '#00897B'
                                  : colors.coral
                            }
                          />
                        </View>
                        <View style={styles.typePillCopy}>
                          <AppText
                            style={[
                              styles.typePillLabel,
                              active && styles.typePillLabelActive,
                            ]}
                            numberOfLines={1}
                          >
                            {tab.label}
                          </AppText>
                          <AppText
                            style={[
                              styles.typePillSub,
                              active && styles.typePillSubActive,
                            ]}
                            numberOfLines={1}
                          >
                            {tab.sub}
                          </AppText>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              <View style={styles.searchWrap}>
                <TextField
                  placeholder={
                    type === 'postpaid'
                      ? 'Cari listrik, air, BPJS, pajak…'
                      : 'Cari game, pulsa, e-wallet…'
                  }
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

              <FilterChips
                items={categoryItems}
                value={selectedCategory}
                onChange={handleSelectCategory}
                style={styles.filtersScroll}
                contentContainerStyle={styles.filtersContent}
              />

              {selectedCategory !== 'ALL' || search ? (
                <View style={styles.resultRow}>
                  <AppText variant="bodySmall" color={colors.muted}>
                    {search
                      ? `${searchFilteredProducts.length} hasil untuk "${search}"`
                      : `${displayedProducts.length} produk di kategori ${selectedCategory}`}
                  </AppText>
                  <AppText
                    variant="labelMedium"
                    color={colors.coralDark}
                    onPress={resetFilters}
                    accessibilityRole="button"
                  >
                    {selectedCategory !== 'ALL' ? 'Semua Kategori' : 'Reset'}
                  </AppText>
                </View>
              ) : null}
            </View>
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyWrapper}>
            {emptyComponent}
          </View>
        }
        ListFooterComponent={
          !isGroupedView ? footerComponent : undefined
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
  fixedHeader: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    paddingBottom: 2,
    backgroundColor: colors.paper,
  },
  listContent: {
    paddingBottom: 32,
    flexGrow: 1,
    backgroundColor: colors.paper,
  },
  groupWrapper: {
    paddingHorizontal: layout.screenPadding,
  },
  gridRow: {
    flexDirection: 'row',
    paddingHorizontal: layout.screenPadding,
    marginBottom: spacing.md,
  },
  emptyWrapper: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
  },
  typeSwitcher: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.sm + 2,
  },
  typePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md + 2,
    borderWidth: 1.2,
  },
  typePillActive: {
    backgroundColor: colors.coral,
    borderColor: colors.coralDark,
    shadowColor: colors.coralDark,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 3,
  },
  typePillActiveTeal: {
    backgroundColor: '#00897B',
    borderColor: '#00695C',
    shadowColor: '#00695C',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 6,
    elevation: 3,
  },
  typePillIdle: {
    backgroundColor: '#FFFFFF',
    borderColor: colors.line,
  },
  typePillIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  typePillIconActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  typePillIconIdle: {
    backgroundColor: colors.coralSoft,
  },
  typePillIconTeal: {
    backgroundColor: '#E6F8F5',
  },
  typePillCopy: {
    flex: 1,
    minWidth: 0,
  },
  typePillLabel: {
    fontFamily: fonts.bold,
    fontSize: 13,
    lineHeight: 17,
    color: colors.ink,
  },
  typePillLabelActive: {
    color: '#FFFFFF',
  },
  typePillSub: {
    fontFamily: fonts.regular,
    fontSize: 10.5,
    lineHeight: 14,
    color: colors.muted,
  },
  typePillSubActive: {
    color: 'rgba(255, 255, 255, 0.85)',
  },
  searchWrap: {
    marginBottom: spacing.sm,
  },
  filtersScroll: {
    marginHorizontal: -layout.screenPadding,
    marginBottom: spacing.sm,
  },
  filtersContent: {
    paddingHorizontal: layout.screenPadding,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.xs,
  },
  pressed: {
    opacity: 0.7,
  },
  tilePressed: {
    opacity: 0.76,
    transform: [{ scale: 0.94 }],
  },
  categoryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md + 2,
    marginBottom: spacing.md,
    shadowColor: colors.coralDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  categorySectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    paddingHorizontal: 2,
  },
  categoryTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
    minWidth: 0,
  },
  categoryHeaderIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: colors.coralSoft,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  categoryTitleText: {
    fontFamily: fonts.bold,
    fontSize: 15.5,
    lineHeight: 21,
    color: colors.ink,
    flexShrink: 1,
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    rowGap: spacing.md,
  },
  iconGridItem: {
    width: '25%',
    paddingHorizontal: 3,
    alignItems: 'center',
  },
  iconTile: {
    width: '100%',
    alignItems: 'center',
    gap: 6,
  },
  iconTileBox: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: '#F8F7FC',
    borderWidth: 1,
    borderColor: '#EFEBF8',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  iconTileName: {
    fontFamily: fonts.medium,
    fontSize: 11.5,
    lineHeight: 15,
    textAlign: 'center',
    color: colors.ink,
    minHeight: 30,
  },
  showMoreBtn: {
    alignSelf: 'center',
    marginTop: spacing.md,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
  },
  showMoreText: {
    fontFamily: fonts.bold,
    fontSize: 12.5,
    color: colors.coralDark,
  },
  footer: {
    paddingVertical: spacing.lg,
    paddingHorizontal: layout.screenPadding,
    fontFamily: fonts.regular,
  },
});
