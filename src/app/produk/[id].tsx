import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  StatusBar as RNStatusBar,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/ui/AppHeader';
import { AppText } from '@/components/ui/AppText';
import { PrimaryButton } from '@/components/ui/Buttons';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { showSideAlert } from '@/components/ui/SideAlert';
import { ProductDetailSkeleton } from '@/components/ui/Skeleton';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { UnderlineTabs } from '@/components/ui/Tabs';
import { ProductArtwork } from '@/components/product/ProductArtwork';
import { VariantGridCard, VariantRow } from '@/components/product/VariantRow';
import { TextField } from '@/components/ui/TextField';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { TextInput } from 'react-native-paper';
import { useSafeBack } from '@/hooks/useBackHandler';
import { useProduct } from '@/hooks/useProduct';
import { formatRupiah } from '@/lib/format';
import {
  billVariantFee,
  cleanProductName,
  cleanServerName,
  getBillVariants,
  getProductServers,
  getServerVariants,
  isOpenDenom,
  isPostpaidProduct,
  vendorLabel,
} from '@/lib/products';
import { colors, fonts, layout, radius, spacing } from '@/theme/tokens';

const EWALLET_BRANDS: { match: RegExp; name: string }[] = [
  { match: /\bdana\b/i, name: 'DANA' },
  { match: /\bgo[\s-]?pay\b/i, name: 'GoPay' },
  { match: /\bovo\b/i, name: 'OVO' },
  { match: /\bshopee[\s-]?pay\b/i, name: 'ShopeePay' },
  { match: /\blink[\s-]?aja\b/i, name: 'LinkAja' },
  { match: /\bastra[\s-]?pay\b/i, name: 'AstraPay' },
  { match: /\bi\.?saku\b/i, name: 'i.saku' },
  { match: /\bsakuku\b/i, name: 'Sakuku' },
  { match: /\bgrab\b/i, name: 'Grab' },
  { match: /\bmaxim\b/i, name: 'Maxim' },
  { match: /\bkaspro\b/i, name: 'KasPro' },
];

export default function ProductDetailScreen() {
  useSafeBack('/(tabs)/katalog');

  const params = useLocalSearchParams<{ id?: string }>();
  const productQuery = useProduct(params.id);
  const insets = useSafeAreaInsets();
  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? (RNStatusBar.currentHeight || 24) : 0,
  );

  const [serverIndex, setServerIndex] = useState(0);
  const [variantId, setVariantId] = useState<string | null>(null);
  const [variantSearch, setVariantSearch] = useState('');
  const [ewalletNumber, setEwalletNumber] = useState('');
  const [ewalletError, setEwalletError] = useState<string | undefined>();

  const product = productQuery.data;
  const isPostpaid = isPostpaidProduct(product);

  const servers = useMemo(
    () => (product && !isPostpaid ? getProductServers(product) : []),
    [product, isPostpaid],
  );

  const server = servers[Math.min(serverIndex, Math.max(servers.length - 1, 0))];

  const variants = useMemo(() => {
    if (!product) return [];
    if (isPostpaid) return getBillVariants(product);
    return server ? getServerVariants(server) : [];
  }, [product, isPostpaid, server]);

  const filteredVariants = useMemo(() => {
    const q = variantSearch.trim().toLowerCase();
    if (!q) return variants;
    return variants.filter((v) =>
      cleanProductName(v.name).toLowerCase().includes(q),
    );
  }, [variants, variantSearch]);

  const isPremiumApp = /aplikasi|premium/i.test(cleanProductName(product?.category));
  const useGridLayout = !isPostpaid && !isPremiumApp && variants.length > 2;
  const selectedVariant = variantId
    ? variants.find((variant) => String(variant.id) === variantId) ?? null
    : null;
  const activeVariantId = selectedVariant ? String(selectedVariant.id) : null;

  const serverItems = useMemo(
    () =>
      servers.map((item, idx) => ({
        key: item.vendor,
        label: cleanServerName(item.server_name || item.vendor, idx),
      })),
    [servers],
  );

  const goToCheckout = () => {
    if (!selectedVariant) {
      showSideAlert({
        tone: 'warning',
        title: 'Produk belum dipilih',
        message: 'Silakan pilih nominal atau paket produk terlebih dahulu.',
      });
      return;
    }
    if (isEWalletProduct && !ewalletNumber.trim()) {
      const msg = `Nomor Tujuan ${ewalletBrand} wajib diisi.`;
      setEwalletError(msg);
      showSideAlert({
        tone: 'warning',
        title: 'Nomor tujuan kosong',
        message: msg,
      });
      return;
    }
    if (!product || !server || isPostpaid) return;
    router.push({
      pathname: '/checkout/[productId]',
      params: {
        productId: String(server.product_id),
        variantId: String(selectedVariant.id),
        vendor: server.vendor,
        ...(isEWalletProduct && ewalletNumber.trim()
          ? { prefillTarget: ewalletNumber.trim() }
          : {}),
      },
    });
  };

  const goToBill = () => {
    if (!selectedVariant) {
      showSideAlert({
        tone: 'warning',
        title: 'Tagihan belum dipilih',
        message: 'Silakan pilih jenis tagihan terlebih dahulu.',
      });
      return;
    }
    if (!product) return;
    router.push({
      pathname: '/tagihan/[productId]',
      params: {
        productId: String(product.id),
        variantId: String(selectedVariant.id),
      },
    });
  };

  if (productQuery.isPending) {
    return <ProductDetailSkeleton />;
  }

  if (!product || (!isPostpaid && !server)) {
    return (
      <Screen>
        <AppHeader title="Detail produk" />
        <ErrorState
          error={productQuery.error}
          title="Produk tidak bisa dibuka"
          onRetry={() => void productQuery.refetch()}
        />
      </Screen>
    );
  }

  const steps = isPostpaid
    ? ([
        { icon: 'format-list-bulleted', label: 'Pilih jenis' },
        { icon: 'magnify', label: 'Cek tagihan' },
        { icon: 'wallet-outline', label: 'Bayar saldo' },
      ] as const)
    : ([
        { icon: 'numeric-1-circle-outline', label: 'Pilih nominal' },
        { icon: 'account-check-outline', label: 'Isi ID akun' },
        { icon: 'qrcode-scan', label: 'Bayar & selesai' },
      ] as const);

  const cleanName = cleanProductName(product.name);
  const cleanCat = cleanProductName(product.category);
  const isEWalletProduct =
    /wallet|dompet/i.test(cleanCat) ||
    /\b(dana|gopay|go[\s-]?pay|ovo|shopeepay|shopee[\s-]?pay|linkaja|link[\s-]?aja|astrapay|isaku|i\.?saku|sakuku)\b/i.test(
      cleanName,
    );
  const ewalletBrand =
    EWALLET_BRANDS.find((b) => b.match.test(cleanName))?.name ?? cleanName;

  return (
    <Screen
      edges={['left', 'right']}
      safeStyle={{ backgroundColor: colors.coral }}
      style={styles.screenBody}
    >
      <StatusBar style="light" />
      <View style={[styles.purpleBar, { paddingTop: topInset + 8 }]}>
        <View style={styles.purpleGlow} pointerEvents="none" />
        <View style={styles.purpleHeaderRow}>
          <Pressable
            onPress={() => {
              if (router.canGoBack()) router.back();
              else router.replace('/(tabs)/katalog');
            }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Kembali"
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          >
            <MaterialCommunityIcons name="arrow-left" size={20} color="#FFFFFF" />
          </Pressable>
          <View style={styles.headerTitleWrap}>
            <AppText style={styles.headerTitle} numberOfLines={1}>
              Detail produk
            </AppText>
            <AppText style={styles.headerSubtitle} numberOfLines={1}>
              {cleanCat}
            </AppText>
          </View>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, styles.paddedContent]}
      >
        <View style={styles.hero}>
          <View style={styles.media}>
            <ProductArtwork product={product} size={78} />
          </View>
          <View style={styles.heroCopy}>
            <View style={styles.brandRow}>
              <AppText variant="labelSmall" color={colors.coralDark}>
                {cleanCat.toUpperCase()}
              </AppText>
              {isPostpaid ? (
                <View style={styles.serverBadge}>
                  <MaterialCommunityIcons
                    name="receipt-text-outline"
                    size={11}
                    color={colors.coralInk}
                  />
                  <AppText variant="labelSmall" color={colors.coralInk}>
                    TAGIHAN
                  </AppText>
                </View>
              ) : servers.length > 1 ? (
                <View style={styles.serverBadge}>
                  <MaterialCommunityIcons
                    name="server-network"
                    size={11}
                    color={colors.coralInk}
                  />
                  <AppText variant="labelSmall" color={colors.coralInk}>
                    {servers.length} SERVER
                  </AppText>
                </View>
              ) : null}
            </View>
            <AppText
              variant="titleLarge"
              style={styles.heroTitle}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.82}
            >
              {cleanName}
            </AppText>
            {product.brand ? (
              <AppText variant="bodySmall" color={colors.muted}>
                {product.brand}
              </AppText>
            ) : null}
          </View>
        </View>

        <View style={styles.steps}>
          {steps.map((step) => (
            <View key={step.icon} style={styles.step}>
              <MaterialCommunityIcons
                name={step.icon}
                size={16}
                color={colors.teal}
                style={styles.stepIcon}
              />
              <AppText
                variant="bodySmall"
                color={colors.muted}
                numberOfLines={1}
                adjustsFontSizeToFit
                style={styles.stepLabel}
              >
                {step.label}
              </AppText>
            </View>
          ))}
        </View>

        {isPostpaid ? (
          <>
            <InfoBanner
              tone="info"
              title="Nominal tagihan resmi"
              message="Masukkan nomor pelanggan atau ID meter untuk melihat nominal tagihan. Nominal tidak bisa diubah manual."
            />

            <View style={styles.section}>
              <SectionHeader
                eyebrow="Jenis tagihan"
                title="Pilih kategori"
                actionLabel={`${variants.length} pilihan`}
              />
              <View style={styles.variantList}>
                {variants.length ? (
                  variants.map((variant) => (
                    <VariantRow
                      key={`bill-${variant.id}`}
                      variant={variant}
                      selected={String(variant.id) === activeVariantId}
                      onPress={() => setVariantId(String(variant.id))}
                    />
                  ))
                ) : (
                  <InfoBanner
                    tone="warning"
                    title="Belum ada pilihan"
                    message="Belum ada jenis tagihan yang aktif untuk produk ini."
                  />
                )}
              </View>
            </View>
          </>
        ) : (
          <>
            {servers.length > 1 ? (
              <View style={styles.serverTabs}>
                <UnderlineTabs
                  items={serverItems}
                  value={server.vendor}
                  onChange={(key) => {
                    const index = servers.findIndex(
                      (item) => item.vendor === key,
                    );
                    if (index >= 0) {
                      setServerIndex(index);
                      setVariantId(null);
                      setVariantSearch('');
                    }
                  }}
                />
              </View>
            ) : (
              <View style={styles.singleServer}>
                <MaterialCommunityIcons
                  name="server-network"
                  size={15}
                  color={colors.muted}
                />
                <AppText variant="bodySmall" color={colors.muted}>
                  {cleanServerName(server.server_name || server.vendor, serverIndex)}
                </AppText>
              </View>
            )}

            {isEWalletProduct ? (
              <SurfaceCard style={styles.ewalletCard}>
                <AppText variant="titleSmall" style={styles.ewalletCardTitle}>
                  Nomor Tujuan {ewalletBrand}
                </AppText>
                <TextField
                  label={`Nomor Tujuan ${ewalletBrand}`}
                  value={ewalletNumber}
                  onChangeText={(value) => {
                    setEwalletNumber(value.replace(/\D/g, '').slice(0, 16));
                    if (ewalletError) setEwalletError(undefined);
                  }}
                  keyboardType="number-pad"
                  placeholder="Contoh: 081234567890"
                  hint={`Pastikan nomor terdaftar di akun ${ewalletBrand} tujuan.`}
                  errorText={ewalletError}
                  left={<TextInput.Icon icon="wallet-outline" color={colors.coral} />}
                />
              </SurfaceCard>
            ) : null}

            <View style={styles.section}>
              <SectionHeader
                eyebrow="Nominal"
                title="Pilih produk"
                actionLabel={`${variants.length} pilihan`}
              />

              {!isEWalletProduct && variants.length > 6 ? (
                <TextField
                  placeholder="Cari nominal (contoh: 86, 100rb, weekly)…"
                  value={variantSearch}
                  onChangeText={setVariantSearch}
                  autoCapitalize="none"
                  autoCorrect={false}
                  left={<TextInput.Icon icon="magnify" color={colors.muted} />}
                  right={
                    variantSearch ? (
                      <TextInput.Icon
                        icon="close-circle"
                        color={colors.muted}
                        forceTextInputFocus={false}
                        onPress={() => setVariantSearch('')}
                      />
                    ) : undefined
                  }
                />
              ) : null}

              {variants.length === 0 ? (
                <InfoBanner
                  tone="warning"
                  title="Stok kosong"
                  message="Belum ada nominal yang tersedia di server ini. Coba pilih server lain."
                />
              ) : filteredVariants.length === 0 ? (
                <InfoBanner
                  tone="info"
                  title="Nominal tidak ditemukan"
                  message={`Tidak ada pilihan yang cocok dengan "${variantSearch}".`}
                />
              ) : useGridLayout ? (
                <View style={styles.variantGrid}>
                  {filteredVariants.map((variant) => (
                    <View
                      key={`${server.vendor}-${variant.id}`}
                      style={styles.variantGridItem}
                    >
                      <VariantGridCard
                        variant={variant}
                        selected={String(variant.id) === activeVariantId}
                        hideStock={isEWalletProduct}
                        onPress={() => setVariantId(String(variant.id))}
                      />
                    </View>
                  ))}
                </View>
              ) : (
                <View style={styles.variantList}>
                  {filteredVariants.map((variant) => (
                    <VariantRow
                      key={`${server.vendor}-${variant.id}`}
                      variant={variant}
                      selected={String(variant.id) === activeVariantId}
                      hideStock={isEWalletProduct}
                      onPress={() => setVariantId(String(variant.id))}
                    />
                  ))}
                </View>
              )}
            </View>

            {selectedVariant?.note ? (
              <InfoBanner
                tone="info"
                title="Catatan produk"
                message={selectedVariant.note}
                copyable
              />
            ) : null}
          </>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={styles.footerPrice}>
          <AppText variant="labelSmall" color={colors.muted}>
            {isPostpaid
              ? 'BIAYA LAYANAN'
              : isOpenDenom(selectedVariant)
                ? 'NOMINAL BEBAS'
                : 'HARGA'}
          </AppText>
          <AppText
            style={styles.priceValue}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {isPostpaid
              ? billVariantFee(selectedVariant) > 0
                ? formatRupiah(billVariantFee(selectedVariant))
                : 'Tanpa biaya'
              : isOpenDenom(selectedVariant)
                ? 'Ditentukan nanti'
                : selectedVariant
                  ? formatRupiah(selectedVariant.price)
                  : '—'}
          </AppText>
        </View>
        <PrimaryButton
          fullWidth={false}
          onPress={isPostpaid ? goToBill : goToCheckout}
          style={styles.cta}
        >
          {isPostpaid ? 'Cek tagihan' : 'Lanjut'}
        </PrimaryButton>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screenBody: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  purpleBar: {
    backgroundColor: colors.coral,
    paddingHorizontal: layout.screenPadding - 4,
    paddingBottom: spacing.md,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: colors.coralDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 5,
    elevation: 4,
    zIndex: 10,
  },
  purpleGlow: {
    position: 'absolute',
    top: -35,
    right: -25,
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: 'rgba(139, 92, 246, 0.25)',
  },
  purpleHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    minHeight: 40,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  pressed: {
    opacity: 0.75,
    transform: [{ scale: 0.95 }],
  },
  headerTitleWrap: {
    flex: 1,
    minWidth: 0,
  },
  headerTitle: {
    fontFamily: fonts.bold,
    fontSize: 17,
    lineHeight: 22,
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 16,
    color: 'rgba(255, 255, 255, 0.84)',
  },
  paddedContent: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
  },
  content: {
    paddingBottom: spacing.xl,
    gap: spacing.base,
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.base,
    marginTop: spacing.xs,
  },
  media: {
    width: 92,
    height: 92,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  heroCopy: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  heroTitle: {
    fontFamily: fonts.bold,
    fontSize: 18,
    lineHeight: 24,
    color: colors.ink,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  serverBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.coralSoft,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  steps: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.sm,
    padding: spacing.md,
  },
  step: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  stepIcon: {
    flexShrink: 0,
  },
  stepLabel: {
    flexShrink: 1,
  },
  serverTabs: {
    marginTop: spacing.xs,
  },
  singleServer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: spacing.xs,
  },
  section: {
    gap: spacing.md,
  },
  ewalletCard: {
    gap: spacing.sm,
    padding: spacing.md + 2,
    borderRadius: radius.md + 2,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.line,
  },
  ewalletCardTitle: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.ink,
  },
  variantList: {
    gap: spacing.sm,
  },
  variantGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.sm,
  },
  variantGridItem: {
    width: '48.5%',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    marginTop: spacing.sm,
    backgroundColor: colors.paper,
  },
  footerPrice: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  priceValue: {
    fontFamily: fonts.monoMedium,
    fontSize: 17,
    color: colors.ink,
  },
  cta: {
    minWidth: 130,
    flexShrink: 0,
  },
});
