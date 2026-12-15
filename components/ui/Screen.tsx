import { ComponentRef, ReactNode, Ref } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleProp,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, TAB_BAR_SPACE } from '../../styles/theme';

// Conteneur commun à tous les écrans : fond, marges, défilement, espace pour la barre du bas.
export default function Screen({
  children,
  scroll = true,
  withTabBar,
  avoidAndroidKeyboard = false,
  gap = 14,
  style,
  footer,
  scrollRef,
}: {
  children: ReactNode;
  scroll?: boolean;
  withTabBar?: boolean;
  avoidAndroidKeyboard?: boolean;
  gap?: number;
  style?: StyleProp<ViewStyle>;
  footer?: ReactNode;
  scrollRef?: Ref<ComponentRef<typeof ScrollView>>; // pour faire défiler l'écran depuis le code (scrollTo)
}) {
  const keyboardBehavior = Platform.OS === 'ios'
    ? 'padding'
    : Platform.OS === 'android' && avoidAndroidKeyboard ? 'height' : undefined;
  const content = [
    { paddingHorizontal: 20, paddingTop: 8, paddingBottom: withTabBar ? TAB_BAR_SPACE : 24, gap },
    style,
  ];
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.page }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={keyboardBehavior}
      >
        {scroll ? (
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[{ flex: 1 }, content]}>{children}</View>
        )}
        {footer}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
