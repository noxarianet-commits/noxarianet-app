import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator } from 'react-native-paper';

import { AppText } from '@/components/ui/AppText';
import { PrimaryButton } from '@/components/ui/Buttons';
import { getErrorMessage } from '@/lib/errors';
import { colors, fonts, radius, spacing } from '@/theme/tokens';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

function EmptyIllustration({ icon }: { icon: IconName }) {
  const isSearchMiss =
    icon === 'magnify-close' ||
    icon === 'flash-off-outline' ||
    icon === 'text-box-search-outline';

  return (
    <View style={styles.illustrationWrap}>
      {/* Halo lembut di belakang */}
      <View style={styles.haloOuter}>
        <View style={styles.haloInner}>
          <MaterialCommunityIcons
            name={icon}
            size={32}
            color={colors.coral}
          />
        </View>
      </View>

      {/* Aksen badge mini pojok kanan atas */}
      <View
        style={[
          styles.accentBadge,
          isSearchMiss ? styles.accentBadgeWarn : styles.accentBadgeSparkle,
        ]}
      >
        <MaterialCommunityIcons
          name={isSearchMiss ? 'help' : 'star-four-points'}
          size={12}
          color={isSearchMiss ? colors.goldInk : colors.coral}
        />
      </View>

      {/* Titik dekoratif */}
      <View style={styles.dotTeal} />
      <View style={styles.dotPurple} />
    </View>
  );
}

export function EmptyState({
  icon = 'package-variant-closed',
  title,
  description,
  message,
  actionLabel,
  onAction,
}: {
  icon?: IconName;
  title: string;
  description?: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const bodyCopy = description || message;

  return (
    <View style={styles.state}>
      <EmptyIllustration icon={icon} />
      <AppText variant="titleLarge" align="center" style={styles.title}>
        {title}
      </AppText>
      {bodyCopy ? (
        <AppText
          variant="bodyMedium"
          color={colors.muted}
          align="center"
          style={styles.description}
        >
          {bodyCopy}
        </AppText>
      ) : null}
      {actionLabel && onAction ? (
        <PrimaryButton onPress={onAction} style={styles.action}>
          {actionLabel}
        </PrimaryButton>
      ) : null}
    </View>
  );
}

export function ErrorState({
  error,
  title = 'Gagal memuat data',
  onRetry,
  retryLabel = 'Coba lagi',
}: {
  error: unknown;
  title?: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <View style={styles.state}>
      <View style={[styles.haloOuter, styles.dangerHalo]}>
        <View style={[styles.haloInner, styles.dangerInner]}>
          <MaterialCommunityIcons
            name="cloud-alert-outline"
            size={30}
            color={colors.danger}
          />
        </View>
      </View>
      <AppText variant="titleLarge" align="center" style={styles.title}>
        {title}
      </AppText>
      <AppText
        variant="bodyMedium"
        color={colors.muted}
        align="center"
        style={styles.description}
      >
        {getErrorMessage(error)}
      </AppText>
      {onRetry ? (
        <PrimaryButton onPress={onRetry} style={styles.action}>
          {retryLabel}
        </PrimaryButton>
      ) : null}
    </View>
  );
}

export function LoadingState({
  label = 'Memuat…',
  compact = false,
}: {
  label?: string;
  compact?: boolean;
}) {
  return (
    <View style={[styles.state, compact && styles.compact]}>
      <ActivityIndicator color={colors.coralDark} />
      <AppText variant="bodySmall" color={colors.muted} align="center">
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  state: {
    flex: 1,
    minHeight: 260,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  compact: {
    minHeight: 160,
    flex: 0,
  },
  illustrationWrap: {
    width: 108,
    height: 108,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
    position: 'relative',
  },
  haloOuter: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#F3EEFA',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(77, 27, 140, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  haloInner: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(77, 27, 140, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.coralDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
  },
  accentBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  accentBadgeWarn: {
    backgroundColor: colors.goldSoft,
  },
  accentBadgeSparkle: {
    backgroundColor: colors.coralSoft,
  },
  dotTeal: {
    position: 'absolute',
    bottom: 14,
    left: 8,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(0, 191, 165, 0.35)',
  },
  dotPurple: {
    position: 'absolute',
    top: 16,
    left: 14,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: 'rgba(77, 27, 140, 0.25)',
  },
  dangerHalo: {
    backgroundColor: colors.dangerSoft,
    borderColor: 'rgba(229, 57, 53, 0.2)',
    marginBottom: spacing.xs,
  },
  dangerInner: {
    borderColor: 'rgba(229, 57, 53, 0.14)',
    shadowColor: colors.danger,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 17,
    color: colors.ink,
  },
  description: {
    maxWidth: 300,
    fontFamily: fonts.regular,
    lineHeight: 20,
  },
  action: {
    marginTop: spacing.md,
    minWidth: 180,
    borderRadius: radius.pill,
  },
});
