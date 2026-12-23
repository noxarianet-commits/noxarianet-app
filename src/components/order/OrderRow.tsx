import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Clipboard from 'expo-clipboard';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import type { Order } from '@/api/types';
import { AppText } from '@/components/ui/AppText';
import { StatusPill } from '@/components/ui/StatusPill';
import { formatDate, formatRupiah, truncate } from '@/lib/format';
import { cleanProductName } from '@/lib/products';
import { colors, fonts, radius, spacing } from '@/theme/tokens';

export function OrderRow({
  order,
  onPress,
}: {
  order: Order;
  onPress: () => void;
}) {
  const copyOrderId = async () => {
    await Clipboard.setStringAsync(order.id);
    Alert.alert(
      'Berhasil Disalin! 📋',
      `Nomor pesanan "${order.id}" berhasil disalin ke clipboard.`,
      [{ text: 'OK', style: 'default' }],
    );
  };

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Pesanan ${order.product}, ${order.status}`}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
    >
      {/* Baris Atas: Status + Invoice ID & Tanggal */}
      <View style={styles.top}>
        <StatusPill status={order.status} compact />

        <View style={styles.metaRight}>
          <Pressable
            onPress={copyOrderId}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`Salin nomor pesanan ${order.id}`}
            style={({ pressed }) => [styles.orderIdChip, pressed && styles.idPressed]}
          >
            <MaterialCommunityIcons
              name="content-copy"
              size={10}
              color={colors.coralDark}
            />
            <AppText
              variant="labelSmall"
              color={colors.coralDark}
              numberOfLines={1}
              style={styles.orderId}
            >
              {order.id}
            </AppText>
          </Pressable>

          <AppText variant="labelSmall" color={colors.muted} style={styles.dateText}>
            {formatDate(order.timestamp)}
          </AppText>
        </View>
      </View>

      {/* Baris Bawah: Nama Produk + Varian di Kiri, Harga + Panah di Kanan */}
      <View style={styles.bottom}>
        <View style={styles.copy}>
          <AppText
            variant="titleSmall"
            style={styles.productTitle}
            numberOfLines={1}
          >
            {truncate(cleanProductName(order.product), 34)}
          </AppText>
          <AppText
            variant="bodySmall"
            color={colors.muted}
            numberOfLines={1}
            style={styles.variantText}
          >
            {cleanProductName(order.variant)}
          </AppText>
        </View>

        <View style={styles.priceWrap}>
          <AppText style={styles.priceText} numberOfLines={1}>
            {formatRupiah(order.price)}
          </AppText>
          <MaterialCommunityIcons
            name="chevron-right"
            size={18}
            color={colors.muted}
          />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.md + 2,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.sm + 3,
    marginBottom: spacing.sm + 1,
    shadowColor: colors.coralDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    gap: spacing.xs + 3,
  },
  cardPressed: {
    transform: [{ scale: 0.985 }],
    opacity: 0.85,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  metaRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    minWidth: 0,
  },
  orderIdChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.coralSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    flexShrink: 1,
    maxWidth: 118,
  },
  idPressed: {
    opacity: 0.65,
  },
  orderId: {
    fontFamily: fonts.monoMedium,
    fontSize: 10,
    flexShrink: 1,
  },
  dateText: {
    fontFamily: fonts.medium,
    fontSize: 10.5,
    flexShrink: 0,
  },
  bottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  productTitle: {
    fontFamily: fonts.bold,
    fontSize: 14,
    lineHeight: 19,
    color: colors.ink,
  },
  variantText: {
    fontSize: 11.5,
    lineHeight: 15,
  },
  priceWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0,
  },
  priceText: {
    fontFamily: fonts.extraBold,
    fontSize: 13.5,
    color: colors.coralDark,
  },
});
