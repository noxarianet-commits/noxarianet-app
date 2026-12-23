import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  StatusBar as RNStatusBar,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { TextInput } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { createOrder, validateProduct } from '@/api/mobile';
import type {
  CreateOrderPayload,
  Product,
  ProductServer,
  ProductVariant,
} from '@/api/types';
import { AppHeader } from '@/components/ui/AppHeader';
import { AppText } from '@/components/ui/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/ui/Buttons';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { ReceiptRow } from '@/components/ui/ReceiptRow';
import { KeyboardScreen, Screen } from '@/components/ui/Screen';
import { showSideAlert } from '@/components/ui/SideAlert';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { TextField } from '@/components/ui/TextField';
import { useAppConfig } from '@/hooks/useAppConfig';
import { useSafeBack } from '@/hooks/useBackHandler';
import { useBalance } from '@/hooks/useBalance';
import { useProduct } from '@/hooks/useProduct';
import { getErrorMessage, getErrorCode } from '@/lib/errors';
import { formatRupiah } from '@/lib/format';
import {
  getOrCreateOrderKey,
  orderFingerprint,
  releaseOrderKey,
} from '@/lib/idempotency';
import {
  cleanProductName,
  cleanServerName,
  findVariant,
  getVariantFields,
  isOpenDenom,
  isPostpaidProduct,
  openDenomMax,
  openDenomMin,
  variantPrice,
} from '@/lib/products';
import { isMandatoryValidationEnabled } from '@/lib/settings';
import { savePaymentInfo } from '@/lib/storage';
import { colors, fonts, layout, radius, spacing } from '@/theme/tokens';

type PaymentType = 'balance' | 'gateway';

const EWALLET_BRANDS: { match: RegExp; name: string }[] = [
  { match: /\bdana\b/i, name: 'DANA' },
  { match: /\bgo[\s-]?pay\b/i, name: 'GoPay' },
  { match: /\bovo\b/i, name: 'OVO' },
  { match: /\bshopee[\s-]?pay\b/i, name: 'ShopeePay' },
  { match: /\blink[\s-]?aja\b/i, name: 'LinkAja' },
  { match: /\bastra[\s-]?pay\b/i, name: 'AstraPay' },
  { match: /\bi\.?saku\b/i, name: 'i.saku' },
  { match: /\bsakuku\b/i, name: 'Sakuku' },
  { match: /\bgrab\b/i, name: 'Grab' },
  { match: /\bmaxim\b/i, name: 'Maxim' },
  { match: /\bkaspro\b/i, name: 'KasPro' },
];

function getSmartFieldCopy(
  product: Product,
  field: { key: string; label: string; placeholder?: string },
  isPrimaryTarget: boolean,
) {
  if (!isPrimaryTarget) {
    return { label: field.label, placeholder: field.placeholder, hint: undefined };
  }

  const productName = cleanProductName(product.name);
  const categoryName = cleanProductName(product.category);
  const isPremiumApp = /aplikasi|premium/i.test(categoryName);
  const isEWalletCategory = /wallet|dompet/i.test(categoryName);

  if (isPremiumApp) {
    return {
      label: 'Catatan kepada Penjual (Opsional)',
      placeholder: field.placeholder || 'Contoh: Email / catatan untuk penjual',
      hint: 'Opsional — isi jika ada email atau catatan khusus untuk penjual.',
    };
  }

  const matched = EWALLET_BRANDS.find((b) => b.match.test(productName));
  if (matched) {
    return {
      label: `Nomor Tujuan ${matched.name}`,
      placeholder: field.placeholder || `Contoh: 081234567890`,
      hint: `Pastikan nomor terdaftar di akun ${matched.name} tujuan.`,
    };
  }

  if (isEWalletCategory) {
    return {
      label: `Nomor Tujuan ${productName}`,
      placeholder: field.placeholder || `Contoh: 081234567890`,
      hint: `Pastikan nomor terdaftar di akun ${productName} tujuan.`,
    };
  }

  return { label: field.label, placeholder: field.placeholder, hint: undefined };
}

type ValidationState = {
  valid: boolean;
  title: string;
  message: string;
  accountName?: string;
  /** true = validasi dilewati server (produk tanpa cek ID / saklar admin off). */
  skipped?: boolean;
};

export default function CheckoutScreen() {
  const params = useLocalSearchParams<{
    productId?: string;
    variantId?: string;
    vendor?: string;
    prefillTarget?: string;
  }>();

  useSafeBack(params.productId ? `/produk/${params.productId}` : '/(tabs)/katalog');
  const productQuery = useProduct(params.productId);
  const balanceQuery = useBalance();

  const product = productQuery.data;
  const match = useMemo(
    () => findVariant(product, params.variantId, params.vendor),
    [product, params.variantId, params.vendor],
  );

  if (productQuery.isPending) {
    return (
      <Screen>
        <AppHeader title="Checkout" />
        <LoadingState label="Menyiapkan checkout…" />
      </Screen>
    );
  }

  if (!product || !match) {
    return (
      <Screen>
        <AppHeader title="Checkout" />
        <ErrorState
          error={productQuery.error}
          title="Produk tidak tersedia"
          onRetry={() => void productQuery.refetch()}
        />
      </Screen>
    );
  }

  // Produk tagihan tidak punya nominal tetap: alurnya cek tagihan dulu.
  if (isPostpaidProduct(product)) {
    return (
      <Screen>
        <AppHeader title="Checkout" />
        <ErrorState
          error={new Error('Produk tagihan harus lewat alur cek tagihan.')}
          title="Gunakan cek tagihan"
          onRetry={() =>
            router.replace({
              pathname: '/tagihan/[productId]',
              params: { productId: String(product.id) },
            })
          }
          retryLabel="Buka cek tagihan"
        />
      </Screen>
    );
  }

  return (
    <CheckoutForm
      key={`${product.id}-${match.variant.id}`}
      product={product}
      server={match.server}
      variant={match.variant}
      balance={balanceQuery.data?.balance ?? 0}
      balanceLoading={balanceQuery.isPending}
      prefillTarget={params.prefillTarget}
    />
  );
}

function CheckoutForm({
  product,
  server,
  variant,
  balance,
  balanceLoading,
  prefillTarget,
}: {
  product: Product;
  server: ProductServer;
  variant: ProductVariant;
  balance: number;
  balanceLoading: boolean;
  prefillTarget?: string;
}) {
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? (RNStatusBar.currentHeight || 24) : 0,
  );
  const configQuery = useAppConfig();

  const fieldDefs = useMemo(() => getVariantFields(variant), [variant]);

  // Saklar "Wajib Validasi Akun" untuk channel app. Nilai hilang / config
  // gagal dimuat dianggap wajib (fail-safe, sama seperti backend).
  const validationMandatory = isMandatoryValidationEnabled(configQuery.data);
  const validationAvailable = Boolean(variant.validation?.available);
  const requiresValidation = validationAvailable && validationMandatory;

  const targetKey =
    fieldDefs.find((field) =>
      ['customer_id', 'user_id', 'target', 'note'].includes(field.key),
    )?.key || fieldDefs[0]?.key;

  const [fields, setFields] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      fieldDefs.map((field) => [
        field.key,
        field.key === targetKey && prefillTarget ? prefillTarget : '',
      ]),
    ),
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [providerQty, setProviderQty] = useState('');
  const [paymentType, setPaymentType] = useState<PaymentType>('balance');
  const [formError, setFormError] = useState<string | null>(null);
  const [formErrorCode, setFormErrorCode] = useState<string | undefined>();
  const [validation, setValidation] = useState<ValidationState | null>(null);
  const [validating, setValidating] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const openDenom = isOpenDenom(variant);
  const isPremiumApp = /aplikasi|premium/i.test(cleanProductName(product.category));
  const hasPrefilledTarget = Boolean(prefillTarget?.trim());
  const qty = Number(providerQty) || 0;
  const basePrice = variantPrice(variant);
  const total = openDenom ? qty + basePrice : basePrice;
  const minQty = openDenomMin(variant);
  const maxQty = openDenomMax(variant);
  const insufficientBalance = total > balance;

  const effectivePaymentType: PaymentType =
    paymentType === 'balance' && !balanceLoading && insufficientBalance
      ? 'gateway'
      : paymentType;

  const updateField = (key: string, value: string) => {
    setFields((current) => ({ ...current, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((current) => ({ ...current, [key]: '' }));
    }
    if (validation) setValidation(null);
  };

  const buildCleanFields = () => {
    const clean: Record<string, string> = {};
    for (const [key, value] of Object.entries(fields)) {
      const trimmed = value.trim();
      if (trimmed) clean[key] = trimmed;
    }
    const targetValue = targetKey ? fields[targetKey]?.trim() : '';
    if (targetValue && !clean.customer_id) {
      clean.customer_id = targetValue;
    }
    if (openDenom) clean.provider_qty = String(qty);
    return clean;
  };

  const runValidation = async (): Promise<boolean> => {
    const errors: Record<string, string> = {};
    if (!isPremiumApp) {
      for (const field of fieldDefs) {
        if (field.required !== false && !fields[field.key]?.trim()) {
          const smartLabel = getSmartFieldCopy(
            product,
            field,
            field.key === targetKey,
          ).label;
          errors[field.key] = `${smartLabel} wajib diisi.`;
        }
      }
    }
    setFieldErrors(errors);
    setFormError(null);
    setFormErrorCode(undefined);
    setValidation(null);

    if (Object.keys(errors).length) {
      const firstError = Object.values(errors)[0];
      showSideAlert({
        tone: 'warning',
        title: 'Data belum lengkap',
        message: firstError || 'Lengkapi data tujuan terlebih dahulu.',
      });
      return false;
    }
    const customerId = targetKey ? fields[targetKey]?.trim() : '';
    if (!customerId) {
      const msg = 'Isi ID akun / nomor tujuan terlebih dahulu.';
      setFormError(msg);
      showSideAlert({
        tone: 'warning',
        title: 'Tujuan belum diisi',
        message: msg,
      });
      return false;
    }

    // Varian tanpa validasi / saklar admin nonaktif: jangan panggil provider.
    if (!requiresValidation) return true;

    setValidating(true);
    try {
      const response = await validateProduct({
        product_id: product.id,
        variant_id: String(variant.id),
        customer_id: customerId,
        zone_id: fields.zone_id?.trim() || undefined,
      });
      if (response.valid) {
        const name = response.display_name || response.account_name;
        const skipped = response.validation_available === false;
        setValidation({
          valid: true,
          skipped,
          accountName: !skipped && name ? String(name) : undefined,
          title: skipped ? 'Tanpa cek ID' : name ? 'ID akun ditemukan' : 'ID valid',
          message: skipped
            ? response.message ||
              'Validasi akun sedang dinonaktifkan. Pastikan ID sudah benar.'
            : name ||
              response.message ||
              'ID akun sesuai. Lanjutkan untuk membuat pesanan.',
        });
        return true;
      }

      const errMsg = response.message || 'Periksa kembali ID akun yang kamu isi.';
      setValidation({
        valid: false,
        title: 'ID tidak valid',
        message: errMsg,
      });
      showSideAlert({
        tone: 'danger',
        title: 'ID tidak valid',
        message: errMsg,
      });
      return false;
    } catch (error) {
      const errMsg = getErrorMessage(error);
      setValidation({
        valid: false,
        title: 'Validasi gagal',
        message: errMsg,
      });
      showSideAlert({
        tone: 'danger',
        title: 'Validasi gagal',
        message: errMsg,
      });
      return false;
    } finally {
      setValidating(false);
    }
  };

  const handleSubmit = async () => {
    if (submitting || validating) return;

    setFormError(null);
    setFormErrorCode(undefined);

    const errors: Record<string, string> = {};
    if (!isPremiumApp) {
      for (const field of fieldDefs) {
        if (field.required !== false && !fields[field.key]?.trim()) {
          const smartLabel = getSmartFieldCopy(
            product,
            field,
            field.key === targetKey,
          ).label;
          errors[field.key] = `${smartLabel} wajib diisi.`;
        }
      }
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      const firstError = Object.values(errors)[0];
      showSideAlert({
        tone: 'warning',
        title: 'Data belum lengkap',
        message: firstError || 'Pastikan nomor tujuan atau catatan sudah diisi.',
      });
      return;
    }

    if (openDenom) {
      if (!qty) {
        const msg = 'Masukkan nominal yang ingin dibeli.';
        setFormError(msg);
        showSideAlert({ tone: 'warning', title: 'Nominal kosong', message: msg });
        return;
      }
      if (minQty && qty < minQty) {
        const msg = `Nominal minimal ${formatRupiah(minQty)}.`;
        setFormError(msg);
        showSideAlert({ tone: 'warning', title: 'Nominal terlalu kecil', message: msg });
        return;
      }
      if (maxQty && qty > maxQty) {
        const msg = `Nominal maksimal ${formatRupiah(maxQty)}.`;
        setFormError(msg);
        showSideAlert({ tone: 'warning', title: 'Nominal melebihi batas', message: msg });
        return;
      }
    }

    if (effectivePaymentType === 'balance' && insufficientBalance) {
      const msg = 'Saldo tidak mencukupi. Pilih QRIS atau top up dulu.';
      setFormError(msg);
      showSideAlert({ tone: 'warning', title: 'Saldo tidak cukup', message: msg });
      return;
    }

    // Wajib cek ID (channel app): validasi otomatis sekali sebelum membuat
    // pesanan. Saat saklar admin nonaktif, langkah ini dilewati total.
    if (
      requiresValidation &&
      !(validation?.valid === true && validation.skipped !== true)
    ) {
      const valid = await runValidation();
      if (!valid) return;
    }

    const payload: CreateOrderPayload = {
      type: 'prepaid',
      product_id: product.id,
      variant_id: String(variant.id),
      fields: buildCleanFields(),
      payment_type: effectivePaymentType,
    };

    setSubmitting(true);
    try {
      const orderKey = await getOrCreateOrderKey(orderFingerprint(payload));
      const response = await createOrder(payload, orderKey.key);
      await releaseOrderKey(orderKey.storageKey);

      const created = response.data;
      await savePaymentInfo({
        orderId: created.order_id,
        qrLink: created.qr_link || created.payment_link || null,
        total: Number(created.total ?? created.amount ?? total) || total,
        uniqueCode: created.unique_code ?? null,
        fee: created.fee ?? null,
        expiresAt: null,
        paymentType: effectivePaymentType,
        createdAt: new Date().toISOString(),
      });

      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({ queryKey: ['balance'] });
      void queryClient.invalidateQueries({ queryKey: ['balance-history'] });
      void queryClient.invalidateQueries({ queryKey: ['me'] });

      router.replace({
        pathname: '/pembayaran/[orderId]',
        params: { orderId: created.order_id },
      });
    } catch (error) {
      const errMsg = getErrorMessage(error);
      setFormError(errMsg);
      setFormErrorCode(getErrorCode(error));
      showSideAlert({
        tone: 'danger',
        title: 'Layanan bermasalah',
        message: errMsg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardScreen>
      <Screen
        edges={['left', 'right']}
        safeStyle={{ backgroundColor: colors.coral }}
        style={styles.screenBody}
      >
        <StatusBar style="light" />
        <View style={[styles.purpleBar, { paddingTop: topInset + 8 }]}>
          <View style={styles.purpleGlow} pointerEvents="none" />
          <View style={styles.purpleHeaderRow}>
            <Pressable
              onPress={() => {
                if (router.canGoBack()) router.back();
                else router.replace('/(tabs)/katalog');
              }}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Kembali"
              style={({ pressed }) => [styles.backBtn, pressed && styles.paymentPressed]}
            >
              <MaterialCommunityIcons name="arrow-left" size={20} color="#FFFFFF" />
            </Pressable>
            <View style={styles.headerTitleWrap}>
              <AppText style={styles.headerTitle} numberOfLines={1}>
                Checkout
              </AppText>
              <AppText style={styles.headerSubtitle} numberOfLines={1}>
                {cleanProductName(product.name)}
              </AppText>
            </View>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[styles.content, styles.paddedContent]}
        >
          <View style={styles.productRow}>
            <View style={styles.productCopy}>
              <AppText variant="labelSmall" color={colors.coralDark}>
                {cleanProductName(product.category).toUpperCase()}
              </AppText>
              <AppText
                variant="titleLarge"
                style={styles.productTitle}
                numberOfLines={2}
                adjustsFontSizeToFit
                minimumFontScale={0.82}
              >
                {cleanProductName(product.name)}
              </AppText>
              <AppText variant="bodySmall" color={colors.muted}>
                {cleanProductName(variant.name)}
                {server.server_name ? ` · ${cleanServerName(server.server_name)}` : ''}
              </AppText>
            </View>
            <View style={styles.priceTag}>
              <AppText variant="labelSmall" color={colors.muted}>
                {openDenom ? 'BIAYA' : 'HARGA'}
              </AppText>
              <AppText style={styles.priceTagValue}>
                {formatRupiah(basePrice)}
              </AppText>
            </View>
          </View>

          {formError ? (
            <InfoBanner
              tone="danger"
              title="Pesanan belum dibuat"
              message={formError}
              action={
                formErrorCode === 'PROFILE_INCOMPLETE' ? (
                  <SecondaryButton
                    fullWidth={false}
                    onPress={() => router.push('/profil/edit')}
                  >
                    Lengkapi profil
                  </SecondaryButton>
                ) : undefined
              }
            />
          ) : null}

          {hasPrefilledTarget ? (
            <SurfaceCard style={styles.sectionCard}>
              <View style={styles.prefillHeader}>
                <AppText variant="titleSmall" style={styles.sectionHeading}>
                  Konfirmasi Nomor Tujuan
                </AppText>
                <Pressable
                  onPress={() => router.back()}
                  hitSlop={8}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.changeLink, pressed && styles.paymentPressed]}
                >
                  <AppText variant="labelMedium" style={styles.changeLinkText}>
                    Ubah
                  </AppText>
                </Pressable>
              </View>
              <View style={styles.prefillNumberBox}>
                <MaterialCommunityIcons
                  name="check-circle-outline"
                  size={18}
                  color={colors.teal}
                />
                <View style={styles.prefillCopy}>
                  <AppText variant="bodySmall" color={colors.muted}>
                    Pastikan nomor tujuan sudah benar:
                  </AppText>
                  <AppText style={styles.prefillNumberText} numberOfLines={1}>
                    {targetKey ? fields[targetKey] : prefillTarget}
                  </AppText>
                </View>
              </View>
              {requiresValidation ? (
                <SecondaryButton
                  onPress={() => void runValidation()}
                  loading={validating}
                  disabled={validating || submitting}
                  icon="account-check-outline"
                >
                  Cek ID akun
                </SecondaryButton>
              ) : null}
              {requiresValidation && validation ? (
                <InfoBanner
                  tone={validation.valid ? 'success' : 'danger'}
                  title={validation.title}
                  message={validation.message}
                />
              ) : null}
            </SurfaceCard>
          ) : (
            <SurfaceCard style={styles.sectionCard}>
              <AppText variant="titleSmall" style={styles.sectionHeading}>
                {isPremiumApp ? 'Catatan kepada Penjual (Opsional)' : 'Data Tujuan'}
              </AppText>

              <View style={styles.fields}>
                {fieldDefs.map((field) => {
                  const smartCopy = getSmartFieldCopy(
                    product,
                    field,
                    field.key === targetKey,
                  );
                  return (
                    <TextField
                      key={field.key}
                      label={smartCopy.label}
                      value={fields[field.key] || ''}
                      onChangeText={(value) => updateField(field.key, value)}
                      keyboardType={
                        field.type === 'number' ? 'number-pad' : 'default'
                      }
                      autoCapitalize="none"
                      autoCorrect={false}
                      errorText={fieldErrors[field.key]}
                      placeholder={smartCopy.placeholder}
                      hint={smartCopy.hint}
                      left={
                        <TextInput.Icon
                          icon={
                            field.key === 'zone_id'
                              ? 'server-network-outline'
                              : 'account-outline'
                          }
                          color={colors.muted}
                        />
                      }
                    />
                  );
                })}
              </View>

              {requiresValidation ? (
                <SecondaryButton
                  onPress={() => void runValidation()}
                  loading={validating}
                  disabled={validating || submitting}
                  icon="account-check-outline"
                >
                  Cek ID akun
                </SecondaryButton>
              ) : validationAvailable ? (
                <InfoBanner
                  tone="warning"
                  title="Cek ID dinonaktifkan sementara"
                  message="Pastikan ID yang kamu masukkan sudah benar sebelum melanjutkan."
                />
              ) : null}

              {requiresValidation && validation ? (
                <InfoBanner
                  tone={validation.valid ? 'success' : 'danger'}
                  title={validation.title}
                  message={validation.message}
                />
              ) : null}
            </SurfaceCard>
          )}

          {openDenom ? (
            <SurfaceCard style={styles.sectionCard}>
              <AppText variant="titleSmall" style={styles.sectionHeading}>
                Nominal Pembelian
              </AppText>
              <TextField
                label="Nominal"
                value={providerQty}
                onChangeText={(value) =>
                  setProviderQty(value.replace(/\D/g, '').slice(0, 9))
                }
                keyboardType="number-pad"
                left={<TextInput.Icon icon="cash" color={colors.muted} />}
                hint={
                  minQty || maxQty
                    ? `Rentang ${formatRupiah(minQty)} – ${formatRupiah(maxQty)} · Biaya layanan ${formatRupiah(basePrice)}`
                    : `Biaya layanan ${formatRupiah(basePrice)}`
                }
              />
            </SurfaceCard>
          ) : null}

          <SurfaceCard style={styles.sectionCard}>
            <AppText variant="titleSmall" style={styles.sectionHeading}>
              Metode Pembayaran
            </AppText>

            <PaymentOption
              title="Saldo Noxarianet"
              description={
                balanceLoading
                  ? 'Memuat saldo…'
                  : `Tersedia ${formatRupiah(balance)}`
              }
              selected={effectivePaymentType === 'balance'}
              disabled={balanceLoading || insufficientBalance}
              warning={
                !balanceLoading && insufficientBalance
                  ? 'Saldo tidak cukup'
                  : undefined
              }
              onPress={() => setPaymentType('balance')}
              icon="wallet-outline"
            />
            <PaymentOption
              title="QRIS"
              description="Scan QR dengan bank atau e-wallet apa pun"
              selected={effectivePaymentType === 'gateway'}
              onPress={() => setPaymentType('gateway')}
              icon="qrcode-scan"
              badge="Instan"
            />

            {effectivePaymentType === 'balance' && insufficientBalance ? (
              <InfoBanner
                tone="warning"
                title="Saldo kurang"
                message="Top up saldo terlebih dahulu atau pilih pembayaran QRIS."
              />
            ) : null}
          </SurfaceCard>

          <SurfaceCard style={styles.sectionCard}>
            <AppText variant="titleSmall" style={styles.sectionHeading}>
              Ringkasan
            </AppText>
            <ReceiptRow label="Produk" value={cleanProductName(product.name)} />
            <ReceiptRow label="Item" value={cleanProductName(variant.name)} />
            {targetKey && fields[targetKey] ? (
              <ReceiptRow
                label={isPremiumApp ? 'Catatan' : 'Tujuan'}
                value={fields[targetKey]}
                mono={!isPremiumApp}
              />
            ) : null}
            {validation?.valid && validation.accountName ? (
              <ReceiptRow
                label="Atas Nama"
                value={validation.accountName}
                strong
              />
            ) : null}
            {openDenom ? (
              <ReceiptRow label="Nominal beli" value={formatRupiah(qty)} />
            ) : null}
            <View style={styles.summaryDivider} />
            <ReceiptRow
              label="Total"
              value={
                openDenom && !qty ? 'Isi nominal' : formatRupiah(total)
              }
              strong
              valueColor={colors.coralDark}
            />
          </SurfaceCard>
        </ScrollView>

        <View
          style={[
            styles.footer,
            { paddingBottom: Math.max(insets.bottom, 12) },
          ]}
        >
          <View style={styles.footerTotal}>
            <AppText variant="labelSmall" color={colors.muted}>
              TOTAL BAYAR
            </AppText>
            <AppText
              style={styles.footerPrice}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {openDenom && !qty ? 'Isi nominal' : formatRupiah(total)}
            </AppText>
          </View>
          <PrimaryButton
            fullWidth={false}
            onPress={() => void handleSubmit()}
            loading={submitting}
            disabled={
              submitting ||
              validating ||
              (effectivePaymentType === 'balance' && balanceLoading) ||
              (!openDenom && !fieldDefs.length)
            }
            style={styles.submit}
          >
            Buat pesanan
          </PrimaryButton>
        </View>
      </Screen>
    </KeyboardScreen>
  );
}

function PaymentOption({
  title,
  description,
  selected,
  onPress,
  icon,
  badge,
  warning,
  disabled,
}: {
  title: string;
  description: string;
  selected: boolean;
  onPress: () => void;
  icon: 'wallet-outline' | 'qrcode-scan';
  badge?: string;
  warning?: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      style={({ pressed }) => [
        styles.payment,
        selected && styles.paymentSelected,
        disabled && styles.paymentDisabled,
        pressed && !disabled ? styles.paymentPressed : null,
      ]}
    >
      <View style={styles.paymentIcon}>
        <MaterialCommunityIcons
          name={icon}
          size={19}
          color={colors.coralDark}
        />
      </View>
      <View style={styles.paymentCopy}>
        <View style={styles.paymentTitleRow}>
          <AppText variant="titleSmall" style={styles.paymentTitle}>
            {title}
          </AppText>
          {badge ? (
            <View style={styles.paymentBadge}>
              <AppText variant="labelSmall" color={colors.tealInk}>
                {badge.toUpperCase()}
              </AppText>
            </View>
          ) : null}
        </View>
        <AppText
          variant="bodySmall"
          color={warning ? colors.danger : colors.muted}
        >
          {warning || description}
        </AppText>
      </View>
      <View style={[styles.radio, selected && styles.radioSelected]}>
        {selected ? <View style={styles.radioDot} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screenBody: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  purpleBar: {
    backgroundColor: colors.coral,
    paddingHorizontal: layout.screenPadding - 4,
    paddingBottom: spacing.md,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: colors.coralDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 5,
    elevation: 4,
    zIndex: 10,
  },
  purpleGlow: {
    position: 'absolute',
    top: -35,
    right: -25,
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: 'rgba(139, 92, 246, 0.25)',
  },
  purpleHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    minHeight: 40,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerTitleWrap: {
    flex: 1,
    minWidth: 0,
  },
  headerTitle: {
    fontFamily: fonts.bold,
    fontSize: 17,
    lineHeight: 22,
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 16,
    color: 'rgba(255, 255, 255, 0.84)',
  },
  paddedContent: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.xs,
  },
  content: {
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.md,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md + 2,
    shadowColor: colors.coralDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  productCopy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  productTitle: {
    fontFamily: fonts.bold,
    fontSize: 15.5,
    lineHeight: 21,
    color: colors.ink,
  },
  priceTag: {
    alignItems: 'flex-end',
    gap: 1,
    backgroundColor: colors.coralSoft,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs + 2,
    flexShrink: 0,
  },
  priceTagValue: {
    fontFamily: fonts.monoMedium,
    fontSize: 13,
    color: colors.coralDark,
  },
  sectionCard: {
    gap: spacing.sm + 2,
    padding: spacing.md + 2,
    borderRadius: radius.md + 2,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.line,
    shadowColor: colors.coralDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 5,
    elevation: 1,
  },
  sectionHeading: {
    fontFamily: fonts.bold,
    fontSize: 14.5,
    color: colors.ink,
  },
  prefillHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  changeLink: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.coralSoft,
  },
  changeLinkText: {
    fontFamily: fonts.bold,
    fontSize: 11.5,
    color: colors.coralDark,
  },
  prefillNumberBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    backgroundColor: '#F4FBF9',
    borderWidth: 1,
    borderColor: '#C5EFE8',
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  prefillCopy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  prefillNumberText: {
    fontFamily: fonts.monoMedium,
    fontSize: 15,
    color: colors.ink,
  },
  fields: {
    gap: spacing.sm + 2,
  },
  summaryDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.line,
    marginVertical: 2,
  },
  payment: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#FAF9FD',
  },
  paymentSelected: {
    borderColor: colors.coral,
    backgroundColor: '#F5EFFD',
    borderWidth: 1.5,
  },
  paymentDisabled: {
    opacity: 0.55,
  },
  paymentPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
  paymentIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.coralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentCopy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  paymentTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
  },
  paymentTitle: {
    fontFamily: fonts.bold,
    fontSize: 13.5,
    color: colors.ink,
  },
  paymentBadge: {
    backgroundColor: colors.tealSoft,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.lineStrong,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  radioSelected: {
    borderColor: colors.coralDark,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.coralDark,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.md,
    marginTop: spacing.sm,
    backgroundColor: colors.paper,
  },
  footerTotal: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  footerPrice: {
    fontFamily: fonts.monoMedium,
    fontSize: 18,
  },
  submit: {
    minWidth: 150,
    flexShrink: 0,
  },
});
