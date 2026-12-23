import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import type { Product } from '@/api/types';
import { ProductArtwork } from '@/components/product/ProductArtwork';
import { AppText } from '@/components/ui/AppText';
import { formatRupiah } from '@/lib/format';
import { cleanProductName } from '@/lib/products';
import { colors, fonts, layout, radius, spacing } from '@/theme/tokens';

export type FlashSaleItem = {
  id: string;
  productId?: number;
  name: string;
  icon?: string | null;
  image?: string | null;
  originalPrice: number;
  promoPrice: number;
  discountPercent: number;
  soldPercent: number;
  stockLabel: string;
};

const PREVIEW_DISCOUNTS = [35, 28, 40, 22, 30, 45, 25, 33];
const PREVIEW_SOLD = [84, 72, 91, 65, 78, 88, 60, 95];
const PREVIEW_STOCK_LABELS = [
  'Tersisa 4',
  'Stok Terbatas',
  'Tersisa 2',
  'Segera Habis',
  'Tersisa 5',
  'Hampir Habis',
  'Tersisa 7',
  'Tersisa 1',
];

const FALLBACK_FLASH_ITEMS: FlashSaleItem[] = [
  {
    id: 'preview-ml',
    name: 'Mobile Legends 86 Diamonds',
    originalPrice: 28000,
    promoPrice: 18200,
    discountPercent: 35,
    soldPercent: 86,
    stockLabel: 'Tersisa 4',
  },
  {
    id: 'preview-canva',
    name: 'Canva Pro 1 Bulan',
    originalPrice: 25000,
    promoPrice: 15000,
    discountPercent: 40,
    soldPercent: 92,
    stockLabel: 'Segera Habis',
  },
  {
    id: 'preview-ff',
    name: 'Free Fire 140 Diamonds',
    originalPrice: 22000,
    promoPrice: 15800,
    discountPercent: 28,
    soldPercent: 74,
    stockLabel: 'Stok Terbatas',
  },
  {
    id: 'preview-capcut',
    name: 'CapCut Pro 30 Hari',
    originalPrice: 35000,
    promoPrice: 24500,
    discountPercent: 30,
    soldPercent: 68,
    stockLabel: 'Tersisa 6',
  },
  {
    id: 'preview-valorant',
    name: 'Valorant 475 Points',
    originalPrice: 56000,
    promoPrice: 43600,
    discountPercent: 22,
    soldPercent: 79,
    stockLabel: 'Tersisa 5',
  },
  {
    id: 'preview-spotify',
    name: 'Spotify Premium 1 Bulan',
    originalPrice: 30000,
    promoPrice: 16500,
    discountPercent: 45,
    soldPercent: 90,
    stockLabel: 'Hampir Habis',
  },
  {
    id: 'preview-pubg',
    name: 'PUBG Mobile 60 UC',
    originalPrice: 16000,
    promoPrice: 12000,
    discountPercent: 25,
    soldPercent: 62,
    stockLabel: 'Tersisa 7',
  },
  {
    id: 'preview-robux',
    name: 'Roblox Gift Card 400 Robux',
    originalPrice: 75000,
    promoPrice: 50250,
    discountPercent: 33,
    soldPercent: 95,
    stockLabel: 'Tersisa 1',
  },
];

function getLowestVariantPrice(product: Product): number | null {
  const direct = product.variants
    ?.map((v) => v.sell_price ?? v.price)
    .filter((p) => Number.isFinite(p) && p > 0);
  if (direct && direct.length > 0) return Math.min(...direct);

  const fromServers = product.servers
    ?.flatMap((s) => s.variants ?? [])
    .map((v) => v.sell_price ?? v.price)
    .filter((p) => Number.isFinite(p) && p > 0);
  if (fromServers && fromServers.length > 0) return Math.min(...fromServers);

  return null;
}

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

export function FlashSaleSection({
  products,
  onSelectProduct,
  onSeeAll,
}: {
  products?: Product[];
  onSelectProduct?: (productId: number) => void;
  onSeeAll?: () => void;
}) {
  const { width: screenWidth } = useWindowDimensions();
  const isCompactScreen = screenWidth < 370;

  // Hitung lebar kartu secara responsif agar ~2.3 kartu tampil rapi di berbagai ukuran layar
  const effectiveWidth = Math.min(screenWidth, layout.maxContentWidth);
  const cardWidth = Math.max(
    130,
    Math.min(168, Math.round((effectiveWidth - layout.screenPadding * 2) * 0.41)),
  );
  const artworkBoxSize = isCompactScreen ? 46 : 52;
  const artworkImageSize = isCompactScreen ? 32 : 36;

  // Hitung mundur preview 2 jam 45 menit 18 detik
  const [secondsLeft, setSecondsLeft] = useState(2 * 3600 + 45 * 60 + 18);

  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 2 * 3600 + 45 * 60 + 18 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const items = useMemo<FlashSaleItem[]>(() => {
    if (!products || products.length === 0) {
      return FALLBACK_FLASH_ITEMS;
    }

    const mapped = products.slice(0, 8).map((product, index) => {
      const basePrice = getLowestVariantPrice(product) ?? 25000;
      const discountPercent = PREVIEW_DISCOUNTS[index % PREVIEW_DISCOUNTS.length];
      const promoPrice = Math.max(
        1000,
        Math.round((basePrice * (100 - discountPercent)) / 100),
      );

      return {
        id: `${product.vendor ?? 'p'}-${product.id}`,
        productId: product.id,
        name: cleanProductName(product.name),
        icon: product.icon,
        image: product.image,
        originalPrice: basePrice,
        promoPrice,
        discountPercent,
        soldPercent: PREVIEW_SOLD[index % PREVIEW_SOLD.length],
        stockLabel: PREVIEW_STOCK_LABELS[index % PREVIEW_STOCK_LABELS.length],
      };
    });

    if (mapped.length < 6) {
      const extraNeeded = 6 - mapped.length;
      return [...mapped, ...FALLBACK_FLASH_ITEMS.slice(0, extraNeeded)];
    }

    return mapped;
  }, [products]);

  const { hh, mm, ss } = splitSeconds(secondsLeft);

  return (
    <View style={styles.wrapper}>
      {/* Header Flash Sale + Countdown (sejajar penuh dengan padding bodyContent) */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <View style={[styles.titleBadge, isCompactScreen && styles.titleBadgeCompact]}>
            <MaterialCommunityIcons
              name="flash"
              size={isCompactScreen ? 13 : 15}
              color="#FFD54F"
            />
            <AppText
              style={[styles.flashTitle, isCompactScreen && styles.flashTitleCompact]}
              numberOfLines={1}
            >
              FLASH SALE
            </AppText>
          </View>

          <View style={styles.countdownRow}>
            <View style={[styles.timeBox, isCompactScreen && styles.timeBoxCompact]}>
              <AppText style={styles.timeText}>{hh}</AppText>
            </View>
            <AppText style={styles.timeColon}>:</AppText>
            <View style={[styles.timeBox, isCompactScreen && styles.timeBoxCompact]}>
              <AppText style={styles.timeText}>{mm}</AppText>
            </View>
            <AppText style={styles.timeColon}>:</AppText>
            <View style={[styles.timeBox, isCompactScreen && styles.timeBoxCompact]}>
              <AppText style={styles.timeText}>{ss}</AppText>
            </View>
          </View>
        </View>

        {onSeeAll ? (
          <Pressable
            onPress={onSeeAll}
            hitSlop={8}
            accessibilityRole="button"
            style={({ pressed }) => [styles.seeAllPill, pressed && styles.pressed]}
          >
            <AppText style={styles.seeAllText} numberOfLines={1}>
              Lihat semua
            </AppText>
            <MaterialCommunityIcons
              name="chevron-right"
              size={15}
              color={colors.coralDark}
            />
          </Pressable>
        ) : null}
      </View>

      {/* Carousel Produk Flash Sale */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollRow}
      >
        {items.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => {
              if (item.productId && onSelectProduct) {
                onSelectProduct(item.productId);
              } else if (onSeeAll) {
                onSeeAll();
              }
            }}
            accessibilityRole="button"
            accessibilityLabel={`Flash sale ${item.name}, diskon ${item.discountPercent}%`}
            style={({ pressed }) => [
              styles.card,
              { width: cardWidth },
              pressed && styles.pressed,
            ]}
          >
            {/* Badge Diskon Identitas Noxarianet */}
            <View style={styles.discountRibbon}>
              <MaterialCommunityIcons name="flash" size={10} color="#FFD54F" />
              <AppText style={styles.discountText}>-{item.discountPercent}%</AppText>
            </View>

            {/* Gambar Produk */}
            <View
              style={[
                styles.artworkWrap,
                { width: artworkBoxSize, height: artworkBoxSize },
              ]}
            >
              <ProductArtwork
                product={{
                  name: item.name,
                  icon: item.icon ?? null,
                  image: item.image ?? null,
                }}
                size={artworkImageSize}
                cornerRadius={10}
              />
            </View>

            {/* Nama Produk */}
            <AppText
              numberOfLines={2}
              ellipsizeMode="tail"
              style={styles.productName}
            >
              {item.name}
            </AppText>

            {/* Harga Promo & Harga Coret */}
            <View style={styles.priceBlock}>
              <AppText
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={styles.promoPrice}
              >
                {formatRupiah(item.promoPrice)}
              </AppText>
              <AppText
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
                style={styles.originalPrice}
              >
                {formatRupiah(item.originalPrice)}
              </AppText>
            </View>

            {/* Progress Bar Kuota Terjual */}
            <View style={styles.stockTrack}>
              <View style={[styles.stockFill, { width: `${item.soldPercent}%` }]} />
              <View style={styles.stockLabelWrap}>
                <AppText style={styles.stockLabel} numberOfLines={1}>
                  {item.stockLabel}
                </AppText>
              </View>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    flex: 1,
    minWidth: 0,
  },
  titleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.coral,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: radius.sm,
    flexShrink: 0,
    shadowColor: colors.coralDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
    elevation: 2,
  },
  titleBadgeCompact: {
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  flashTitle: {
    fontFamily: fonts.extraBold,
    fontSize: 11.5,
    letterSpacing: 0.6,
    color: '#FFFFFF',
  },
  flashTitleCompact: {
    fontSize: 10.5,
  },
  countdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0,
  },
  timeBox: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 4,
    borderRadius: 6,
    backgroundColor: colors.coralDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeBoxCompact: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 3,
  },
  timeText: {
    fontFamily: fonts.monoMedium,
    fontSize: 10.5,
    color: '#FFFFFF',
    lineHeight: 13,
  },
  timeColon: {
    fontFamily: fonts.bold,
    fontSize: 11.5,
    color: colors.coralDark,
    lineHeight: 13,
  },
  seeAllPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 5,
    paddingLeft: 10,
    paddingRight: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.coralSoft,
    borderWidth: 1,
    borderColor: 'rgba(77, 27, 140, 0.14)',
    flexShrink: 0,
  },
  seeAllText: {
    fontFamily: fonts.semiBold,
    fontSize: 11.5,
    color: colors.coralDark,
  },
  scrollRow: {
    gap: spacing.sm + 2,
    paddingRight: spacing.base,
    paddingVertical: 2,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    padding: spacing.sm + 2,
    paddingTop: spacing.md,
    gap: 6,
    position: 'relative',
    shadowColor: colors.coralDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.98 }],
  },
  discountRibbon: {
    position: 'absolute',
    top: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: colors.coral,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderTopRightRadius: radius.md - 1,
    borderBottomLeftRadius: radius.sm,
    zIndex: 2,
  },
  discountText: {
    fontFamily: fonts.extraBold,
    fontSize: 10,
    color: '#FFFFFF',
    lineHeight: 13,
  },
  artworkWrap: {
    borderRadius: radius.md,
    backgroundColor: '#F3EEFA',
    borderWidth: 1,
    borderColor: '#E8DEF8',
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  productName: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    lineHeight: 16,
    color: colors.ink,
    minHeight: 32,
  },
  priceBlock: {
    gap: 1,
    width: '100%',
  },
  promoPrice: {
    fontFamily: fonts.extraBold,
    fontSize: 13.5,
    color: colors.coralDark,
    lineHeight: 18,
  },
  originalPrice: {
    fontFamily: fonts.regular,
    fontSize: 10.5,
    color: colors.muted,
    textDecorationLine: 'line-through',
    lineHeight: 14,
  },
  stockTrack: {
    height: 15,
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
    paddingHorizontal: 4,
    zIndex: 1,
  },
  stockLabel: {
    fontFamily: fonts.bold,
    fontSize: 9.5,
    color: '#FFFFFF',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    textShadowColor: 'rgba(28, 25, 46, 0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
});
