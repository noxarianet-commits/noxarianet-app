import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { ActivityIndicator } from 'react-native-paper';

import { cancelTopup, getPendingTopup, getTopupStatus } from '@/api/balance';
import type { CachedTopupInfo } from '@/api/types';
import { queryKeys } from '@/api/queryKeys';
import { AppHeader } from '@/components/ui/AppHeader';
import { AppText } from '@/components/ui/AppText';
import { PrimaryButton, SecondaryButton, TextButton } from '@/components/ui/Buttons';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { ReceiptRow } from '@/components/ui/ReceiptRow';
import { ScreenScroll } from '@/components/ui/Screen';
import { StatusPill } from '@/components/ui/StatusPill';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { useCountdown } from '@/hooks/useCountdown';
import { useHardwareBackPress } from '@/hooks/useBackHandler';
import { getErrorMessage, isRateLimited } from '@/lib/errors';
import { formatCountdown, formatRupiah } from '@/lib/format';
import { notifyTopupSuccess } from '@/lib/notifications';
import { pollDelay, RATE_LIMIT_POLL_DELAY } from '@/lib/polling';
import { saveQrisToGallery } from '@/lib/qris';
import { loadTopupInfo } from '@/lib/storage';
import { colors, fonts, radius, spacing } from '@/theme/tokens';

export default function TopupDetailScreen() {
  const params = useLocalSearchParams<{ ref?: string }>();
  const ref = params.ref || '';
  const queryClient = useQueryClient();
  const isFocused = useIsFocused();

  const [cancelVisible, setCancelVisible] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [wasCancelled, setWasCancelled] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloadingQris, setDownloadingQris] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const qrCaptureRef = useRef<any>(null);

  const handleDownloadQris = async () => {
    setDownloadingQris(true);
    try {
      await saveQrisToGallery(qrCaptureRef);
    } finally {
      setDownloadingQris(false);
    }
  };

  const handleBack = () => {
    if (cancelVisible) {
      setCancelVisible(false);
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  useHardwareBackPress(() => {
    handleBack();
    return true;
  });

  const cacheQuery = useQuery({
    queryKey: ['topup-cache', ref],
    queryFn: () => loadTopupInfo(ref),
    staleTime: Infinity,
    enabled: !!ref,
  });
  const cache = cacheQuery.data;

  const statusQuery = useQuery({
    queryKey: queryKeys.topupStatus(ref),
    queryFn: () => getTopupStatus(ref),
    enabled: !!ref && isFocused,
    refetchInterval: (query) => {
      if (!isFocused) return false;
      if (isRateLimited(query.state.error)) return RATE_LIMIT_POLL_DELAY;

      const recordData = query.state.data?.data;
      const status = query.state.data?.status;
      if (status && status !== 'pending') return false;

      const expiresAtValue = recordData?.pg_expired_at || cache?.expiresAt;
      if (expiresAtValue && new Date(expiresAtValue).getTime() <= Date.now()) {
        return false;
      }

      return pollDelay(query.state.dataUpdateCount);
    },
  });

  const pendingQuery = useQuery({
    queryKey: queryKeys.topupPending,
    queryFn: getPendingTopup,
    enabled: cacheQuery.isSuccess && !cache,
    select: (response) => response.data,
    staleTime: 10 * 1000,
  });

  const record = statusQuery.data?.data;
  const pending = pendingQuery.data;
  const pendingMatch = pending?.reference_id === ref ? pending : null;

  const fallback: CachedTopupInfo | null = pendingMatch
    ? {
        ref: pendingMatch.reference_id,
        id: pendingMatch.id,
        qrLink: pendingMatch.pg_qr_link || '',
        total: pendingMatch.pg_total ?? pendingMatch.amount,
        amount: pendingMatch.amount,
        expiresAt: pendingMatch.pg_expired_at || null,
        createdAt: pendingMatch.created_at || new Date().toISOString(),
      }
    : null;

  const info = cache || fallback;
  const status = (
    statusQuery.data?.status ||
    record?.status ||
    (pendingMatch ? 'pending' : 'pending')
  ).toLowerCase();
  const effectiveStatus = wasCancelled ? 'cancelled' : status;

  const qrLink = record?.pg_qr_link || info?.qrLink || null;
  const total = record?.pg_total ?? info?.total ?? record?.amount ?? 0;
  const amount = record?.amount ?? info?.amount ?? 0;
  const createdAt = record?.created_at || info?.createdAt;
  const fallbackExpiresAt = createdAt
    ? new Date(new Date(createdAt).getTime() + 30 * 60 * 1000).toISOString()
    : null;
  const expiresAt = record?.pg_expired_at || info?.expiresAt || fallbackExpiresAt;
  const countdown = useCountdown(expiresAt);
  const expired = countdown.expired && !!expiresAt;
  const balanceAfter = record?.balance_after;
  const previousStatusRef = useRef<string | null>(null);
  const notifiedTopupRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (status === 'completed' && ref) {
      // Jaminan anti-double: Hanya kirim notifikasi 1 kali per referensi topup
      if (
        !notifiedTopupRef.current.has(ref) &&
        previousStatusRef.current === 'pending'
      ) {
        notifiedTopupRef.current.add(ref);
        notifyTopupSuccess(amount || total);
      }
      void queryClient.invalidateQueries({ queryKey: ['balance'] });
      void queryClient.invalidateQueries({ queryKey: ['balance-history'] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.topupPending });
    }
    previousStatusRef.current = status;
  }, [amount, queryClient, ref, status, total]);

  const copyRef = async () => {
    await Clipboard.setStringAsync(ref);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleCancel = async () => {
    setCancelling(true);
    setCancelError(null);
    try {
      await cancelTopup(ref);
      setWasCancelled(true);
      await queryClient.invalidateQueries({ queryKey: queryKeys.topupStatus(ref) });
      await queryClient.invalidateQueries({ queryKey: queryKeys.topupPending });
      await statusQuery.refetch();
      setCancelVisible(false);
    } catch (error) {
      setCancelError(getErrorMessage(error));
    } finally {
      setCancelling(false);
    }
  };

  if (!ref) {
    return (
      <ScreenScroll>
        <AppHeader title="Top up saldo" />
        <ErrorState
          error={new Error('Referensi top up tidak ditemukan.')}
          title="Top up tidak valid"
          onRetry={() => router.replace('/topup')}
          retryLabel="Buat top up baru"
        />
      </ScreenScroll>
    );
  }

  if (cacheQuery.isPending || (!info && statusQuery.isPending)) {
    return (
      <ScreenScroll>
        <AppHeader title="Top up saldo" subtitle={ref} />
        <LoadingState label="Memeriksa top up…" />
      </ScreenScroll>
    );
  }

  if (!info && !record) {
    return (
      <ScreenScroll>
        <AppHeader title="Top up saldo" subtitle={ref} />
        <ErrorState
          error={statusQuery.error}
          title="Top up tidak ditemukan"
          onRetry={() => void statusQuery.refetch()}
        />
      </ScreenScroll>
    );
  }

  if (effectiveStatus === 'completed') {
    return (
      <ScreenScroll>
        <AppHeader title="Top up saldo" subtitle={ref} onBack={handleBack} />
        <TopupSuccessView
          amount={amount}
          balanceAfter={balanceAfter}
          referenceId={ref}
          onTopupAgain={() => router.replace('/topup')}
          onViewHistory={() => router.replace('/saldo/riwayat')}
        />
      </ScreenScroll>
    );
  }

  if (effectiveStatus === 'cancelled' || effectiveStatus === 'failed') {
    return (
      <ScreenScroll>
        <AppHeader title="Top up saldo" subtitle={ref} onBack={handleBack} />
        <View style={styles.result}>
          <View style={[styles.resultIcon, styles.failIcon]}>
            <MaterialCommunityIcons
              name="close-octagon-outline"
              size={40}
              color={colors.danger}
            />
          </View>
          <AppText variant="headlineSmall" align="center">
            {effectiveStatus === 'cancelled' ? 'Top up dibatalkan' : 'Top up gagal'}
          </AppText>
          <AppText variant="bodyMedium" color={colors.muted} align="center">
            {effectiveStatus === 'cancelled'
              ? 'Tagihan ini sudah dibatalkan dan tidak akan menambah saldo.'
              : 'Pembayaran tidak dapat diproses. Silakan buat top up baru atau hubungi CS.'}
          </AppText>
          <View style={styles.resultActions}>
            <PrimaryButton onPress={() => router.replace('/topup')}>
              Buat top up baru
            </PrimaryButton>
            <SecondaryButton onPress={() => router.push('/bantuan')}>
              Hubungi CS
            </SecondaryButton>
          </View>
        </View>
      </ScreenScroll>
    );
  }

  return (
    <>
      <ScreenScroll>
        <AppHeader title="Top up saldo" subtitle={ref} />

        {statusQuery.isError ? (
          <InfoBanner
            tone="warning"
            title="Status belum terbarui"
            message={getErrorMessage(statusQuery.error)}
            style={styles.banner}
          />
        ) : null}

        <View style={styles.headRow}>
          <StatusPill status="PENDING" />
          <AppText variant="labelSmall" color={colors.muted}>
            {expiresAt
              ? expired
                ? 'WAKTU HABIS'
                : `SISA ${formatCountdown(countdown.remainingMs)}`
              : 'MENUNGGU PEMBAYARAN'}
          </AppText>
        </View>

        <SurfaceCard style={styles.qrCard}>
          <AppText variant="labelSmall" color={colors.coralDark}>
            QRIS
          </AppText>
          <AppText variant="titleLarge">Scan untuk top up</AppText>
          <AppText variant="bodySmall" color={colors.muted} align="center">
            Saldo masuk otomatis setelah pembayaran terkonfirmasi.
          </AppText>

          {qrLink ? (
            <View ref={qrCaptureRef as any} collapsable={false} style={styles.qrCaptureWrapper}>
              <View style={[styles.qrBox, expired && styles.qrBoxExpired]}>
                <Image
                  source={{ uri: qrLink }}
                  style={styles.qrImage}
                  contentFit="contain"
                  transition={200}
                />
              </View>
            </View>
          ) : (
            <View style={styles.qrEmpty}>
              <ActivityIndicator color={colors.coralDark} />
              <AppText variant="bodySmall" color={colors.muted}>
                Menyiapkan QR pembayaran…
              </AppText>
            </View>
          )}

          {qrLink && !expired ? (
            <Pressable
              onPress={() => void handleDownloadQris()}
              disabled={downloadingQris}
              accessibilityRole="button"
              accessibilityLabel="Unduh Kode QRIS"
              style={({ pressed }) => [
                styles.downloadBtn,
                pressed && styles.pressed,
                downloadingQris && styles.downloadBtnDisabled,
              ]}
            >
              <MaterialCommunityIcons
                name="download-circle-outline"
                size={18}
                color={colors.coralDark}
              />
              <AppText variant="labelMedium" color={colors.coralDark} style={styles.downloadBtnText}>
                {downloadingQris ? 'Menyimpan QRIS…' : 'Unduh / Simpan Kode QRIS'}
              </AppText>
            </Pressable>
          ) : null}

          <View style={styles.amountBox}>
            <AppText variant="labelSmall" color={colors.muted}>
              TOTAL BAYAR
            </AppText>
            <AppText
              style={styles.amount}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatRupiah(total)}
            </AppText>
          </View>

          {expired ? (
            <InfoBanner
              tone="danger"
              title="Waktu pembayaran habis"
              message="QR ini sudah tidak berlaku. Batalkan top up lalu buat tagihan baru."
            />
          ) : null}
        </SurfaceCard>

        <SurfaceCard style={styles.detailCard}>
          <ReceiptRow label="Referensi" value={ref} mono />
          <ReceiptRow label="Nominal top up" value={formatRupiah(amount)} />
          <ReceiptRow label="Total bayar" value={formatRupiah(total)} />
          <View style={styles.copyRow}>
            <TextButton
              compact
              icon="content-copy"
              onPress={() => void copyRef()}
            >
              {copied ? 'Referensi disalin' : 'Salin referensi'}
            </TextButton>
          </View>
        </SurfaceCard>

        <View style={styles.actions}>
          <SecondaryButton
            onPress={() => void statusQuery.refetch()}
            loading={statusQuery.isRefetching}
          >
            Cek status sekarang
          </SecondaryButton>
          <PrimaryButton
            buttonColor={colors.dangerSoft}
            textColor={colors.danger}
            onPress={() => {
              setCancelError(null);
              setCancelVisible(true);
            }}
          >
            Batalkan top up
          </PrimaryButton>
        </View>

        <View style={styles.autoNote}>
          <MaterialCommunityIcons name="sync" size={14} color={colors.muted} />
          <AppText variant="bodySmall" color={colors.muted}>
            Status dicek otomatis setiap beberapa detik.
          </AppText>
        </View>
      </ScreenScroll>

      <ConfirmDialog
        visible={cancelVisible}
        title="Batalkan top up?"
        message={cancelError || 'Tagihan QRIS ini akan dibatalkan dan tidak bisa dibayar lagi.'}
        confirmLabel="Batalkan"
        destructive
        loading={cancelling}
        onConfirm={() => void handleCancel()}
        onDismiss={() => {
          if (!cancelling) setCancelVisible(false);
        }}
      />
    </>
  );
}

function TopupSuccessView({
  amount,
  balanceAfter,
  referenceId,
  onTopupAgain,
  onViewHistory,
}: {
  amount: number;
  balanceAfter?: number;
  referenceId: string;
  onTopupAgain: () => void;
  onViewHistory: () => void;
}) {
  const badgeScale = useRef(new Animated.Value(0.45)).current;
  const ringScale = useRef(new Animated.Value(0.75)).current;
  const ringOpacity = useRef(new Animated.Value(0)).current;
  const contentTranslateY = useRef(new Animated.Value(18)).current;
  const contentOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(badgeScale, {
        toValue: 1,
        friction: 5,
        tension: 110,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.parallel([
          Animated.timing(ringScale, {
            toValue: 1.15,
            duration: 380,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(ringOpacity, {
            toValue: 0.7,
            duration: 240,
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(ringScale, {
            toValue: 1,
            duration: 280,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(ringOpacity, {
            toValue: 1,
            duration: 240,
            useNativeDriver: true,
          }),
        ]),
      ]),
      Animated.parallel([
        Animated.timing(contentOpacity, {
          toValue: 1,
          duration: 320,
          delay: 120,
          useNativeDriver: true,
        }),
        Animated.timing(contentTranslateY, {
          toValue: 0,
          duration: 340,
          delay: 120,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [badgeScale, contentOpacity, contentTranslateY, ringOpacity, ringScale]);

  return (
    <View style={styles.successContainer}>
      {/* Animated Success Badge + Halo */}
      <View style={styles.successHeroWrap}>
        <Animated.View
          style={[
            styles.successOuterRing,
            { opacity: ringOpacity, transform: [{ scale: ringScale }] },
          ]}
        >
          <Animated.View
            style={[
              styles.successInnerCircle,
              { transform: [{ scale: badgeScale }] },
            ]}
          >
            <MaterialCommunityIcons
              name="check-bold"
              size={34}
              color="#FFFFFF"
            />
          </Animated.View>
        </Animated.View>

        <Animated.View style={[styles.sparkleTopRight, { opacity: contentOpacity }]}>
          <MaterialCommunityIcons name="star-four-points" size={14} color={colors.gold} />
        </Animated.View>
        <Animated.View style={[styles.sparkleBottomLeft, { opacity: contentOpacity }]}>
          <MaterialCommunityIcons name="star-four-points" size={11} color={colors.teal} />
        </Animated.View>
      </View>

      <Animated.View
        style={[
          styles.successContent,
          {
            opacity: contentOpacity,
            transform: [{ translateY: contentTranslateY }],
          },
        ]}
      >
        <AppText variant="headlineSmall" align="center" style={styles.successTitle}>
          Top up berhasil!
        </AppText>
        <AppText style={styles.successAmount}>
          + {formatRupiah(amount)}
        </AppText>
        <AppText variant="bodySmall" color={colors.muted} align="center">
          Saldo sudah otomatis masuk ke akun Noxarianet kamu.
        </AppText>

        <SurfaceCard style={styles.successSummaryCard}>
          {typeof balanceAfter === 'number' ? (
            <ReceiptRow
              label="Saldo Sekarang"
              value={formatRupiah(balanceAfter)}
              strong
              valueColor={colors.coralDark}
            />
          ) : null}
          <ReceiptRow
            label="Nominal Masuk"
            value={formatRupiah(amount)}
          />
          <ReceiptRow
            label="No. Referensi"
            value={referenceId}
            mono
          />
        </SurfaceCard>

        <View style={styles.resultActions}>
          <PrimaryButton onPress={onTopupAgain}>
            Top up lagi
          </PrimaryButton>
          <SecondaryButton onPress={onViewHistory}>
            Riwayat saldo
          </SecondaryButton>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    marginBottom: spacing.md,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  qrCard: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  qrCaptureWrapper: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrBox: {
    width: 248,
    height: 248,
    maxWidth: '100%',
    borderRadius: radius.md,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing.sm,
  },
  downloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.base,
    borderRadius: radius.pill,
    backgroundColor: colors.coralSoft,
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 74, 0.25)',
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  downloadBtnDisabled: {
    opacity: 0.6,
  },
  downloadBtnText: {
    fontFamily: fonts.medium,
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
  qrBoxExpired: {
    opacity: 0.35,
  },
  qrImage: {
    width: 220,
    height: 220,
  },
  qrEmpty: {
    width: 248,
    height: 218,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  amountBox: {
    alignItems: 'center',
    gap: 1,
    marginTop: spacing.xs,
  },
  amount: {
    fontFamily: fonts.monoMedium,
    fontSize: 30,
    lineHeight: 38,
    color: colors.ink,
  },
  detailCard: {
    marginTop: spacing.base,
  },
  copyRow: {
    flexDirection: 'row',
    marginTop: spacing.xs,
  },
  actions: {
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
  autoNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: spacing.base,
  },
  result: {
    flex: 1,
    minHeight: 520,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.base,
  },
  successContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
    gap: spacing.md,
  },
  successHeroWrap: {
    width: 112,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  successOuterRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.tealSoft,
    borderWidth: 1.5,
    borderColor: 'rgba(0, 191, 165, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  successInnerCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#00A88F',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#00897B',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 6,
  },
  sparkleTopRight: {
    position: 'absolute',
    top: 10,
    right: 10,
  },
  sparkleBottomLeft: {
    position: 'absolute',
    bottom: 14,
    left: 12,
  },
  successContent: {
    width: '100%',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  successTitle: {
    fontFamily: fonts.bold,
    fontSize: 20,
    color: colors.ink,
  },
  successAmount: {
    fontFamily: fonts.monoMedium,
    fontSize: 26,
    lineHeight: 32,
    color: '#00897B',
    marginVertical: 2,
  },
  successSummaryCard: {
    width: '100%',
    marginTop: spacing.md,
    borderRadius: radius.md + 2,
    padding: spacing.md + 2,
    gap: spacing.xs,
  },
  resultIcon: {
    width: 84,
    height: 84,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  successIcon: {
    backgroundColor: colors.tealSoft,
  },
  failIcon: {
    backgroundColor: colors.dangerSoft,
  },
  afterBox: {
    alignItems: 'center',
    gap: 1,
    marginTop: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  afterValue: {
    fontFamily: fonts.monoMedium,
    fontSize: 22,
    color: colors.ink,
  },
  resultActions: {
    alignSelf: 'stretch',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
});
