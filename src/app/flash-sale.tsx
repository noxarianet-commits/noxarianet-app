import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { ProductArtwork } from '@/components/product/ProductArtwork';
import { AppText } from '@/components/ui/AppText';
import { ScreenScroll } from '@/components/ui/Screen';
import { EmptyState } from '@/components/ui/States';
import { FilterChips } from '@/components/ui/Tabs';
import { useSafeBack } from '@/hooks/useBackHandler';
import { useHome } from '@/hooks/useHome';
import { formatRupiah } from '@/lib/format';
import { colors, fonts, layout, radius, spacing } from '@/theme/tokens';

type FlashCategoryKey =
  | 'ALL'
  | 'APLIKASI_PREMIUM'
  | 'E_WALLET'
  | 'GAME'
  | 'PULSA_DATA';

type FlashSession = {
  id: string;
  time: string;
  statusLabel: string;
  isActive: boolean;
  startInfo: string;
};

type FlashSaleCatalogItem = {
  id: string;
  sessionId: string;
  category: Exclude<FlashCategoryKey, 'ALL'>;
  categoryLabel: string;
  name: string;
  originalPrice: number;
  promoPrice: number;
  discountPercent: number;
  soldPercent: number;
  stockLabel: string;
};

const FLASH_SESSIONS: FlashSession[] = [
  {
    id: '12:00',
    time: '12:00',
    statusLabel: 'Sedang Berjalan',
    isActive: true,
    startInfo: 'Berakhir dalam',
  },
  {
    id: '15:00',
    time: '15:00',
    statusLabel: 'Akan Datang',
    isActive: false,
    startInfo: 'Mulai pukul 15:00 WIB',
  },
  {
    id: '18:00',
    time: '18:00',
    statusLabel: 'Akan Datang',
    isActive: false,
    startInfo: 'Mulai pukul 18:00 WIB',
  },
  {
    id: '21:00',
    time: '21:00',
    statusLabel: 'Akan Datang',
    isActive: false,
    startInfo: 'Mulai pukul 21:00 WIB',
  },
  {
    id: '00:00',
    time: '00:00',
    statusLabel: 'Besok',
    isActive: false,
    startInfo: 'Mulai besok 00:00 WIB',
  },
];

const CATEGORY_CHIPS: { key: FlashCategoryKey; label: string }[] = [
  { key: 'ALL', label: 'Semua' },
  { key: 'APLIKASI_PREMIUM', label: 'Aplikasi Premium' },
  { key: 'E_WALLET', label: 'E-Wallet' },
  { key: 'GAME', label: 'Top Up Game' },
  { key: 'PULSA_DATA', label: 'Pulsa & Data' },
];

const FLASH_SALE_ITEMS: FlashSaleCatalogItem[] = [
  // Sesi 12:00 (Sedang Berjalan)
  {
    id: 'fs-12-canva',
    sessionId: '12:00',
    category: 'APLIKASI_PREMIUM',
    categoryLabel: 'Aplikasi Premium',
    name: 'Canva Pro 1 Bulan (Private)',
    originalPrice: 25000,
    promoPrice: 14900,
    discountPercent: 40,
    soldPercent: 88,
    stockLabel: 'Tersisa 3',
  },
  {
    id: 'fs-12-dana',
    sessionId: '12:00',
    category: 'E_WALLET',
    categoryLabel: 'E-Wallet',
    name: 'Saldo DANA Rp 50.000',
    originalPrice: 52500,
    promoPrice: 48500,
    discountPercent: 8,
    soldPercent: 92,
    stockLabel: 'Segera Habis',
  },
  {
    id: 'fs-12-ml',
    sessionId: '12:00',
    category: 'GAME',
    categoryLabel: 'Top Up Game',
    name: 'Mobile Legends 86 Diamonds',
    originalPrice: 28000,
    promoPrice: 18200,
    discountPercent: 35,
    soldPercent: 84,
    stockLabel: 'Tersisa 4',
  },
  {
    id: 'fs-12-capcut',
    sessionId: '12:00',
    category: 'APLIKASI_PREMIUM',
    categoryLabel: 'Aplikasi Premium',
    name: 'CapCut Pro 30 Hari',
    originalPrice: 35000,
    promoPrice: 22900,
    discountPercent: 35,
    soldPercent: 74,
    stockLabel: 'Tersisa 6',
  },
  {
    id: 'fs-12-gopay',
    sessionId: '12:00',
    category: 'E_WALLET',
    categoryLabel: 'E-Wallet',
    name: 'GoPay Customer Rp 50.000',
    originalPrice: 52000,
    promoPrice: 48900,
    discountPercent: 6,
    soldPercent: 79,
    stockLabel: 'Tersisa 5',
  },
  {
    id: 'fs-12-tsel',
    sessionId: '12:00',
    category: 'PULSA_DATA',
    categoryLabel: 'Pulsa & Data',
    name: 'Pulsa Telkomsel 50.000',
    originalPrice: 51500,
    promoPrice: 46900,
    discountPercent: 9,
    soldPercent: 68,
    stockLabel: 'Tersisa 8',
  },

  // Sesi 15:00 (Akan Datang)
  {
    id: 'fs-15-spotify',
    sessionId: '15:00',
    category: 'APLIKASI_PREMIUM',
    categoryLabel: 'Aplikasi Premium',
    name: 'Spotify Premium 1 Bulan',
    originalPrice: 30000,
    promoPrice: 16500,
    discountPercent: 45,
    soldPercent: 0,
    stockLabel: 'Kuota 20 pcs',
  },
  {
    id: 'fs-15-ovo',
    sessionId: '15:00',
    category: 'E_WALLET',
    categoryLabel: 'E-Wallet',
    name: 'OVO Cash Rp 100.000',
    originalPrice: 103000,
    promoPrice: 97500,
    discountPercent: 5,
    soldPercent: 0,
    stockLabel: 'Kuota 15 pcs',
  },
  {
    id: 'fs-15-ff',
    sessionId: '15:00',
    category: 'GAME',
    categoryLabel: 'Top Up Game',
    name: 'Free Fire 140 Diamonds',
    originalPrice: 22000,
    promoPrice: 15800,
    discountPercent: 28,
    soldPercent: 0,
    stockLabel: 'Kuota 30 pcs',
  },
  {
    id: 'fs-15-youtube',
    sessionId: '15:00',
    category: 'APLIKASI_PREMIUM',
    categoryLabel: 'Aplikasi Premium',
    name: 'YouTube Premium 1 Bulan',
    originalPrice: 25000,
    promoPrice: 12900,
    discountPercent: 48,
    soldPercent: 0,
    stockLabel: 'Kuota 25 pcs',
  },

  // Sesi 18:00 (Akan Datang)
  {
    id: 'fs-18-chatgpt',
    sessionId: '18:00',
    category: 'APLIKASI_PREMIUM',
    categoryLabel: 'Aplikasi Premium',
    name: 'ChatGPT Plus 1 Bulan',
    originalPrice: 85000,
    promoPrice: 54900,
    discountPercent: 35,
    soldPercent: 0,
    stockLabel: 'Kuota 10 pcs',
  },
  {
    id: 'fs-18-shopeepay',
    sessionId: '18:00',
    category: 'E_WALLET',
    categoryLabel: 'E-Wallet',
    name: 'ShopeePay Rp 50.000',
    originalPrice: 52000,
    promoPrice: 48000,
    discountPercent: 8,
    soldPercent: 0,
    stockLabel: 'Kuota 20 pcs',
  },
  {
    id: 'fs-18-valorant',
    sessionId: '18:00',
    category: 'GAME',
    categoryLabel: 'Top Up Game',
    name: 'Valorant 475 Points',
    originalPrice: 56000,
    promoPrice: 42500,
    discountPercent: 24,
    soldPercent: 0,
    stockLabel: 'Kuota 15 pcs',
  },
  {
    id: 'fs-18-xl',
    sessionId: '18:00',
    category: 'PULSA_DATA',
    categoryLabel: 'Pulsa & Data',
    name: 'XL Xtra Combo Flex 15GB',
    originalPrice: 42000,
    promoPrice: 31900,
    discountPercent: 24,
    soldPercent: 0,
    stockLabel: 'Kuota 20 pcs',
  },

  // Sesi 21:00 (Akan Datang)
  {
    id: 'fs-21-netflix',
    sessionId: '21:00',
    category: 'APLIKASI_PREMIUM',
    categoryLabel: 'Aplikasi Premium',
    name: 'Netflix UHD 1 Bulan (1P1U)',
    originalPrice: 45000,
    promoPrice: 28900,
    discountPercent: 36,
    soldPercent: 0,
    stockLabel: 'Kuota 12 pcs',
  },
  {
    id: 'fs-21-dana100',
    sessionId: '21:00',
    category: 'E_WALLET',
    categoryLabel: 'E-Wallet',
    name: 'Saldo DANA Rp 100.000',
    originalPrice: 103000,
    promoPrice: 96900,
    discountPercent: 6,
    soldPercent: 0,
    stockLabel: 'Kuota 15 pcs',
  },
  {
    id: 'fs-21-pubg',
    sessionId: '21:00',
    category: 'GAME',
    categoryLabel: 'Top Up Game',
    name: 'PUBG Mobile 60 UC',
    originalPrice: 16000,
    promoPrice: 11500,
    discountPercent: 28,
    soldPercent: 0,
    stockLabel: 'Kuota 30 pcs',
  },

  // Sesi 00:00 (Besok)
  {
    id: 'fs-00-robux',
    sessionId: '00:00',
    category: 'GAME',
    categoryLabel: 'Top Up Game',
    name: 'Roblox Gift Card 400 Robux',
    originalPrice: 75000,
    promoPrice: 49900,
    discountPercent: 33,
    soldPercent: 0,
    stockLabel: 'Kuota 10 pcs',
  },
  {
    id: 'fs-00-canva-yr',
    sessionId: '00:00',
    category: 'APLIKASI_PREMIUM',
    categoryLabel: 'Aplikasi Premium',
    name: 'Canva Pro 1 Tahun',
    originalPrice: 120000,
    promoPrice: 69000,
    discountPercent: 43,
    soldPercent: 0,
    stockLabel: 'Kuota 8 pcs',
  },
  {
    id: 'fs-00-gopay100',
    sessionId: '00:00',
    category: 'E_WALLET',
    categoryLabel: 'E-Wallet',
    name: 'GoPay Customer Rp 100.000',
    originalPrice: 103000,
    promoPrice: 97000,
    discountPercent: 6,
    soldPercent: 0,
    stockLabel: 'Kuota 15 pcs',
  },
];

function splitSeconds(totalSeconds: number) {
  const safe = Math.max(0, totalSeconds);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return {
    hh: String(hours).padStart(2, '0'),
    mm: String(minutes).padStart(2, '0'),
    ss: String(seconds).padStart(2, '0'),
  };
}

export default function FlashSaleScreen() {
  useSafeBack('/(tabs)');
  const { width: screenWidth } = useWindowDimensions();
  const isCompact = screenWidth < 370;

  const homeQuery = useHome();
  const featuredProducts = homeQuery.data?.featured_products ?? [];

  const [selectedSessionId, setSelectedSessionId] = useState<string>('12:00');
  const [selectedCategory, setSelectedCategory] = useState<FlashCategoryKey>('ALL');
  const [remindedIds, setRemindedIds] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(2 * 3600 + 45 * 60 + 18);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 2 * 3600 + 45 * 60 + 18 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const currentSession =
    FLASH_SESSIONS.find((s) => s.id === selectedSessionId) ?? FLASH_SESSIONS[0];

  const filteredItems = useMemo(() => {
    return FLASH_SALE_ITEMS.filter((item) => {
      if (item.sessionId !== selectedSessionId) return false;
      if (selectedCategory !== 'ALL' && item.category !== selectedCategory) return false;
      return true;
    });
  }, [selectedSessionId, selectedCategory]);

  const { hh, mm, ss } = splitSeconds(secondsLeft);

  const handleToggleReminder = (item: FlashSaleCatalogItem) => {
    const next = !remindedIds[item.id];
    setRemindedIds((prev) => ({ ...prev, [item.id]: next }));
    if (next) {
      Alert.alert(
        'Pengingat Diaktifkan',
        `Kami akan mengingatkanmu saat ${item.name} mulai pada sesi ${currentSession.time} WIB.`,
      );
    }
  };

  const handleBuyPress = (item: FlashSaleCatalogItem) => {
    const keyword = item.name.split(' ')[0].toLowerCase();
    const matched = featuredProducts.find((p) =>
      p.name.toLowerCase().includes(keyword),
    );
    if (matched) {
      router.push({
        pathname: '/produk/[id]',
        params: { id: String(matched.id) },
      });
      return;
    }

    router.push({
      pathname: '/(tabs)/katalog',
      params: { q: item.name.split(' ').slice(0, 2).join(' ') },
    });
  };

  return (
    <ScreenScroll
      padded={false}
      safeStyle={{ backgroundColor: colors.coral }}
      style={styles.screen}
      contentContainerStyle={styles.scrollContent}
    >
      <StatusBar style="light" />

      {/* Hero Header Ungu Noxarianet */}
      <View style={styles.heroBanner}>
        <View style={styles.heroHeader}>
          <Pressable
            onPress={() => {
              if (router.canGoBack()) router.back();
              else router.replace('/(tabs)');
            }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Kembali"
            style={({ pressed }) => [styles.heroBackBtn, pressed && styles.pressed]}
          >
            <MaterialCommunityIcons name="arrow-left" size={22} color="#FFFFFF" />
          </Pressable>
          <View style={styles.heroTitleWrap}>
            <AppText style={styles.heroTitle} numberOfLines={1}>
              Flash Sale
            </AppText>
            <AppText style={styles.heroSubtitle} numberOfLines={1}>
              Promo kilat harian kuota terbatas
            </AppText>
          </View>
        </View>

        {/* Baris Jadwal Jam Flash Sale */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sessionScroll}
        >
          {FLASH_SESSIONS.map((session) => {
            const selected = session.id === selectedSessionId;
            return (
              <Pressable
                key={session.id}
                onPress={() => setSelectedSessionId(session.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                style={({ pressed }) => [
                  styles.sessionTab,
                  selected ? styles.sessionTabActive : styles.sessionTabIdle,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.sessionTimeRow}>
                  {session.isActive ? (
                    <MaterialCommunityIcons
                      name="flash"
                      size={14}
                      color={selected ? colors.coral : '#FFD54F'}
                    />
                  ) : null}
                  <AppText
                    style={[
                      styles.sessionTimeText,
                      selected
                        ? styles.sessionTimeActive
                        : styles.sessionTimeIdle,
                    ]}
                  >
                    {session.time}
                  </AppText>
                </View>
                <AppText
                  style={[
                    styles.sessionStatusText,
                    selected
                      ? styles.sessionStatusActive
                      : styles.sessionStatusIdle,
                  ]}
                  numberOfLines={1}
                >
                  {session.statusLabel}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Body Konten */}
      <View style={styles.body}>
        {/* Status Sesi & Countdown */}
        <View style={styles.sessionBanner}>
          <View style={styles.sessionBannerLeft}>
            <View style={styles.sessionIconCircle}>
              <MaterialCommunityIcons
                name={currentSession.isActive ? 'flash' : 'clock-outline'}
                size={18}
                color={colors.coral}
              />
            </View>
            <View style={styles.sessionBannerCopy}>
              <AppText variant="titleSmall" style={styles.sessionBannerTitle}>
                Sesi {currentSession.time} WIB
              </AppText>
              <AppText variant="bodySmall" color={colors.muted}>
                {currentSession.startInfo}
              </AppText>
            </View>
          </View>

          {currentSession.isActive ? (
            <View style={styles.countdownRow}>
              <View style={styles.timeBox}>
                <AppText style={styles.timeText}>{hh}</AppText>
              </View>
              <AppText style={styles.timeColon}>:</AppText>
              <View style={styles.timeBox}>
                <AppText style={styles.timeText}>{mm}</AppText>
              </View>
              <AppText style={styles.timeColon}>:</AppText>
              <View style={styles.timeBox}>
                <AppText style={styles.timeText}>{ss}</AppText>
              </View>
            </View>
          ) : (
            <View style={styles.upcomingPill}>
              <AppText style={styles.upcomingPillText}>Segera Hadir</AppText>
            </View>
          )}
        </View>

        {/* Filter Kategori: Semua, Aplikasi Premium, E-Wallet, Top Up Game, Pulsa & Data */}
        <View style={styles.filterWrap}>
          <FilterChips
            items={CATEGORY_CHIPS}
            value={selectedCategory}
            onChange={(key) => setSelectedCategory(key as FlashCategoryKey)}
          />
        </View>

        {/* Daftar Produk Flash Sale */}
        {filteredItems.length === 0 ? (
          <EmptyState
            icon="flash-off-outline"
            title="Belum ada produk di kategori ini"
            message="Coba pilih kategori lain atau cek jadwal jam Flash Sale berikutnya."
            actionLabel="Lihat Semua Kategori"
            onAction={() => setSelectedCategory('ALL')}
          />
        ) : (
          <View style={styles.list}>
            {filteredItems.map((item) => {
              const reminded = Boolean(remindedIds[item.id]);

              return (
                <Pressable
                  key={item.id}
                  onPress={() =>
                    currentSession.isActive
                      ? handleBuyPress(item)
                      : handleToggleReminder(item)
                  }
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.itemCard,
                    pressed && styles.pressed,
                  ]}
                >
                  {/* Kiri: Artwork & Badge Diskon */}
                  <View
                    style={[
                      styles.artworkBox,
                      isCompact && styles.artworkBoxCompact,
                    ]}
                  >
                    <View style={styles.discountBadge}>
                      <AppText style={styles.discountText}>
                        -{item.discountPercent}%
                      </AppText>
                    </View>
                    <ProductArtwork
                      product={{ name: item.name, icon: null, image: null }}
                      size={isCompact ? 32 : 36}
                      cornerRadius={8}
                    />
                  </View>

                  {/* Tengah & Kanan: Info Produk */}
                  <View style={styles.itemContent}>
                    <View style={styles.categoryTag}>
                      <AppText style={styles.categoryTagText}>
                        {item.categoryLabel}
                      </AppText>
                    </View>

                    <AppText
                      variant="titleSmall"
                      numberOfLines={2}
                      style={styles.itemName}
                    >
                      {item.name}
                    </AppText>

                    <View style={styles.bottomRow}>
                      <View style={styles.priceCol}>
                        <AppText
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.85}
                          style={styles.promoPrice}
                        >
                          {formatRupiah(item.promoPrice)}
                        </AppText>
                        <AppText numberOfLines={1} style={styles.originalPrice}>
                          {formatRupiah(item.originalPrice)}
                        </AppText>
                      </View>

                      {currentSession.isActive ? (
                        <Pressable
                          onPress={() => handleBuyPress(item)}
                          style={({ pressed }) => [
                            styles.buyButton,
                            pressed && styles.pressed,
                          ]}
                        >
                          <AppText style={styles.buyButtonText}>Beli</AppText>
                        </Pressable>
                      ) : (
                        <Pressable
                          onPress={() => handleToggleReminder(item)}
                          style={({ pressed }) => [
                            styles.remindButton,
                            reminded && styles.remindButtonActive,
                            pressed && styles.pressed,
                          ]}
                        >
                          <MaterialCommunityIcons
                            name={reminded ? 'bell-check' : 'bell-outline'}
                            size={14}
                            color={reminded ? '#FFFFFF' : colors.coralDark}
                          />
                          <AppText
                            style={[
                              styles.remindButtonText,
                              reminded && styles.remindButtonTextActive,
                            ]}
                          >
                            {reminded ? 'Diingatkan' : 'Ingatkan'}
                          </AppText>
                        </Pressable>
                      )}
                    </View>

                    {/* Progress Bar Kuota */}
                    <View style={styles.stockTrack}>
                      {currentSession.isActive ? (
                        <View
                          style={[
                            styles.stockFill,
                            { width: `${item.soldPercent}%` },
                          ]}
                        />
                      ) : null}
                      <View style={styles.stockLabelWrap}>
                        <AppText
                          style={[
                            styles.stockLabel,
                            !currentSession.isActive && styles.stockLabelUpcoming,
                          ]}
                        >
                          {item.stockLabel}
                        </AppText>
                      </View>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    </ScreenScroll>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: colors.paper,
  },
  scrollContent: {
    backgroundColor: colors.paper,
    flexGrow: 1,
    paddingBottom: spacing.xl,
  },
  heroBanner: {
    backgroundColor: colors.coral,
    paddingBottom: spacing.lg + 2,
  },
  heroHeader: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: layout.screenPadding - 4,
    gap: spacing.sm,
  },
  heroBackBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  heroTitleWrap: {
    flex: 1,
    minWidth: 0,
  },
  heroTitle: {
    fontFamily: fonts.extraBold,
    fontSize: 18,
    lineHeight: 22,
    color: '#FFFFFF',
  },
  heroSubtitle: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 16,
    color: 'rgba(255, 255, 255, 0.82)',
  },
  sessionScroll: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xs,
    gap: spacing.sm,
  },
  sessionTab: {
    minWidth: 88,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  sessionTabActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  sessionTabIdle: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  sessionTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  sessionTimeText: {
    fontFamily: fonts.extraBold,
    fontSize: 15,
  },
  sessionTimeActive: {
    color: colors.coralDark,
  },
  sessionTimeIdle: {
    color: '#FFFFFF',
  },
  sessionStatusText: {
    fontFamily: fonts.medium,
    fontSize: 10.5,
  },
  sessionStatusActive: {
    color: colors.coral,
    fontFamily: fonts.bold,
  },
  sessionStatusIdle: {
    color: 'rgba(255, 255, 255, 0.85)',
  },
  body: {
    backgroundColor: colors.paper,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    marginTop: -14,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.base + 2,
    gap: spacing.base,
    flex: 1,
  },
  sessionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.md + 2,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    shadowColor: colors.coralDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 1,
  },
  sessionBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
    minWidth: 0,
  },
  sessionIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.coralSoft,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  sessionBannerCopy: {
    flex: 1,
    minWidth: 0,
  },
  sessionBannerTitle: {
    fontFamily: fonts.bold,
    color: colors.ink,
  },
  countdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flexShrink: 0,
  },
  timeBox: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 5,
    borderRadius: 6,
    backgroundColor: colors.coralDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeText: {
    fontFamily: fonts.monoMedium,
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  timeColon: {
    fontFamily: fonts.bold,
    fontSize: 12,
    color: colors.coralDark,
  },
  upcomingPill: {
    backgroundColor: colors.coralSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(77, 27, 140, 0.14)',
  },
  upcomingPillText: {
    fontFamily: fonts.bold,
    fontSize: 11,
    color: colors.coralDark,
  },
  filterWrap: {
    marginHorizontal: -layout.screenPadding,
    paddingLeft: layout.screenPadding,
  },
  list: {
    gap: spacing.sm + 2,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 3,
    backgroundColor: '#FFFFFF',
    borderRadius: radius.md + 2,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.sm + 3,
    shadowColor: colors.coralDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 1,
  },
  artworkBox: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#F6F2FF',
    borderWidth: 1,
    borderColor: '#E8DEF8',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    flexShrink: 0,
  },
  artworkBoxCompact: {
    width: 50,
    height: 50,
  },
  discountBadge: {
    position: 'absolute',
    top: -1,
    left: -1,
    backgroundColor: colors.coral,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderTopLeftRadius: 11,
    borderBottomRightRadius: 7,
    zIndex: 2,
  },
  discountText: {
    fontFamily: fonts.extraBold,
    fontSize: 9,
    color: '#FFFFFF',
  },
  itemContent: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  categoryTag: {
    alignSelf: 'flex-start',
    backgroundColor: colors.coralSoft,
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: radius.pill,
  },
  categoryTagText: {
    fontFamily: fonts.semiBold,
    fontSize: 9.5,
    color: colors.coralDark,
  },
  itemName: {
    fontFamily: fonts.bold,
    fontSize: 13,
    lineHeight: 17.5,
    color: colors.ink,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: 1,
  },
  priceCol: {
    flex: 1,
    minWidth: 0,
  },
  promoPrice: {
    fontFamily: fonts.extraBold,
    fontSize: 14,
    color: colors.coralDark,
    lineHeight: 18,
  },
  originalPrice: {
    fontFamily: fonts.regular,
    fontSize: 10.5,
    color: colors.muted,
    textDecorationLine: 'line-through',
  },
  buyButton: {
    backgroundColor: colors.coral,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: radius.pill,
    flexShrink: 0,
  },
  buyButtonText: {
    fontFamily: fonts.bold,
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  remindButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.coralSoft,
    borderWidth: 1,
    borderColor: 'rgba(77, 27, 140, 0.16)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    flexShrink: 0,
  },
  remindButtonActive: {
    backgroundColor: colors.coral,
    borderColor: colors.coral,
  },
  remindButtonText: {
    fontFamily: fonts.bold,
    fontSize: 11,
    color: colors.coralDark,
  },
  remindButtonTextActive: {
    color: '#FFFFFF',
  },
  stockTrack: {
    height: 13,
    width: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.coralSoft,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'center',
    marginTop: 2,
  },
  stockFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: colors.coral,
    borderRadius: radius.pill,
  },
  stockLabelWrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  stockLabel: {
    fontFamily: fonts.bold,
    fontSize: 9.5,
    color: '#FFFFFF',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    textShadowColor: 'rgba(28, 25, 46, 0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  stockLabelUpcoming: {
    color: colors.coralDark,
    textShadowColor: 'transparent',
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.98 }],
  },
});
