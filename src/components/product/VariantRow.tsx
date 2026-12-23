import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ProductVariant } from '@/api/types';
import { AppText } from '@/components/ui/AppText';
import { formatNumber, formatRupiah } from '@/lib/format';
import { cleanProductName } from '@/lib/products';
import { colors, fonts, radius, spacing } from '@/theme/tokens';

export function VariantGridCard({
  variant,
  selected,
  onPress,
  hideStock = false,
}: {
  variant: ProductVariant;
  selected: boolean;
  onPress: () => void;
  hideStock?: boolean;
}) {
  const openDenom = !!variant.provider_meta?.open_denom;
  const outOfStock = !openDenom && variant.stock <= 0;
  const isBill = variant.validation?.type === 'bill_inquiry' || variant.price <= 0;
  const fee = Number(variant.admin_fee ?? 0) || 0;

  return (
    <Pressable
      onPress={outOfStock ? undefined : onPress}
      disabled={outOfStock}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: outOfStock }}
      style={({ pressed }) => [
        styles.gridCard,
        selected && styles.gridCardSelected,
        outOfStock && styles.disabled,
        pressed && !outOfStock ? styles.pressed : null,
      ]}
    >
      <View style={styles.gridTop}>
        <AppText
          variant="titleSmall"
          numberOfLines={2}
          ellipsizeMode="tail"
          style={[styles.gridTitle, selected && styles.gridTitleSelected]}
        >
          {cleanProductName(variant.name)}
        </AppText>
        <View style={[styles.gridRadio, selected && styles.radioSelected]}>
          {selected ? (
            <MaterialCommunityIcons name="check" size={11} color="#FFFFFF" />
          ) : null}
        </View>
      </View>

      <View style={styles.gridBottom}>
        <AppText
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.82}
          style={[
            styles.gridPrice,
            outOfStock ? styles.gridPriceDisabled : selected && styles.gridPriceSelected,
          ]}
        >
          {openDenom
            ? 'Nominal Bebas'
            : isBill
              ? fee > 0
                ? formatRupiah(fee)
                : 'Cek Tagihan'
              : formatRupiah(variant.price)}
        </AppText>
        {!hideStock || outOfStock ? (
          <AppText
            variant="bodySmall"
            numberOfLines={1}
            style={[
              styles.gridStock,
              outOfStock && styles.gridStockOut,
            ]}
          >
            {openDenom
              ? 'Isi manual'
              : outOfStock
                ? 'Stok habis'
                : `Stok ${formatNumber(variant.stock)}`}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

export function VariantRow({
  variant,
  selected,
  onPress,
  hideStock = false,
}: {
  variant: ProductVariant;
  selected: boolean;
  onPress: () => void;
  hideStock?: boolean;
}) {
  const openDenom = !!variant.provider_meta?.open_denom;
  const outOfStock = !openDenom && variant.stock <= 0;
  const minQty = Number(variant.provider_meta?.min_qty) || 0;
  const maxQty = Number(variant.provider_meta?.max_qty) || 0;
  // Produk tagihan tidak punya harga tetap: nominal comes dari vendor.
  const isBill = variant.validation?.type === 'bill_inquiry' || variant.price <= 0;
  const fee = Number(variant.admin_fee ?? 0) || 0;

  return (
    <Pressable
      onPress={outOfStock ? undefined : onPress}
      disabled={outOfStock}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled: outOfStock }}
      style={({ pressed }) => [
        styles.row,
        selected && styles.selected,
        outOfStock && styles.disabled,
        pressed && !outOfStock ? styles.pressed : null,
      ]}
    >
      <View style={[styles.radio, selected && styles.radioSelected]}>
        {selected ? (
          <MaterialCommunityIcons
            name="check"
            size={13}
            color={colors.surface}
          />
        ) : null}
      </View>

      <View style={styles.copy}>
        <AppText
          variant="titleSmall"
          numberOfLines={2}
          style={[styles.rowTitle, selected && styles.rowTitleSelected]}
        >
          {cleanProductName(variant.name)}
        </AppText>
        <View style={styles.meta}>
          <AppText
            variant="bodySmall"
            numberOfLines={1}
            style={[
              styles.rowMetaText,
              outOfStock && styles.gridStockOut,
            ]}
          >
            {openDenom
              ? minQty && maxQty
                ? `Nominal bebas · ${formatNumber(minQty)}–${formatNumber(maxQty)}`
                : 'Nominal bebas'
              : isBill
                ? 'Nominal dicek saat tagihan'
                : [
                    !hideStock || outOfStock
                      ? outOfStock
                        ? 'Stok habis'
                        : `Stok ${formatNumber(variant.stock)}`
                      : null,
                    variant.note ? cleanProductName(variant.note) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
          </AppText>
        </View>
      </View>

      <AppText
        style={[
          styles.price,
          outOfStock
            ? styles.gridPriceDisabled
            : selected && styles.priceSelected,
        ]}
        numberOfLines={1}
      >
        {openDenom
          ? 'Bebas'
          : isBill
            ? fee > 0
              ? formatRupiah(fee)
              : 'Cek'
            : formatRupiah(variant.price)}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 4,
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.md + 2,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    shadowColor: colors.coralDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 1,
  },
  selected: {
    borderColor: colors.coral,
    backgroundColor: '#F5EFFD',
    borderWidth: 1.5,
    shadowOpacity: 0.1,
    elevation: 2,
  },
  disabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
  gridCard: {
    flex: 1,
    minHeight: 94,
    justifyContent: 'space-between',
    gap: spacing.xs + 2,
    padding: spacing.sm + 4,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.2,
    borderColor: colors.line,
    borderRadius: 14,
    shadowColor: colors.coralDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 1,
  },
  gridCardSelected: {
    borderColor: colors.coral,
    backgroundColor: '#F5EFFD',
    borderWidth: 1.6,
    shadowOpacity: 0.12,
    elevation: 3,
  },
  gridTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 6,
  },
  gridTitle: {
    flex: 1,
    fontFamily: fonts.semiBold,
    fontSize: 12.5,
    lineHeight: 17,
    color: colors.ink,
  },
  gridTitleSelected: {
    fontFamily: fonts.bold,
    color: colors.coralDark,
  },
  gridRadio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: 'rgba(164, 151, 185, 0.55)',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginTop: 1,
  },
  gridBottom: {
    gap: 1,
  },
  gridPrice: {
    fontFamily: fonts.monoMedium,
    fontSize: 13.5,
    color: colors.ink,
  },
  gridPriceSelected: {
    fontFamily: fonts.bold,
    color: colors.coralDark,
  },
  gridPriceDisabled: {
    color: colors.muted,
  },
  gridStock: {
    fontSize: 10.5,
    color: colors.muted,
  },
  gridStockOut: {
    color: colors.danger,
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: 'rgba(164, 151, 185, 0.55)',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  radioSelected: {
    backgroundColor: colors.coral,
    borderColor: colors.coral,
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  rowTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 13.5,
    lineHeight: 18.5,
    color: colors.ink,
  },
  rowTitleSelected: {
    fontFamily: fonts.bold,
    color: colors.coralDark,
  },
  meta: {
    gap: 1,
  },
  rowMetaText: {
    fontSize: 11,
    lineHeight: 15,
    color: colors.muted,
  },
  price: {
    fontFamily: fonts.monoMedium,
    fontSize: 14,
    color: colors.ink,
    textAlign: 'right',
    flexShrink: 0,
  },
  priceSelected: {
    fontFamily: fonts.bold,
    color: colors.coralDark,
  },
});
