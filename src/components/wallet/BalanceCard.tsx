import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { formatRupiah } from '@/lib/format';
import { colors, fonts, radius, spacing } from '@/theme/tokens';

const BALANCE_VISIBILITY_KEY = 'noxarianet.balance.visible';

export function BalanceCard({
  balance,
  onTopup,
  onHistory,
  style,
}: {
  balance: number;
  limit?: number;
  onTopup: () => void;
  onHistory: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { width: screenWidth } = useWindowDimensions();
  const isCompact = screenWidth < 370;
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(BALANCE_VISIBILITY_KEY)
      .then((val) => {
        if (mounted && val !== null) {
          setVisible(val === 'true');
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const toggleVisibility = () => {
    setVisible((prev) => {
      const next = !prev;
      AsyncStorage.setItem(BALANCE_VISIBILITY_KEY, String(next)).catch(() => {});
      return next;
    });
  };

  return (
    <View style={[styles.container, style]}>
      {/* Logo Dompet Samaran Besar (Separuh dari Samping Kanan) */}
      <View
        style={[
          styles.watermarkWallet,
          isCompact && styles.watermarkWalletCompact,
        ]}
        pointerEvents="none"
      >
        <MaterialCommunityIcons
          name="wallet-outline"
          size={isCompact ? 172 : 196}
          color="rgba(255, 255, 255, 0.09)"
        />
      </View>

      {/* Label Saldo */}
      <AppText style={styles.brandTitle} numberOfLines={1}>
        Saldo Kamu
      </AppText>

      {/* Nominal Saldo & Tombol Mata */}
      <View style={styles.balanceSection}>
        <View style={styles.amountRow}>
          <AppText
            style={[styles.amountText, isCompact && styles.amountTextCompact]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.78}
          >
            {visible ? formatRupiah(balance) : 'Rp ••••••'}
          </AppText>

          <Pressable
            onPress={toggleVisibility}
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Sembunyikan saldo' : 'Tampilkan saldo'}
            hitSlop={10}
            style={({ pressed }) => [
              styles.eyeButton,
              pressed && styles.eyePressed,
            ]}
          >
            <MaterialCommunityIcons
              name={visible ? 'eye-outline' : 'eye-off-outline'}
              size={15}
              color="rgba(255, 255, 255, 0.9)"
            />
          </Pressable>
        </View>
      </View>

      {/* Aksi Cepat: Top up & Riwayat */}
      <View style={styles.actionsRow}>
        <Pressable
          onPress={onTopup}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.primaryButton,
            pressed && styles.pressed,
          ]}
        >
          <MaterialCommunityIcons name="plus" size={18} color={colors.coral} />
          <AppText style={styles.primaryButtonText} numberOfLines={1}>
            Isi Saldo
          </AppText>
        </Pressable>

        <Pressable
          onPress={onHistory}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.secondaryButton,
            pressed && styles.pressed,
          ]}
        >
          <MaterialCommunityIcons name="history" size={17} color="#FFFFFF" />
          <AppText style={styles.secondaryButtonText} numberOfLines={1}>
            Riwayat
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    position: 'relative',
    paddingVertical: spacing.xs,
    overflow: 'hidden',
  },
  watermarkWallet: {
    position: 'absolute',
    right: -86,
    top: -24,
    transform: [{ rotate: '-12deg' }],
  },
  watermarkWalletCompact: {
    right: -76,
    top: -20,
  },
  brandTitle: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.85)',
  },
  balanceSection: {
    marginTop: 4,
    marginBottom: spacing.md,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  amountText: {
    flexShrink: 1,
    minWidth: 0,
    color: '#FFFFFF',
    fontFamily: fonts.monoMedium,
    fontSize: 27,
    lineHeight: 33,
    letterSpacing: -0.4,
  },
  amountTextCompact: {
    fontSize: 23,
    lineHeight: 29,
  },
  eyeButton: {
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  eyePressed: {
    opacity: 0.7,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  primaryButton: {
    flex: 1,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: radius.md,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 2,
  },
  secondaryButton: {
    flex: 1,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.97 }],
  },
  primaryButtonText: {
    color: colors.coral,
    fontFamily: fonts.bold,
    fontSize: 13.5,
  },
  secondaryButtonText: {
    color: '#FFFFFF',
    fontFamily: fonts.semiBold,
    fontSize: 13.5,
  },
});
