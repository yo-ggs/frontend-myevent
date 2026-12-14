import { FontAwesome, FontAwesome5 } from '@expo/vector-icons';
import { colors } from '../../styles/theme';

// Noms des icônes du UI kit Figma → glyphes FontAwesome (@expo/vector-icons, fourni avec Expo).
// Icônes FontAwesome 4 (le jeu de l'app)
type Fa4IconName =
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
  | 'heartFull'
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

// + la couronne (« Gérer les coorganisateurs »), qui n'existe que dans FontAwesome 5
export type IconName = Fa4IconName | 'crown';

const GLYPHS: Record<Fa4IconName, keyof typeof FontAwesome.glyphMap> = {
  home: 'home',
  compass: 'compass',
  create: 'plus-square-o',
  calendar: 'calendar',
  bell: 'bell-o',
  user: 'user-o',
  search: 'search',
  plus: 'plus',
  back: 'chevron-left',
  pin: 'map-marker',
  clock: 'clock-o',
  heart: 'heart-o',
  heartFull: 'heart',
  message: 'comment-o',
  chat: 'comments-o',
  image: 'image',
  lock: 'lock',
  unlock: 'unlock',
  globe: 'globe',
  edit: 'pencil',
  check: 'check',
  x: 'times',
  send: 'send',
  settings: 'cog',
  eye: 'eye',
  eyeOff: 'eye-slash',
  link: 'link',
  euro: 'euro',
  ticket: 'ticket',
  users: 'users',
  logout: 'sign-out',
  shield: 'shield',
  filter: 'sliders',
  map: 'map-o',
  list: 'list',
  music: 'music',
  locate: 'crosshairs',
  pushpin: 'thumb-tack',
  archive: 'archive',
  trash: 'trash-o',
  more: 'ellipsis-h',
  share: 'share-square-o',
  copy: 'copy',
  at: 'at',
  key: 'key',
  myLocation: 'location-arrow',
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
  return <FontAwesome name={GLYPHS[name]} size={size} color={color} />;
}
