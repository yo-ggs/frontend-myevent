import { FontAwesome5, Ionicons } from '@expo/vector-icons';
import { colors } from '../../styles/theme';

// Noms des icônes du UI kit Figma → glyphes Ionicons (@expo/vector-icons, fourni avec Expo).
// Style « outline » : trait fin et arrondi, plus moderne que FontAwesome 4
type IoniconName =
  | 'home'
  | 'compass'
  | 'create'
  | 'calendar'
  | 'bell'
  | 'user'
  | 'search'
  | 'plus'
  | 'back'
  | 'pin'
  | 'clock'
  | 'heart'
  | 'message'
  | 'chat'
  | 'image'
  | 'lock'
  | 'unlock'
  | 'globe'
  | 'edit'
  | 'check'
  | 'x'
  | 'send'
  | 'settings'
  | 'eye'
  | 'eyeOff'
  | 'link'
  | 'euro'
  | 'ticket'
  | 'users'
  | 'logout'
  | 'shield'
  | 'filter'
  | 'map'
  | 'list'
  | 'music'
  | 'locate'
  | 'pushpin'
  | 'archive'
  | 'trash'
  | 'more'
  | 'share'
  | 'copy'
  | 'at'
  | 'key'
  | 'myLocation';

// + la couronne (« Gérer les coorganisateurs »), absente d'Ionicons → FontAwesome 5
export type IconName = IoniconName | 'crown';

const GLYPHS: Record<IoniconName, keyof typeof Ionicons.glyphMap> = {
  home: 'home-outline',
  compass: 'compass-outline',
  create: 'add-circle-outline',
  calendar: 'calendar-clear-outline',
  bell: 'notifications-outline',
  user: 'person-outline',
  search: 'search',
  plus: 'add',
  back: 'chevron-back',
  pin: 'location-outline',
  clock: 'time-outline',
  heart: 'heart-outline',
  message: 'chatbubble-outline',
  chat: 'chatbubbles-outline',
  image: 'image-outline',
  lock: 'lock-closed-outline',
  unlock: 'lock-open-outline',
  globe: 'globe-outline',
  edit: 'create-outline',
  check: 'checkmark',
  x: 'close',
  send: 'paper-plane-outline',
  settings: 'settings-outline',
  eye: 'eye-outline',
  eyeOff: 'eye-off-outline',
  link: 'link-outline',
  euro: 'logo-euro',
  ticket: 'ticket-outline',
  users: 'people-outline',
  logout: 'log-out-outline',
  shield: 'shield-checkmark-outline',
  filter: 'options-outline',
  map: 'map-outline',
  list: 'list-outline',
  music: 'musical-notes-outline',
  locate: 'locate-outline',
  pushpin: 'pin-outline',
  archive: 'archive-outline',
  trash: 'trash-outline',
  more: 'ellipsis-horizontal',
  share: 'share-outline',
  copy: 'copy-outline',
  at: 'at-outline',
  key: 'key-outline',
  myLocation: 'navigate-outline',
};

// Usage : <Icon name="search" size={20} color={colors.rose} />
export default function Icon({
  name,
  size = 20,
  color = colors.text,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  if (name === 'crown') return <FontAwesome5 name='crown' solid size={size} color={color} />;
  return <Ionicons name={GLYPHS[name]} size={size} color={color} />;
}
