import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { colors, fonts, radius, spacing } from '@/theme/tokens';

export const OFFICIAL_CS_NUMBER = '085199605580';

export function CsWarningBanner({
  compact = false,
  style,
}: {
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.wrap, compact && styles.wrapCompact, style]}>
      <View style={styles.iconBadge}>
        <MaterialCommunityIcons
          name="exclamation-thick"
          size={15}
          color="#FFFFFF"
        />
      </View>

      <View style={styles.copy}>
        <AppText variant="labelMedium" style={styles.title}>
          Waspada Penipuan!
        </AppText>
        <AppText variant="bodySmall" style={styles.message}>
          Berhati-hati penipuan yang mengatasnamakan Noxarianet. CS Noxarianet
          tidak pernah meminta PIN atau kode OTP. Nomor CS resmi Noxarianet
          hanya{' '}
          <AppText style={styles.numberText}>{OFFICIAL_CS_NUMBER}</AppText>.
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm + 2,
    backgroundColor: colors.goldSoft,
    borderWidth: 1,
    borderColor: '#E6C88A',
    borderRadius: radius.md,
    padding: spacing.md,
  },
  wrapCompact: {
    padding: spacing.sm + 2,
    borderRadius: radius.sm + 2,
  },
  iconBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
    flexShrink: 0,
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 12.5,
    color: colors.goldInk,
  },
  message: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17.5,
    color: colors.goldInk,
  },
  numberText: {
    fontFamily: fonts.monoMedium,
    fontSize: 12,
    color: colors.goldInk,
  },
});
