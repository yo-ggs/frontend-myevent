import {
  StyleProp,
  StyleSheet,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from "react-native";
import Icon from "./Icon";
import { colors, fonts } from "../../styles/theme";

type Props = TextInputProps & { containerStyle?: StyleProp<ViewStyle> };

// Barre de recherche à poser en haut d'une carte <Glass> : loupe + champ + séparateur en bas.
// Usage : <Glass><SearchBar placeholder="Chercher un nom…" value={q} onChangeText={setQ} />…</Glass>
export default function SearchBar({ containerStyle, style, ...input }: Props) {
  return (
    <View style={[styles.row, containerStyle]}>
      <Icon name="search" size={18} color={colors.text} />
      <TextInput
        placeholderTextColor={colors.textMuted}
        autoCorrect={false}
        returnKeyType="search"
        style={[styles.input, style]}
        {...input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    backgroundColor: "rgba(255,255,255,0.35)",
    borderBottomWidth: 1,
    borderBottomColor: colors.glassBorder,
  },
  input: {
    flex: 1,
    height: "100%",
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.text,
  },
});
