import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Dialog, Portal } from 'react-native-paper';

import type { HomeCategory } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { FlashSaleSection } from '@/components/product/FlashSaleSection';
import { ProductCard } from '@/components/product/ProductCard';
import { AppLogo } from '@/components/ui/AppLogo';
import { AppText } from '@/components/ui/AppText';
import { CsWarningBanner } from '@/components/ui/CsWarningBanner';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { RemoteArtwork } from '@/components/ui/RemoteArtwork';
import { ScreenScroll } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { HomeSkeleton } from '@/components/ui/Skeleton';
import { ErrorState } from '@/components/ui/States';
import { BalanceCard } from '@/components/wallet/BalanceCard';
import { useBalance } from '@/hooks/useBalance';
import { useAppConfig } from '@/hooks/useAppConfig';
import { useDoubleBackToExit } from '@/hooks/useBackHandler';
import { useHome } from '@/hooks/useHome';
import { useMe } from '@/hooks/useMe';
import { firstName, getInitials } from '@/lib/format';
import { cleanProductName } from '@/lib/products';
import { dismissInfoModal, shouldShowInfoModal } from '@/lib/storage';
import { colors, fonts, layout, radius, spacing } from '@/theme/tokens';

function maskPhoneNumbers(text?: string | null): string {
  if (!text) return '';
  return text.replace(/(?:\+?62|0)[\d\s-]{6,14}\d/g, (match) => {
    const digits = match.replace(/\D/g, '');
    if (digits.length < 7) return match;
    const head = digits.slice(0, 4);
    const tail = digits.slice(-3);
    return `${head}****${tail}`;
  });
}

export default function HomeScreen() {
  const { user } = useAuth();
  const meQuery = useMe();
  const balanceQuery = useBalance();
  const homeQuery = useHome();
  const configQuery = useAppConfig();

  useDoubleBackToExit();

  const [infoVisible, setInfoVisible] = useState(false);
  const [modalCopied, setModalCopied] = useState(false);

  const profile = meQuery.data ?? user;
  const home = homeQuery.data;
  const settings = home?.settings;
  const billsEnabled = configQuery.data?.features?.bills !== false;
  const categories = home?.prepaid_categories?.length
    ? home.prepaid_categories
    : home?.categories?.filter((category) => category.type !== 'postpaid') ?? [];
  const billCategories = billsEnabled
    ? home?.bill_categories?.length
      ? home.bill_categories
      : home?.categories?.filter((category) => category.type === 'postpaid') ?? []
    : [];
  const allCategories = [...categories, ...billCategories];
  const visibleCategories = allCategories.slice(0, 7);
  const featured = (home?.featured_products ?? []).filter(
    (product) => !product.is_postpaid && product.product_type !== 'postpaid',
  );
  const testimonials = home?.testimonials ?? [];
  const shopClosed = settings?.shop_status?.isOpen === false;

  useEffect(() => {
    if (!settings?.info_modal_active || !settings.info_modal_text) return;
    let active = true;

    void shouldShowInfoModal().then((show) => {
      if (active && show) setInfoVisible(true);
    });

    return () => {
      active = false;
    };
  }, [settings?.info_modal_active, settings?.info_modal_text]);

  const dismissInfo = () => {
    setInfoVisible(false);
    void dismissInfoModal();
  };

  const refresh = () => {
    void homeQuery.refetch();
    void balanceQuery.refetch();
    void meQuery.refetch();
  };

  const refreshing =
    homeQuery.isRefetching ||
    balanceQuery.isRefetching ||
    meQuery.isRefetching;

  if (homeQuery.isPending) {
    return (
      <ScreenScroll
        safeStyle={{ backgroundColor: colors.coral }}
        style={styles.screenScroll}
        contentContainerStyle={styles.scrollContent}
      >
        <StatusBar style="light" />
        <HomeSkeleton />
      </ScreenScroll>
    );
  }

  if (homeQuery.isError && !homeQuery.data) {
    return (
      <ScreenScroll
        padded={false}
        safeStyle={{ backgroundColor: colors.coral }}
        style={styles.screenScroll}
        contentContainerStyle={styles.scrollContent}
      >
        <StatusBar style="light" />
        <View style={styles.heroSection}>
          <HomeTopBar
            onNotification={() => {
              if (settings?.info_modal_text) {
                setInfoVisible(true);
              } else {
                router.push('/informasi');
              }
            }}
            onChat={() => router.push('/bantuan')}
            hasNotification={Boolean(settings?.info_modal_text)}
          />
        </View>
        <View style={styles.bodyContent}>
          <ErrorState
            error={homeQuery.error}
            title="Beranda belum bisa dimuat"
            onRetry={refresh}
          />
        </View>
      </ScreenScroll>
    );
  }

  return (
    <>
      <StatusBar style="light" />
      <ScreenScroll
        refreshing={refreshing}
        onRefresh={refresh}
        padded={false}
        edges={['top', 'left', 'right']}
        safeStyle={{ backgroundColor: colors.coral }}
        style={styles.screenScroll}
        contentContainerStyle={styles.scrollContent}
      >
        {/* BRImo-style Purple Hero Section */}
        <View style={styles.heroSection}>
          <HomeTopBar
            onNotification={() => {
              if (settings?.info_modal_text) {
                setInfoVisible(true);
              } else {
                router.push('/informasi');
              }
            }}
            onChat={() => router.push('/bantuan')}
            hasNotification={Boolean(settings?.info_modal_text)}
          />

          <View style={styles.greeting}>
            <AppText
              variant="headlineSmall"
              style={styles.greetingTitle}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              Halo, {firstName(profile?.display_name) || 'Pengguna'}
            </AppText>
          </View>

          {shopClosed ? (
            <InfoBanner
              tone="warning"
              title="Toko sedang tutup"
              message={
                settings?.shop_status?.message ||
                'Pesanan baru belum bisa diproses saat ini.'
              }
              style={styles.banner}
            />
          ) : null}

          <BalanceCard
            key="balance-card-clean"
            balance={balanceQuery.data?.balance ?? profile?.balance ?? 0}
            limit={balanceQuery.data?.balance_limit ?? profile?.balance_limit}
            onTopup={() => router.push('/topup')}
            onHistory={() => router.push('/saldo/riwayat')}
            style={styles.balanceCardOverride}
          />
        </View>

        {/* Clean Light Body Content Area */}
        <View style={styles.bodyContent}>
          {visibleCategories.length ? (
            <View style={styles.section}>
              <SectionHeader eyebrow="Jelajahi" title="Kategori" />
              <View style={styles.categoryGrid}>
                {visibleCategories.map((category) => (
                  <CategoryCard
                    key={`${category.type || 'cat'}-${category.slug || category.name}`}
                    category={category}
                    onPress={() =>
                      router.push({
                        pathname: '/(tabs)/katalog',
                        params:
                          category.type === 'postpaid'
                            ? { type: 'postpaid', category: category.name }
                            : { category: category.name },
                      })
                    }
                  />
                ))}

                <Pressable
                  onPress={() => router.push('/(tabs)/katalog')}
                  accessibilityRole="button"
                  accessibilityLabel="Lihat semua kategori dan produk"
                  style={({ pressed }) => [
                    styles.categoryCard,
                    pressed && styles.pressedScale,
                  ]}
                >
                  <View style={[styles.categoryIcon, styles.seeAllIcon]}>
                    <MaterialCommunityIcons
                      name="view-grid-outline"
                      size={22}
                      color="#6D28D9"
                    />
                  </View>
                  <AppText
                    variant="labelMedium"
                    numberOfLines={2}
                    style={[styles.categoryName, styles.seeAllCategoryText]}
                  >
                    Lihat Semua
                  </AppText>
                </Pressable>
              </View>
            </View>
          ) : null}

          <FlashSaleSection
            products={featured}
            onSelectProduct={(productId) =>
              router.push({
                pathname: '/produk/[id]',
                params: { id: String(productId) },
              })
            }
            onSeeAll={() => router.push('/flash-sale')}
          />

          <View style={styles.section}>
            <SectionHeader
              eyebrow="Paling dicari"
              title="Pilihan cepat"
              actionLabel="Lihat semua"
              onAction={() => router.push('/(tabs)/katalog')}
            />
            {featured.length ? (
              <View style={styles.grid}>
                {featured.slice(0, 6).map((product) => (
                  <View key={`${product.vendor}-${product.id}`} style={styles.gridItem}>
                    <ProductCard
                      product={product}
                      serverCount={product.servers?.length}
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
            ) : (
              <InfoBanner
                tone="info"
                title="Katalog sedang disiapkan"
                message="Produk akan muncul di sini setelah sinkronisasi selesai."
              />
            )}
          </View>

          {testimonials.length ? (
            <View style={styles.section}>
              <SectionHeader eyebrow="Cerita pembeli" title="Kata mereka" />
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.testimonialRow}
              >
                {testimonials.slice(0, 8).map((testimonial) => {
                  const displayName = maskPhoneNumbers(testimonial.name) || 'Pelanggan';
                  const displayText = maskPhoneNumbers(testimonial.text);

                  return (
                    <View key={testimonial.id} style={styles.testimonialCard}>
                      <View style={styles.testimonialHeader}>
                        <View style={styles.testimonialAuthor}>
                          <View style={styles.testimonialAvatar}>
                            <AppText style={styles.testimonialAvatarText}>
                              {getInitials(displayName)}
                            </AppText>
                          </View>
                          <View style={styles.testimonialAuthorInfo}>
                            <AppText
                              variant="labelMedium"
                              style={styles.testimonialName}
                              numberOfLines={1}
                            >
                              {displayName}
                            </AppText>
                            <View style={styles.verifiedRow}>
                              <MaterialCommunityIcons
                                name="check-decagram"
                                size={11}
                                color={colors.teal}
                              />
                              <AppText style={styles.verifiedText}>
                                Terverifikasi
                              </AppText>
                            </View>
                          </View>
                        </View>

                        <View style={styles.stars}>
                          {Array.from({ length: 5 }).map((_, index) => (
                            <MaterialCommunityIcons
                              key={index}
                              name={index < testimonial.rating ? 'star' : 'star-outline'}
                              size={13}
                              color="#F59E0B"
                            />
                          ))}
                        </View>
                      </View>

                      <View style={styles.testimonialQuoteBox}>
                        <AppText
                          variant="bodyMedium"
                          style={styles.testimonialText}
                          numberOfLines={3}
                        >
                          “{displayText}”
                        </AppText>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          <View style={styles.supportWrap}>
            <View style={styles.supportCard}>
              <View style={styles.supportCopy}>
                <AppText variant="titleMedium">Butuh bantuan?</AppText>
                <AppText variant="bodySmall" color={colors.muted}>
                  Tim CS siap membantu lewat WhatsApp.
                </AppText>
              </View>
              <Pressable
                onPress={() => router.push('/bantuan')}
                style={({ pressed }) => [
                  styles.supportButton,
                  pressed && styles.pressed,
                ]}
              >
                <MaterialCommunityIcons
                  name="whatsapp"
                  size={18}
                  color={colors.surface}
                />
                <AppText variant="labelMedium" style={styles.supportLabel}>
                  Hubungi
                </AppText>
              </Pressable>
            </View>
            <CsWarningBanner compact />
          </View>

          <AppText variant="bodySmall" color={colors.muted} align="center" style={styles.footer}>
            Noxarianet · produk digital & top up
          </AppText>
        </View>
      </ScreenScroll>

      <Portal>
        <Dialog
          visible={infoVisible}
          onDismiss={dismissInfo}
          style={styles.dialog}
        >
          {/* Header Dialog */}
          <View style={styles.dialogHeader}>
            <View style={styles.dialogHeaderTitleRow}>
              <View style={styles.dialogHeaderIconBadge}>
                <MaterialCommunityIcons name="bullhorn-outline" size={18} color={colors.coral} />
              </View>
              <AppText variant="titleMedium" style={styles.dialogTitle}>
                Informasi
              </AppText>
            </View>
            <Pressable
              onPress={dismissInfo}
              hitSlop={12}
              style={({ pressed }) => [styles.dialogCloseBtn, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Tutup"
            >
              <MaterialCommunityIcons name="close" size={18} color={colors.muted} />
            </Pressable>
          </View>

          {/* Scrollable Content */}
          <ScrollView
            showsVerticalScrollIndicator={false}
            style={styles.dialogScrollArea}
            contentContainerStyle={styles.dialogContent}
          >
            {settings?.info_modal_image ? (
              <View style={styles.dialogImageWrap}>
                <Image
                  source={{ uri: settings.info_modal_image }}
                  style={styles.dialogImage}
                  contentFit="contain"
                />
              </View>
            ) : null}
            <AppText variant="bodyMedium" selectable style={styles.dialogBodyText}>
              {settings?.info_modal_text}
            </AppText>
          </ScrollView>

          {/* Responsive Action Buttons */}
          <View style={styles.dialogActionsWrap}>
            {/* Secondary Row: Salin & Lihat Semua */}
            <View style={styles.actionSecondaryRow}>
              {settings?.info_modal_text ? (
                <Pressable
                  onPress={async () => {
                    try {
                      await Clipboard.setStringAsync(settings.info_modal_text || '');
                      setModalCopied(true);
                      Alert.alert(
                        'Teks Disalin',
                        'Isi pengumuman berhasil disalin ke clipboard perangkatmu.',
                        [{ text: 'OK' }],
                      );
                      setTimeout(() => setModalCopied(false), 2500);
                    } catch {}
                  }}
                  style={({ pressed }) => [
                    styles.actionSecondaryBtn,
                    modalCopied && styles.actionSecondaryBtnSuccess,
                    pressed && styles.actionBtnPressed,
                  ]}
                  accessibilityRole="button"
                >
                  <MaterialCommunityIcons
                    name={modalCopied ? 'check-circle' : 'content-copy'}
                    size={15}
                    color={modalCopied ? colors.teal : colors.coral}
                  />
                  <AppText
                    variant="labelMedium"
                    color={modalCopied ? colors.teal : colors.coral}
                    numberOfLines={1}
                  >
                    {modalCopied ? 'Tersalin' : 'Salin Teks'}
                  </AppText>
                </Pressable>
              ) : null}

              <Pressable
                onPress={() => {
                  dismissInfo();
                  router.push('/informasi');
                }}
                style={({ pressed }) => [styles.actionSecondaryBtn, pressed && styles.actionBtnPressed]}
                accessibilityRole="button"
              >
                <MaterialCommunityIcons
                  name="newspaper-variant-outline"
                  size={15}
                  color={colors.inkSoft}
                />
                <AppText variant="labelMedium" color={colors.inkSoft} numberOfLines={1}>
                  Lihat Semua
                </AppText>
              </Pressable>
            </View>

            {/* Primary Full Width Button: Mengerti */}
            <Pressable
              onPress={dismissInfo}
              style={({ pressed }) => [styles.actionPrimaryBtn, pressed && styles.actionBtnPressed]}
              accessibilityRole="button"
            >
              <AppText variant="labelLarge" style={styles.actionPrimaryText}>
                Mengerti
              </AppText>
            </Pressable>
          </View>
        </Dialog>
      </Portal>
    </>
  );
}

function HomeTopBar({
  onNotification,
  onChat,
  hasNotification,
}: {
  onNotification?: () => void;
  onChat?: () => void;
  hasNotification?: boolean;
}) {
  return (
    <View style={styles.topBar}>
      <View style={styles.topBarLeft}>
        <View style={styles.logoBadge}>
          <AppLogo size={28} rounded />
        </View>
        <View style={styles.brand}>
          <AppText variant="titleMedium" style={styles.brandName} numberOfLines={1}>
            NOXARIANET
          </AppText>
        </View>
      </View>

      <View style={styles.topBarActions}>
        <Pressable
          onPress={onChat}
          accessibilityRole="button"
          accessibilityLabel="Bantuan CS"
          style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
        >
          <MaterialCommunityIcons
            name="chat-processing-outline"
            size={18}
            color="#FFFFFF"
          />
        </Pressable>

        <Pressable
          onPress={onNotification}
          accessibilityRole="button"
          accessibilityLabel="Pusat Informasi & Pengumuman"
          style={({ pressed }) => [styles.actionBtn, pressed && styles.pressed]}
        >
          <MaterialCommunityIcons
            name="bell-outline"
            size={18}
            color="#FFFFFF"
          />
          {hasNotification ? <View style={styles.actionDot} /> : null}
        </Pressable>
      </View>
    </View>
  );
}

function CategoryCard({
  category,
  onPress,
}: {
  category: HomeCategory;
  onPress: () => void;
}) {
  const cleanName = cleanProductName(category.name);
  const lower = cleanName.toLowerCase();
  const isPremiumApp = lower.includes('aplikasi') || lower.includes('premium');
  const isEWallet = lower.includes('wallet') || lower.includes('dompet');

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.categoryCard, pressed && styles.pressedScale]}
    >
      <View
        style={[
          styles.categoryIcon,
          isPremiumApp && styles.premiumCategoryIcon,
          isEWallet && styles.ewalletCategoryIcon,
        ]}
      >
        {isPremiumApp ? (
          <View style={styles.customCategoryIconWrap}>
            <MaterialCommunityIcons
              name="crown"
              size={24}
              color="#6D28D9"
            />
            <MaterialCommunityIcons
              name="star-four-points"
              size={10}
              color="#F59E0B"
              style={styles.premiumSparkle}
            />
          </View>
        ) : isEWallet ? (
          <MaterialCommunityIcons
            name="wallet"
            size={23}
            color="#00A88F"
          />
        ) : (
          <RemoteArtwork
            uri={category.icon}
            label={category.name}
            size={26}
            cornerRadius={0}
            style={styles.categoryImage}
          />
        )}
      </View>
      <AppText variant="labelMedium" numberOfLines={2} style={styles.categoryName}>
        {cleanName}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screenScroll: {
    backgroundColor: colors.paper,
  },
  scrollContent: {
    backgroundColor: colors.paper,
    flexGrow: 1,
  },
  // BRImo-style Purple Hero Section
  heroSection: {
    backgroundColor: colors.coral, // #4D1B8C
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xs,
    paddingBottom: spacing.base + 16,
    position: 'relative',
    overflow: 'hidden',
  },

  // Top Bar inside Hero
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
    marginRight: spacing.sm,
  },
  logoBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 2,
  },
  brand: {
    flexShrink: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  brandName: {
    letterSpacing: 0.8,
    fontFamily: fonts.extraBold,
    fontSize: 16,
    color: '#FFFFFF',
  },
  topBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  actionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  actionDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#FF3B30',
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },

  // Greeting inside Hero
  greeting: {
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  greetingTitle: {
    fontFamily: fonts.bold,
    fontSize: 18,
    lineHeight: 24,
    color: '#FFFFFF',
  },

  // Balance section inside Hero (tanpa box card)
  balanceCardOverride: {
    marginTop: spacing.sm,
  },

  banner: {
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  pressed: {
    opacity: 0.7,
  },
  pressedScale: {
    opacity: 0.78,
    transform: [{ scale: 0.95 }],
  },

  // Body Content below Hero (melengkung ke bawah di sisi kiri & kanan)
  bodyContent: {
    backgroundColor: colors.paper,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    marginTop: -14,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.base + 2,
    gap: spacing.xl,
    flex: 1,
  },
  section: {
    gap: spacing.md,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
    rowGap: spacing.md,
  },
  categoryCard: {
    width: '25%',
    paddingHorizontal: 3,
    alignItems: 'center',
    gap: 6,
  },
  seeAllIcon: {
    backgroundColor: '#EFE7FC',
    borderColor: '#D5C2FA',
  },
  seeAllCategoryText: {
    color: '#6D28D9',
    fontFamily: fonts.bold,
  },
  categoryIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F6F2FF',
    borderWidth: 1,
    borderColor: '#E5DAFA',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.coralDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  categoryImage: {
    width: 26,
    height: 26,
  },
  customCategoryIconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  premiumCategoryIcon: {
    backgroundColor: '#F4EDFF',
    borderColor: '#DFCFFA',
  },
  premiumSparkle: {
    position: 'absolute',
    top: -3,
    right: -6,
  },
  ewalletCategoryIcon: {
    backgroundColor: '#E6FBF6',
    borderColor: '#B8F0E3',
  },
  categoryName: {
    fontFamily: fonts.semiBold,
    fontSize: 11.5,
    lineHeight: 15,
    textAlign: 'center',
    color: colors.ink,
    minHeight: 30,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.sm,
  },
  gridItem: {
    width: '48.2%',
  },
  testimonialRow: {
    gap: spacing.sm + 2,
    paddingRight: spacing.base,
    paddingVertical: 2,
  },
  testimonialCard: {
    width: 268,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: spacing.md + 2,
    gap: spacing.sm + 2,
    shadowColor: colors.coralDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  testimonialHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  testimonialAuthor: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
    minWidth: 0,
  },
  testimonialAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.coralSoft,
    borderWidth: 1,
    borderColor: 'rgba(77, 27, 140, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  testimonialAvatarText: {
    fontFamily: fonts.bold,
    fontSize: 12,
    color: colors.coralDark,
  },
  testimonialAuthorInfo: {
    flex: 1,
    minWidth: 0,
  },
  testimonialName: {
    fontFamily: fonts.bold,
    fontSize: 12.5,
    color: colors.ink,
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  verifiedText: {
    fontFamily: fonts.medium,
    fontSize: 10,
    color: colors.tealInk,
  },
  stars: {
    flexDirection: 'row',
    gap: 1.5,
    flexShrink: 0,
  },
  testimonialQuoteBox: {
    backgroundColor: '#FAF9FE',
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.sm + 2,
    borderWidth: 1,
    borderColor: '#F0ECF9',
  },
  testimonialText: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 19,
    color: colors.inkSoft,
  },
  supportWrap: {
    gap: spacing.sm,
  },
  supportCard: {
    backgroundColor: colors.tealSoft,
    borderWidth: 1,
    borderColor: '#C4E2D8',
    borderRadius: radius.sm,
    padding: spacing.base,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  supportCopy: {
    flex: 1,
    minWidth: 140,
    gap: 2,
  },
  supportButton: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.teal,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    minHeight: 40,
  },
  supportLabel: {
    color: colors.surface,
    fontFamily: fonts.semiBold,
  },
  footer: {
    marginTop: spacing.xs,
  },
  dialog: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.xl,
    maxWidth: 420,
    width: '92%',
    marginHorizontal: 0,
    alignSelf: 'center',
    padding: 0,
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
  },
  dialogHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingTop: spacing.base,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  dialogHeaderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  dialogHeaderIconBadge: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: colors.coralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialogTitle: {
    fontFamily: fonts.bold,
    fontSize: 17,
    color: colors.ink,
    flex: 1,
  },
  dialogCloseBtn: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceMuted,
  },
  dialogScrollArea: {
    maxHeight: 380,
  },
  dialogContent: {
    padding: spacing.base,
    gap: spacing.md,
  },
  dialogImageWrap: {
    width: '100%',
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.line,
  },
  dialogImage: {
    width: '100%',
    aspectRatio: 16 / 9,
    maxHeight: 190,
  },
  dialogBodyText: {
    color: colors.inkSoft,
    lineHeight: 22,
    fontSize: 14,
  },
  dialogActionsWrap: {
    padding: spacing.base,
    paddingTop: spacing.sm,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: '#FFFFFF',
  },
  actionSecondaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  actionSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.line,
  },
  actionSecondaryBtnSuccess: {
    backgroundColor: colors.tealSoft,
    borderColor: colors.teal,
  },
  actionPrimaryBtn: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.coral,
    elevation: 2,
  },
  actionPrimaryText: {
    color: '#FFFFFF',
    fontFamily: fonts.bold,
    fontSize: 15,
  },
  actionBtnPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
});
