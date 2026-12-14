import { useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import EditModal from '../event/EditModal';
import { AppText, Button, Field, Icon, Toggle } from '../ui';
import type { Publication } from '../../types/event';
import { colors, radius, space } from '../../styles/theme';
import { apiRequest } from '../../utils/api';
import { formatLongDate } from '../../utils/eventFormat';

// Mêmes limites que le backend
export const QUESTION_MAX = 120;
export const OPTION_MAX = 60;
export const OPTIONS_MAX = 20;
const OPTIONS_MIN = 2;

type Props = {
  eventId: string;
  token: string | null;
  onClose: () => void;
  onPublished: (publication: Publication) => void;
};

// Fenêtre « Nouveau sondage » : question, options (2 minimum, « + » pour en ajouter),
// plusieurs choix possibles, date de clôture facultative.
export default function CreatePollModal({ eventId, token, onClose, onPublished }: Props) {
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [multipleChoice, setMultipleChoice] = useState(false);
  const [closesAt, setClosesAt] = useState<Date | null>(null); // null = pas de clôture
  const [picker, setPicker] = useState<'date' | 'time' | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);

  const setOption = (index: number, value: string) => {
    setOptions(options.map((o, i) => (i === index ? value : o)));
    setError('');
  };
  const addOption = () => setOptions([...options, '']);
  const removeOption = (index: number) => setOptions(options.filter((_, i) => i !== index));

  async function publish() {
    if (pending.current) return;
    const labels = options.map((o) => o.trim());
    if (!question.trim()) return setError('Écris une question.');
    if (labels.some((l) => !l)) return setError('Remplis chaque option ou retire celles en trop.');
    if (new Set(labels.map((l) => l.toLowerCase())).size !== labels.length)
      return setError('Deux options sont identiques.');
    if (closesAt && closesAt.getTime() <= Date.now())
      return setError('Choisis une date de clôture dans le futur.');

    pending.current = true;
    setSaving(true);
    setError('');
    try {
      const data = await apiRequest<{ publication: Publication }>(
        `/events/${eventId}/publications`,
        {
          token,
          method: 'POST',
          body: {
            kind: 'poll',
            poll: {
              question: question.trim(),
              options: labels.map((label) => ({ label })),
              multipleChoice,
              closesAt: closesAt?.toISOString(),
            },
          },
        },
      );
      onPublished(data.publication);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Impossible de publier le sondage.');
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return (
    <>
      <EditModal
        visible
        title="Nouveau sondage"
        saveLabel="Publier"
        saving={saving}
        onClose={() => {
          if (!pending.current) onClose();
        }}
        onSave={publish}
      >
        <ScrollView
          style={{ maxHeight: 420 }}
          contentContainerStyle={{ gap: space.l }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Question */}
          <View style={{ gap: space.s }}>
            <AppText variant="label">Question</AppText>
            <Field
              accessibilityLabel="Question du sondage"
              placeholder="On mange quoi samedi ?"
              value={question}
              onChangeText={(v) => {
                setQuestion(v);
                setError('');
              }}
              maxLength={QUESTION_MAX}
              editable={!saving}
            />
          </View>

          {/* Options : 2 minimum, croix pour retirer au-delà, « + » pour ajouter */}
          <View style={{ gap: space.s }}>
            <AppText variant="label">Options</AppText>
            {options.map((value, index) => (
              <Field
                key={index}
                accessibilityLabel={`Option ${index + 1}`}
                placeholder={`Option ${index + 1}`}
                value={value}
                onChangeText={(v) => setOption(index, v)}
                maxLength={OPTION_MAX}
                editable={!saving}
                actionIcon={options.length > OPTIONS_MIN ? 'x' : undefined}
                actionLabel={`Retirer l’option ${index + 1}`}
                onAction={() => removeOption(index)}
              />
            ))}
            {options.length < OPTIONS_MAX && (
              <Pressable
                onPress={addOption}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel="Ajouter une option"
                style={({ pressed }) => ({
                  height: 44,
                  borderRadius: radius.l,
                  borderWidth: 1,
                  borderStyle: 'dashed',
                  borderColor: colors.rose,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Icon name="plus" size={13} color={colors.rose} />
                <AppText variant="button" style={{ color: colors.rose }}>
                  Ajouter une option
                </AppText>
              </Pressable>
            )}
          </View>

          {/* Plusieurs choix possibles */}
          <View
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <AppText variant="body">Plusieurs choix possibles</AppText>
            <Toggle value={multipleChoice} onChange={setMultipleChoice} />
          </View>

          {/* Clôture facultative */}
          <View style={{ gap: space.s }}>
            <AppText variant="label">Clôture (facultatif)</AppText>
            {closesAt ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
                <AppText style={{ flex: 1 }}>{formatLongDate(closesAt.toISOString())}</AppText>
                <Pressable
                  onPress={() => setClosesAt(null)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Retirer la date de clôture"
                >
                  <Icon name="x" size={16} color={colors.textSecondary} />
                </Pressable>
              </View>
            ) : (
              <AppText variant="small" style={{ color: colors.textMuted }}>
                Sans date, le sondage reste ouvert.
              </AppText>
            )}
            <View style={{ flexDirection: 'row', gap: space.s }}>
              <Button
                label="Date"
                icon="calendar"
                variant="verre"
                disabled={saving}
                onPress={() => setPicker('date')}
                style={{ flex: 1 }}
              />
              <Button
                label="Heure"
                icon="clock"
                variant="verre"
                disabled={saving}
                onPress={() => setPicker('time')}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </ScrollView>

        {!!error && <AppText accessibilityRole="alert">{error}</AppText>}
      </EditModal>
      <DateTimePickerModal
        isVisible={picker !== null}
        mode={picker ?? 'date'}
        date={closesAt ?? new Date(Date.now() + 24 * 60 * 60 * 1000)}
        minimumDate={picker === 'date' ? new Date() : undefined}
        display={Platform.OS === 'ios' ? 'spinner' : 'default'}
        locale="fr-FR"
        is24Hour
        accentColor={colors.rose}
        onCancel={() => setPicker(null)}
        onConfirm={(value) => {
          // Première fois : demain à la même heure, puis on ajuste la date ou l'heure choisie
          const next = new Date(closesAt ?? Date.now() + 24 * 60 * 60 * 1000);
          if (picker === 'date') {
            next.setFullYear(value.getFullYear(), value.getMonth(), value.getDate());
          } else {
            next.setHours(value.getHours(), value.getMinutes(), 0, 0);
          }
          setPicker(null);
          setClosesAt(next);
          setError('');
        }}
      />
    </>
  );
}
