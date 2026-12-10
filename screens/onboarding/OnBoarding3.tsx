import { Image, View } from 'react-native';
import OnboardingSlide from '../../components/OnboardingSlide';
import { AppText, Avatar, Icon, Prune } from '../../components/ui';
import { colors, radius } from '../../styles/theme';

// Conversation d'exemple affichée dans le faux téléphone (mine = message envoyé, en rose à droite)
const MESSAGES = [
  {
    id: 1,
    author: 'Lou Martin',
    text: 'Quelqu’un a une rallonge pour les enceintes ?',
    avatar: 'rose' as const,
  },
  { id: 2, text: 'Oui, j’en ramène une de 10 m', mine: true },
  {
    id: 3,
    author: 'Jade Dupont',
    text: 'On se retrouve en bas à 20h45 ?',
    avatar: 'prune' as const,
  },
];

// Bulle reçue (fond clair, avatar à gauche)
function Received({
  author,
  text,
  avatar,
}: {
  author: string;
  text: string;
  avatar: 'rose' | 'prune';
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, maxWidth: '88%' }}>
      <Avatar name={author} size={22} color={avatar} />
      <View
        style={{
          backgroundColor: '#F3ECF4',
          borderRadius: 12,
          borderBottomLeftRadius: 4,
          paddingHorizontal: 9,
          paddingVertical: 6,
          borderWidth: 1,
          borderColor: colors.glassBorder,
        }}
      >
        <AppText variant="micro" style={{ fontSize: 9, lineHeight: 11 }}>
          {author}
        </AppText>
        <AppText variant="small" style={{ fontSize: 11, lineHeight: 14 }}>
          {text}
        </AppText>
      </View>
    </View>
  );
}

// Bulle envoyée (rose, à droite)
function Sent({ text }: { text: string }) {
  return (
    <View
      style={{
        alignSelf: 'flex-end',
        backgroundColor: colors.rose,
        borderRadius: 12,
        borderBottomRightRadius: 4,
        paddingHorizontal: 9,
        paddingVertical: 6,
        maxWidth: '80%',
      }}
    >
      <AppText variant="small" style={{ fontSize: 11, lineHeight: 14, color: colors.onRose }}>
        {text}
      </AppText>
    </View>
  );
}

// 02c · Vivre l'événement : un faux téléphone montrant la messagerie de l'event
export default function OnBoarding3({ width }: { width: number }) {
  return (
    <OnboardingSlide
      width={width}
      kicker="03 / Vivre l’événement"
      title="Tout l’event au même endroit."
      text="Discutez avec les invités, lancez un sondage et suivez le compte à rebours jusqu’au jour J."
      visual={
        <Prune rounded={radius.xl} style={{ flex: 1, alignItems: 'center', paddingTop: 24 }}>
          {/* Téléphone : il dépasse en bas, coupé par l'arrondi du cadre */}
          <View
            style={{
              width: '72%',
              flex: 1,
              backgroundColor: colors.white,
              borderTopLeftRadius: 22,
              borderTopRightRadius: 22,
              padding: 12,
              gap: 8,
            }}
          >
            {/* En-tête de la conversation */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                paddingBottom: 8,
                borderBottomWidth: 1,
                borderBottomColor: colors.divider,
              }}
            >
              <View
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 8,
                  backgroundColor: '#F3ECF4',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon name="back" size={11} />
              </View>
              <Prune
                rounded={8}
                style={{ width: 26, height: 26, alignItems: 'center', justifyContent: 'center' }}
              >
                <AppText variant="micro" style={{ fontSize: 9, color: colors.rose }}>
                  RH
                </AppText>
              </Prune>
              <View>
                <AppText variant="cardTitle" style={{ fontSize: 12, lineHeight: 15 }}>
                  Rooftop d’hiver
                </AppText>
                <AppText variant="micro" style={{ fontSize: 9, lineHeight: 11 }}>
                  18 membres · 5 en ligne
                </AppText>
              </View>
            </View>
            <AppText variant="micro" style={{ fontSize: 9, textAlign: 'center' }}>
              Aujourd’hui
            </AppText>

            {MESSAGES.map((m) =>
              m.mine ? (
                <Sent key={m.id} text={m.text} />
              ) : (
                <Received key={m.id} author={m.author!} text={m.text} avatar={m.avatar!} />
              ),
            )}

            {/* Message photo */}
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
              <Avatar name="Karim Benali" size={22} color="verre" />
              <View
                style={{
                  backgroundColor: '#F3ECF4',
                  borderRadius: 12,
                  padding: 4,
                  borderWidth: 1,
                  borderColor: colors.glassBorder,
                  width: '62%',
                }}
              >
                <Image
                  source={require('../../assets/images/onboarding-lyon.jpg')}
                  style={{ width: '100%', height: 52, borderRadius: 9 }}
                />
                <AppText
                  variant="micro"
                  style={{ fontSize: 9, paddingHorizontal: 4, paddingTop: 3 }}
                >
                  Karim B. · la vue d’en haut
                </AppText>
              </View>
            </View>
          </View>
        </Prune>
      }
    />
  );
}
