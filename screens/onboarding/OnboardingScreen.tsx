import { useRef, useState } from 'react';
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useDispatch } from 'react-redux';
import { finishOnboarding } from '../../reducers/app';
import { AppText, Button, Logo } from '../../components/ui';
import { colors } from '../../styles/theme';
import OnBoarding1 from './OnBoarding1';
import OnBoarding2 from './OnBoarding2';
import OnBoarding3 from './OnBoarding3';

// Les 3 pages, dans l'ordre
const SLIDES = [OnBoarding1, OnBoarding2, OnBoarding3];

// Onboarding : affiché uniquement à la toute première ouverture de l'app (voir App.tsx).
// On passe d'une page à l'autre en glissant le doigt OU avec le bouton Continuer.
export default function OnboardingScreen() {
  const navigation = useNavigation();
  const dispatch = useDispatch();
  const { width } = useWindowDimensions();
  const listRef = useRef<FlatList>(null);
  const [index, setIndex] = useState(0); // page affichée
  const isLast = index === SLIDES.length - 1;

  // Passer / Commencer : l'onboarding est marqué comme vu (sauvegardé par redux-persist), puis Explore
  const finish = () => {
    dispatch(finishOnboarding());
    navigation.reset({ index: 0, routes: [{ name: 'Explore' }] });
  };

  // Bouton : page suivante, ou fin sur la dernière page
  const next = () => {
    if (isLast) return finish();
    listRef.current?.scrollToIndex({ index: index + 1, animated: true });
    setIndex(index + 1);
  };

  // Après un glissement du doigt : on calcule la page affichée
  const onSwipeEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.page }}>
      {/* En-tête : logo + Passer (absent sur la dernière page) */}
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingHorizontal: 20,
          paddingTop: 8,
          paddingBottom: 16,
          minHeight: 56,
        }}
      >
        <Logo size={20} />
        {!isLast && (
          <AppText variant="button" onPress={finish} accessibilityRole="button">
            Passer
          </AppText>
        )}
      </View>

      {/* Les pages, qui défilent horizontalement page par page */}
      <FlatList
        ref={listRef}
        data={SLIDES}
        keyExtractor={(_, i) => String(i)}
        renderItem={({ item: Slide }) => <Slide width={width} />}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onSwipeEnd}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        style={{ flex: 1 }}
      />

      {/* Points de progression + bouton */}
      <View style={{ paddingHorizontal: 20, paddingBottom: 16, gap: 18 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
          {SLIDES.map((_, i) => (
            <View
              key={i}
              style={{
                width: i === index ? 26 : 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: i === index ? colors.rose : colors.divider,
              }}
            />
          ))}
        </View>
        <Button label={isLast ? 'Commencer' : 'Continuer'} onPress={next} />
      </View>
    </SafeAreaView>
  );
}
