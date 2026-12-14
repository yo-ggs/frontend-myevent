import { useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import EditModal from '../event/EditModal';
import { AppText, Button, Field } from '../ui';
import type { Publication } from '../../types/event';
import { colors, space } from '../../styles/theme';
import { apiRequest } from '../../utils/api';
import { formatLongDate } from '../../utils/eventFormat';

type Props = {
  eventId: string;
  token: string | null;
  onClose: () => void;
  onPublished: (publication: Publication) => void;
};

export default function CreateCountdownModal({ eventId, token, onClose, onPublished }: Props) {
  const [target, setTarget] = useState(() => new Date(Date.now() + 60 * 60 * 1000));
  const [text, setText] = useState('');
  const [picker, setPicker] = useState<'date' | 'time' | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);

  async function publish() {
    if (pending.current) return;
    if (target.getTime() <= Date.now()) {
      setError('Choisis une date et une heure dans le futur.');
      return;
    }

    pending.current = true;
    setSaving(true);
    setError('');
    try {
      const data = await apiRequest<{ publication: Publication }>(
        '/events/' + eventId + '/publications',
        {
          token,
          method: 'POST',
          body: { kind: 'countdown', countdownTo: target.toISOString(), countdownText: text.trim() },
        },
      );
      onPublished(data.publication);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Impossible de publier le compte à rebours.');
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return (
    <>
      <EditModal
        visible
        title="Compte à rebours"
        saveLabel="Publier"
        saving={saving}
        onClose={() => { if (!pending.current) onClose(); }}
        onSave={publish}
      >
        <AppText>{formatLongDate(target.toISOString())}</AppText>
        <View style={{ flexDirection: 'row', gap: space.s }}>
          <Button label="Date" icon="calendar" variant="verre" disabled={saving}
            onPress={() => setPicker('date')} style={{ flex: 1 }} />
          <Button label="Heure" icon="clock" variant="verre" disabled={saving}
            onPress={() => setPicker('time')} style={{ flex: 1 }} />
        </View>
        <Field
          accessibilityLabel="Texte du compte à rebours"
          placeholder="Petit texte (facultatif)"
          value={text}
          onChangeText={setText}
          maxLength={120}
          editable={!saving}
        />
        {!!error && <AppText accessibilityRole="alert">{error}</AppText>}
      </EditModal>
      <DateTimePickerModal
        isVisible={picker !== null}
        mode={picker ?? 'date'}
        date={target}
        minimumDate={picker === 'date' ? new Date() : undefined}
        display={Platform.OS === 'ios' ? 'spinner' : 'default'}
        locale="fr-FR"
        is24Hour
        accentColor={colors.rose}
        onCancel={() => setPicker(null)}
        onConfirm={(value) => {
          setPicker(null);
          const next = new Date(target);
          if (picker === 'date') {
            next.setFullYear(value.getFullYear(), value.getMonth(), value.getDate());
          } else {
            next.setHours(value.getHours(), value.getMinutes(), 0, 0);
          }
          setTarget(next);
          setError('');
        }}
      />
    </>
  );
}
