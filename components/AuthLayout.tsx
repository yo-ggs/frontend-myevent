import type { PropsWithChildren } from 'react';
import { ImageBackground, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { AppText, LogoMark } from './ui';
import { colors, space } from '../styles/theme';

export default function AuthLayout({ children, showTagline = true }: PropsWithChildren<{ showTagline?: boolean }>) {
  return (
    <ImageBackground source={require('../assets/background.png')} style={styles.fullScreen} resizeMode="cover">
      <LinearGradient
        colors={['#27173588', '#361C408F', '#1C1022F5']}
        locations={[0, 0.4, 1]}
        style={styles.fullScreen}
      >
        <SafeAreaView style={styles.fullScreen}>
          <KeyboardAvoidingView
            style={styles.fullScreen}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <ScrollView
              style={styles.fullScreen}
              contentContainerStyle={styles.content}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.brand}>
                <LogoMark size={88} />
                <AppText variant="titleXL" style={styles.white}>myEvent</AppText>
                {showTagline && (
                  <AppText variant="small" style={styles.tagline}>
                    Toutes tes soirées, au même endroit.
                  </AppText>
                )}
              </View>
              {children}
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </LinearGradient>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  fullScreen: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'space-between',
    gap: 48,
    paddingHorizontal: space.xl,
    paddingTop: 32,
    paddingBottom: space.xxl,
  },
  brand: { alignItems: 'center', gap: space.s },
  white: { color: colors.white },
  tagline: { color: colors.onPruneSecondary, textAlign: 'center' },
});
