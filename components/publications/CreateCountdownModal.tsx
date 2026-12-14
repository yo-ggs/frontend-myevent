import { useRef, useState } from 'react';
import EditModal from '../event/EditModal';
import { AppText, Field } from '../ui';
import type { Publication } from '../../types/event';
import { apiRequest } from '../../utils/api';

type Props = {
  eventId: string;
  eventDate: string;
  token: string | null;
  onClose: () => void;
  onPublished: (publication: Publication) => void;
};

export default function CreateCountdownModal({ eventId, eventDate, token, onClose, onPublished }: Props) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);

  async function publish() {
    if (pending.current) return;
    const target = Date.parse(eventDate);
    if (!(target > Date.now())) {
      setError('La date de début de l’événement doit être dans le futur.');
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
          body: {
            kind: 'countdown',
            countdownTo: new Date(target).toISOString(),
            countdownText: text.trim(),
          },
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
    <EditModal
      visible
      title="Compte à rebours"
      cancelLabel="Non"
      saveLabel="Oui"
      saving={saving}
      onClose={() => {
        if (!pending.current) onClose();
      }}
      onSave={publish}
    >
      <AppText>Ajouter un compte à rebours jusqu’au début de l’événement ?</AppText>
      <Field
        accessibilityLabel="Texte du compte à rebours"
        placeholder="Texte..."
        value={text}
        onChangeText={setText}
        maxLength={120}
        editable={!saving}
      />
      {!!error && <AppText accessibilityRole="alert">{error}</AppText>}
    </EditModal>
  );
}
