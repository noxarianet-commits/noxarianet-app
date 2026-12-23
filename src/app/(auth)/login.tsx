import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { TextInput } from 'react-native-paper';

import { useAuth } from '@/auth/AuthProvider';
import { AuthShell } from '@/components/auth/AuthShell';
import { AppText } from '@/components/ui/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/ui/Buttons';
import { InfoBanner } from '@/components/ui/InfoBanner';
import { TextField } from '@/components/ui/TextField';
import { getErrorMessage } from '@/lib/errors';
import {
  clearPendingRegistration,
  loadPendingRegistration,
  type PendingRegistration,
} from '@/lib/storage';
import { hasErrors, validateLogin, type FieldErrors } from '@/lib/validation';
import { colors, fonts, spacing } from '@/theme/tokens';

export default function LoginScreen() {
  const { signIn, notice, clearNotice } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState<PendingRegistration | null>(null);

  useEffect(() => {
    let active = true;

    void loadPendingRegistration().then((stored) => {
      if (!active || !stored) return;
      if (stored.expiresAt > Date.now()) setPending(stored);
      else void clearPendingRegistration();
    });

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async () => {
    const nextErrors = validateLogin({ email, password });
    setErrors(nextErrors);
    setFormError(null);
    if (hasErrors(nextErrors)) return;

    setLoading(true);
    try {
      await signIn(email, password);
      router.replace('/');
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Masuk"
      description="Masuk menggunakan email dan kata sandi akun Noxarianet kamu."
      footer={
        <View style={styles.footerRow}>
          <AppText variant="bodyMedium" color={colors.muted}>
            Belum memiliki akun?
          </AppText>
          <Pressable
            onPress={() => {
              clearNotice();
              router.push('/register');
            }}
            hitSlop={8}
            style={({ pressed }) => [pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Daftar akun baru"
          >
            <AppText variant="labelLarge" style={styles.linkText}>
              Daftar
            </AppText>
          </Pressable>
        </View>
      }
    >
      {pending ? (
        <InfoBanner
          tone="info"
          title="Verifikasi email belum selesai"
          message={`Kode verifikasi telah dikirim ke ${pending.maskedEmail}.`}
          action={
            <SecondaryButton
              fullWidth={false}
              onPress={() =>
                router.push({
                  pathname: '/verify',
                  params: {
                    email: pending.email,
                    masked: pending.maskedEmail,
                  },
                })
              }
            >
              Lanjutkan verifikasi
            </SecondaryButton>
          }
        />
      ) : null}

      {notice && !formError ? (
        <InfoBanner
          tone="warning"
          title="Sesi berakhir"
          message={notice}
        />
      ) : null}

      {formError ? (
        <InfoBanner
          tone="danger"
          title="Gagal masuk"
          message={formError}
        />
      ) : null}

      <View style={styles.fields}>
        <TextField
          label="Email"
          value={email}
          onChangeText={(value) => {
            setEmail(value);
            if (errors.email) setErrors((current) => ({ ...current, email: '' }));
            if (notice) clearNotice();
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          autoCorrect={false}
          errorText={errors.email}
          left={<TextInput.Icon icon="email-outline" color={colors.muted} />}
        />

        <TextField
          label="Kata sandi"
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            if (errors.password) setErrors((current) => ({ ...current, password: '' }));
          }}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoComplete="password"
          textContentType="password"
          errorText={errors.password}
          left={<TextInput.Icon icon="lock-outline" color={colors.muted} />}
          right={
            <TextInput.Icon
              icon={showPassword ? 'eye-off-outline' : 'eye-outline'}
              color={colors.muted}
              forceTextInputFocus={false}
              onPress={() => setShowPassword((current) => !current)}
              accessibilityLabel={
                showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'
              }
            />
          }
          onSubmitEditing={() => void handleSubmit()}
          returnKeyType="go"
        />
      </View>

      <View style={styles.forgotRow}>
        <Pressable
          onPress={() => router.push('/forgot-password')}
          hitSlop={8}
          style={({ pressed }) => [pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <AppText variant="labelMedium" style={styles.linkText}>
            Lupa kata sandi?
          </AppText>
        </Pressable>
      </View>

      <PrimaryButton
        onPress={() => void handleSubmit()}
        loading={loading}
        disabled={loading}
        style={styles.submitButton}
      >
        Masuk
      </PrimaryButton>
    </AuthShell>
  );
}

const styles = StyleSheet.create({
  fields: {
    gap: spacing.md,
  },
  forgotRow: {
    alignItems: 'flex-end',
  },
  submitButton: {
    marginTop: spacing.xs,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  linkText: {
    fontFamily: fonts.bold,
    color: colors.coralDark,
  },
  pressed: {
    opacity: 0.7,
  },
});
