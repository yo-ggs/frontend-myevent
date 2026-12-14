import { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, View } from 'react-native';
import { AppText, Button } from '../ui';
import { colors, radius } from '../../styles/theme';

// Fenêtre d'édition qui monte du bas de l'écran (modales « Ajout type », « Ajout lieux », « Ajout date »…)
type Props = {
  visible: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
  onSave: () => void;
  saving?: boolean;
  cancelLabel?: string;
  saveLabel?: string; // « Enregistrer » par défaut
  overlay?: ReactNode; // petite fenêtre affichée par-dessus (ex. « Nouveau type »)
};

export default function EditModal({
  visible,
  title,
  children,
  onClose,
  onSave,
  saving,
  cancelLabel = 'Annuler',
  saveLabel = 'Enregistrer',
  overlay,
}: Props) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Fond sombre : un appui ferme la fenêtre */}
        <Pressable
          style={{ flex: 1, backgroundColor: 'rgba(28,16,34,0.35)' }}
          onPress={onClose}
          accessibilityLabel="Fermer"
        />
        <View
          style={{
            backgroundColor: colors.page,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            padding: 20,
            paddingBottom: 34,
            gap: 16,
          }}
        >
          <AppText variant="titleM">{title}</AppText>
          {children}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button label={cancelLabel} variant="verre" onPress={onClose} style={{ flex: 1 }} />
            <Button label={saveLabel} onPress={onSave} loading={saving} style={{ flex: 1 }} />
          </View>
        </View>
      </KeyboardAvoidingView>
      {overlay}
    </Modal>
  );
}
