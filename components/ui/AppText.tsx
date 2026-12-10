import { Text, TextProps } from 'react-native';
import { type } from '../../styles/theme';

type Variant = keyof typeof type;

export default function AppText({
  variant = 'body',
  style,
  ...props
}: TextProps & { variant?: Variant }) {
  return <Text {...props} style={[type[variant], style]} />;
}
