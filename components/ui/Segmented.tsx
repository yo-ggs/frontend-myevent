import { View } from 'react-native';
import Chip from './Chip';
import Glass from './Glass';
import { colors, radius } from '../../styles/theme';

// Sélecteur à 2 ou 3 options (Liste / Carte, En personne / Virtuel).
export default function Segmented<T extends string>({
  options,
  value,
  onChange,
  stretch,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  stretch?: boolean;
}) {
  return (
    <Glass rounded={radius.pill} style={{ padding: 3 }}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {options.map((o) => (
          <Chip
            key={o.value}
            label={o.label}
            active={o.value === value}
            flat
            onPress={() => onChange(o.value)}
            style={stretch ? { flex: 1 } : undefined}
            activeTextColor={colors.white}
          />
        ))}
      </View>
    </Glass>
  );
}
