import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Glass, Icon, IconButton } from '../ui';
import { colors, fonts, radius, space } from '../../styles/theme';
import { searchExploreCities } from '../../utils/explore';
import type { ExploreCity } from '../../utils/explore';

const MIN_LETTERS = 2;

type Props = {
  visible: boolean;
  selected: ExploreCity[]; // villes déjà choisies (cochées)
  onSelect: (city: ExploreCity | null) => void; // null : « Toutes les villes »
  onClose: () => void;
};

// Fenêtre « Ville » d'Explorer : champ fixe en haut (clavier ouvert d'office), villes en lignes
// (« Lyon » + « 69001 · Rhône »). Elle remonte au-dessus du clavier pour garder les résultats visibles.
export default function CityPicker({ visible, selected, onSelect, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [cities, setCities] = useState<ExploreCity[]>([]);
  const [status, setStatus] = useState('');

  // Chaque ouverture repart d'un champ vide
  useEffect(() => {
    if (visible) setQuery('');
  }, [visible]);

  // Recherche dès 2 lettres, 300 ms après la dernière lettre tapée
  useEffect(() => {
    if (!visible) return;
    const search = query.trim();
    setCities([]);
    if (search.length < MIN_LETTERS) {
      setStatus(`Tape au moins ${MIN_LETTERS} lettres.`);
      return;
    }
    const controller = new AbortController();
    setStatus('Recherche…');
    const timer = setTimeout(async () => {
      try {
        const results = await searchExploreCities(search, controller.signal);
        if (!controller.signal.aborted) {
          setCities(results);
          setStatus(results.length ? '' : 'Aucune ville trouvée.');
        }
      } catch {
        if (!controller.signal.aborted) setStatus('Recherche de villes indisponible.');
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, visible]);

  const choose = (city: ExploreCity | null) => {
    onSelect(city);
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType='slide' onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={onClose} />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, space.l) }]}
        >
          <View style={styles.heading}>
            <AppText variant='titleM'>Ville</AppText>
            <IconButton icon='x' label='Fermer le filtre' onPress={onClose} />
          </View>

          {/* Champ fixe : seule la liste défile en dessous */}
          <Glass rounded={radius.l} style={styles.field}>
            <Icon name='search' size={18} color={colors.text} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder='Rechercher une ville'
              placeholderTextColor={colors.textMuted}
              accessibilityLabel='Rechercher une ville'
              autoFocus
              autoCorrect={false}
              autoCapitalize='none'
              returnKeyType='search'
              maxLength={100}
              style={styles.input}
            />
            {!!query && (
              <Pressable
                onPress={() => setQuery('')}
                accessibilityRole='button'
                accessibilityLabel='Effacer la recherche'
                hitSlop={10}
              >
                <Icon name='x' size={16} color={colors.textSecondary} />
              </Pressable>
            )}
          </Glass>

          {/* keyboardShouldPersistTaps : un seul appui choisit la ville, même clavier ouvert */}
          <ScrollView keyboardShouldPersistTaps='handled' style={styles.list}>
            <Pressable
              onPress={() => choose(null)}
              accessibilityRole='button'
              accessibilityState={{ selected: selected.length === 0 }}
              style={styles.row}
            >
              <Icon name='locate' size={16} color={colors.rose} />
              <AppText style={styles.name}>Toutes les villes</AppText>
              {selected.length === 0 && <Icon name='check' size={16} color={colors.rose} />}
            </Pressable>

            {!!status && (
              <AppText variant='small' style={styles.status} accessibilityLiveRegion='polite'>
                {status}
              </AppText>
            )}

            {cities.map((city) => {
              const active = selected.some((chosen) => chosen.code === city.code);
              const details = [city.postalCode, city.departmentName ?? city.department]
                .filter(Boolean)
                .join(' · ');
              return (
                <Pressable
                  key={city.code}
                  onPress={() => choose(city)}
                  accessibilityRole='button'
                  accessibilityLabel={`${city.name}, ${details}`}
                  accessibilityState={{ selected: active }}
                  style={[styles.row, styles.border]}
                >
                  <Icon name='pin' size={16} color={colors.textSecondary} />
                  <View style={styles.name}>
                    <AppText style={styles.cityName}>{city.name}</AppText>
                    <AppText variant='micro'>{details}</AppText>
                  </View>
                  {active && <Icon name='check' size={16} color={colors.rose} />}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(28,16,34,0.35)' },
  sheet: {
    height: '80%',
    backgroundColor: colors.page,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: space.l,
    gap: space.m,
  },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  field: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
  },
  input: { flex: 1, height: '100%', fontFamily: fonts.body, fontSize: 16, color: colors.text },
  list: { flex: 1 },
  row: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingHorizontal: 4,
    paddingVertical: space.s,
  },
  border: { borderTopWidth: 1, borderTopColor: colors.divider },
  name: { flex: 1 },
  cityName: { fontFamily: fonts.bodyMedium },
  status: { color: colors.textSecondary, paddingHorizontal: 4, paddingBottom: space.s },
});
