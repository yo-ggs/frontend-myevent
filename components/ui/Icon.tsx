import type { Icon as PhosphorIcon } from 'phosphor-react-native';
import { colors } from '../../styles/theme';

// Noms des icônes du UI kit Figma → icônes Phosphor (phosphor-react-native), style « duotone » :
// un trait + une partie remplie en couleur légère (rose sur les icônes de couleur texte).
// Une icône = un fichier : l'app n'embarque que ces 52 icônes, pas les 1 500 de la librairie
// (13 Mo). require plutôt qu'import : TypeScript ne revérifie pas le code source de la librairie,
// qui ne passe pas notre vérification stricte.
/* eslint-disable @typescript-eslint/no-require-imports */
const ICONS = {
  home: require('phosphor-react-native/src/icons/House').HouseIcon,
  compass: require('phosphor-react-native/src/icons/Compass').CompassIcon,
  create: require('phosphor-react-native/src/icons/PlusSquare').PlusSquareIcon,
  calendar: require('phosphor-react-native/src/icons/CalendarBlank').CalendarBlankIcon,
  bell: require('phosphor-react-native/src/icons/Bell').BellIcon,
  user: require('phosphor-react-native/src/icons/User').UserIcon,
  search: require('phosphor-react-native/src/icons/MagnifyingGlass').MagnifyingGlassIcon,
  plus: require('phosphor-react-native/src/icons/Plus').PlusIcon,
  back: require('phosphor-react-native/src/icons/CaretLeft').CaretLeftIcon,
  pin: require('phosphor-react-native/src/icons/MapPin').MapPinIcon,
  venue: require('phosphor-react-native/src/icons/Storefront').StorefrontIcon, // un lieu (bar, resto…)
  clock: require('phosphor-react-native/src/icons/Clock').ClockIcon,
  heart: require('phosphor-react-native/src/icons/Heart').HeartIcon,
  heartFull: require('phosphor-react-native/src/icons/Heart').HeartIcon, // même cœur, en style « fill »
  message: require('phosphor-react-native/src/icons/ChatCircle').ChatCircleIcon,
  chat: require('phosphor-react-native/src/icons/ChatsCircle').ChatsCircleIcon,
  image: require('phosphor-react-native/src/icons/Image').ImageIcon,
  lock: require('phosphor-react-native/src/icons/Lock').LockIcon,
  unlock: require('phosphor-react-native/src/icons/LockOpen').LockOpenIcon,
  globe: require('phosphor-react-native/src/icons/Globe').GlobeIcon,
  edit: require('phosphor-react-native/src/icons/PencilSimple').PencilSimpleIcon,
  check: require('phosphor-react-native/src/icons/Check').CheckIcon,
  x: require('phosphor-react-native/src/icons/X').XIcon,
  send: require('phosphor-react-native/src/icons/PaperPlaneTilt').PaperPlaneTiltIcon,
  settings: require('phosphor-react-native/src/icons/GearSix').GearSixIcon,
  eye: require('phosphor-react-native/src/icons/Eye').EyeIcon,
  eyeOff: require('phosphor-react-native/src/icons/EyeSlash').EyeSlashIcon,
  link: require('phosphor-react-native/src/icons/Link').LinkIcon,
  euro: require('phosphor-react-native/src/icons/CurrencyEur').CurrencyEurIcon,
  ticket: require('phosphor-react-native/src/icons/Ticket').TicketIcon,
  users: require('phosphor-react-native/src/icons/Users').UsersIcon,
  logout: require('phosphor-react-native/src/icons/SignOut').SignOutIcon,
  shield: require('phosphor-react-native/src/icons/ShieldCheck').ShieldCheckIcon,
  filter: require('phosphor-react-native/src/icons/SlidersHorizontal').SlidersHorizontalIcon,
  map: require('phosphor-react-native/src/icons/MapTrifold').MapTrifoldIcon,
  list: require('phosphor-react-native/src/icons/List').ListIcon,
  music: require('phosphor-react-native/src/icons/MusicNotes').MusicNotesIcon,
  locate: require('phosphor-react-native/src/icons/Crosshair').CrosshairIcon,
  pushpin: require('phosphor-react-native/src/icons/PushPin').PushPinIcon,
  archive: require('phosphor-react-native/src/icons/Archive').ArchiveIcon,
  trash: require('phosphor-react-native/src/icons/Trash').TrashIcon,
  more: require('phosphor-react-native/src/icons/DotsThree').DotsThreeIcon,
  share: require('phosphor-react-native/src/icons/Export').ExportIcon,
  copy: require('phosphor-react-native/src/icons/Copy').CopyIcon,
  at: require('phosphor-react-native/src/icons/At').AtIcon,
  key: require('phosphor-react-native/src/icons/Key').KeyIcon,
  myLocation: require('phosphor-react-native/src/icons/NavigationArrow').NavigationArrowIcon,
  crown: require('phosphor-react-native/src/icons/Crown').CrownIcon,
  sparkle: require('phosphor-react-native/src/icons/Sparkle').SparkleIcon, // assistant IA
  mic: require('phosphor-react-native/src/icons/Microphone').MicrophoneIcon, // micro ouvert
  micOff: require('phosphor-react-native/src/icons/MicrophoneSlash').MicrophoneSlashIcon, // éteint
  soundOn: require('phosphor-react-native/src/icons/SpeakerHigh').SpeakerHighIcon,
  soundOff: require('phosphor-react-native/src/icons/SpeakerSlash').SpeakerSlashIcon,
};
/* eslint-enable @typescript-eslint/no-require-imports */

export type IconName = keyof typeof ICONS;

// Icônes faites d'un simple trait (rien à remplir) : en duotone elles auraient un carré pâle
// derrière et un trait trop fin → style « bold » (trait épais, bouts arrondis)
const BOLD: IconName[] = ['plus', 'x', 'check'];
// Icônes pleines (ex. cœur du « j'aime » activé)
const FILL: IconName[] = ['heartFull'];

// Usage : <Icon name="search" size={20} color={colors.rose} />
export default function Icon({
  name,
  size = 20,
  color = colors.text,
  duotoneColor,
}: {
  name: IconName;
  size?: number;
  color?: string;
  duotoneColor?: string; // couleur de la partie remplie, si on veut la choisir (ex. rose sur du gris)
}) {
  const Glyph: PhosphorIcon = ICONS[name];
  return (
    <Glyph
      size={size}
      color={color}
      weight={FILL.includes(name) ? 'fill' : BOLD.includes(name) ? 'bold' : 'duotone'}
      // partie remplie : rose sur les icônes sombres, sinon la couleur du trait (ex. blanc sur rose)
      duotoneColor={duotoneColor ?? (color === colors.text ? colors.rose : color)}
      duotoneOpacity={0.25}
    />
  );
}
