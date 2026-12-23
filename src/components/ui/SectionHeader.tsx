import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui/AppText';
import { colors, fonts, radius, spacing } from '@/theme/tokens';

type Props = {
  eyebrow?: string;
  title?: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: object;
};

export function SectionHeader({
  eyebrow,
  title,
  actionLabel,
  onAction,
  style,
}: Props) {
  return (
    <View style={[styles.wrap, style]}>
      <View style={styles.copy}>
        {eyebrow ? (
          <AppText variant="labelSmall" color={colors.coralDark}>
            {eyebrow.toUpperCase()}
          </AppText>
        ) : null}
        {title ? (
          <AppText
            variant="titleMedium"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
            style={styles.title}
          >
            {title}
          </AppText>
        ) : null}
      </View>
      {actionLabel ? (
        onAction ? (
          <Pressable
            onPress={onAction}
            hitSlop={6}
            accessibilityRole="button"
            style={({ pressed }) => [styles.actionPill, pressed && styles.pressed]}
          >
            <AppText variant="labelMedium" style={styles.actionPillText} numberOfLines={1}>
              {actionLabel}
            </AppText>
            <MaterialCommunityIcons
              name="chevron-right"
              size={14}
              color={colors.coralDark}
            />
          </Pressable>
        ) : (
          <AppText variant="labelMedium" color={colors.muted} style={styles.action}>
            {actionLabel}
          </AppText>
        )
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 16.5,
    lineHeight: 22,
    color: colors.ink,
  },
  action: {
    flexShrink: 0,
    paddingVertical: 8,
    paddingLeft: 12,
    fontFamily: fonts.semiBold,
  },
  actionPill: {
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
  actionPillText: {
    fontFamily: fonts.semiBold,
    fontSize: 11.5,
    color: colors.coralDark,
  },
  pressed: {
    opacity: 0.78,
    transform: [{ scale: 0.97 }],
  },
});
