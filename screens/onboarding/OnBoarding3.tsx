import { Image, View } from 'react-native';
import OnboardingSlide from '../../components/OnboardingSlide';
import { AppText, Avatar, Field, Icon, IconButton, Prune } from '../../components/ui';
import { ChatMessage, MessageBubble, chatStyles } from '../event/ChatScreen';
import { colors, radius } from '../../styles/theme';

// Largeur à laquelle la conversation est dessinée (comme sur un vrai téléphone), puis réduite
// pour tenir dans le faux téléphone : on voit exactement la messagerie de l'app, en plus petit.
const PHONE_CONTENT_WIDTH = 360;

// Heure affichée sous une bulle
const at = (hours: number, minutes: number) => new Date(2026, 5, 14, hours, minutes).toISOString();

// Conversation d'exemple ; « moi » : messages envoyés (bulles roses, à droite)
const ME = 'moi';
const MESSAGES: ChatMessage[] = [
  {
    _id: '1',
    sender: { _id: 'lou', firstname: 'Lou', lastname: 'Martin' },
    content: 'Quelqu’un a une rallonge pour les enceintes ?',
    createdAt: at(20, 38),
  },
  {
    _id: '2',
    sender: { _id: ME, firstname: 'Moi', lastname: '' },
    content: 'Oui, j’en ramène une de 10 m',
    createdAt: at(20, 40),
  },
  {
    _id: '3',
    sender: { _id: 'jade', firstname: 'Jade', lastname: 'Dupont' },
    content: 'On se retrouve en bas à 20h45 ?',
    createdAt: at(20, 41),
  },
  {
    _id: '4',
    sender: { _id: 'karim', firstname: 'Karim', lastname: 'Benali' },
    attachment: {
      url: Image.resolveAssetSource(require('../../assets/images/onboarding-lyon.jpg'))?.uri ?? '',
      publicId: '',
    },
    content: 'la vue d’en haut',
    createdAt: at(20, 43),
  },
];

// Page 4 · Vivre l'événement (maquette 02c) : un faux téléphone montrant la messagerie de l'event,
// dessinée avec les composants de la vraie messagerie (screens/event/ChatScreen)
export default function OnBoarding3({ width }: { width: number }) {
  // Taille du faux téléphone (72 % du visuel, sous 24 px de marge), même calcul que OnboardingSlide
  const visualHeight = Math.round((width - 40) * 0.83);
  const phoneWidth = Math.round((width - 40) * 0.72);
  const phoneHeight = visualHeight - 24;
  const scale = phoneWidth / PHONE_CONTENT_WIDTH;

  return (
    <OnboardingSlide
      width={width}
      kicker="04 / Vivre l’événement"
      title="Tout l’event au même endroit."
      text="Discute avec les invités, vote aux sondages, réagis aux posts et suis le compte à rebours jusqu’au jour J."
      visual={
        // pointerEvents none : rien n'est touchable, le glissement du doigt va à l'onboarding
        <View pointerEvents="none" style={{ flex: 1 }}>
          <Prune rounded={radius.xl} style={{ flex: 1, alignItems: 'center', paddingTop: 24 }}>
            {/* Téléphone : coupé en bas par l'arrondi du cadre */}
            <View
              style={{
                width: phoneWidth,
                height: phoneHeight,
                backgroundColor: colors.page,
                borderTopLeftRadius: 22,
                borderTopRightRadius: 22,
                overflow: 'hidden',
              }}
            >
              {/* Conversation en taille réelle, réduite depuis le coin en haut à gauche */}
              <View
                style={{
                  width: PHONE_CONTENT_WIDTH,
                  height: phoneHeight / scale,
                  padding: 14,
                  gap: 8,
                  transform: [{ scale }],
                  transformOrigin: 'top left',
                }}
              >
                <View style={chatStyles.header}>
                  <IconButton icon="back" label="Retour" />
                  <Avatar name="Rooftop d’hiver" color="prune" size={38} />
                  <View style={chatStyles.headerText}>
                    <AppText variant="cardTitle" numberOfLines={1}>
                      Rooftop d’hiver
                    </AppText>
                    <AppText variant="micro">18 membres</AppText>
                  </View>
                </View>

                {/* Messages : collés en bas, au-dessus de la zone de saisie, comme dans l'app */}
                <View style={{ flex: 1, overflow: 'hidden', justifyContent: 'flex-end', gap: 8 }}>
                  <AppText variant="micro" style={chatStyles.day}>
                    Aujourd’hui
                  </AppText>
                  {MESSAGES.map((message) => (
                    <MessageBubble
                      key={message._id}
                      message={message}
                      mine={message.sender?._id === ME}
                      onOpenPhoto={() => {}}
                    />
                  ))}
                </View>

                {/* Zone de saisie (décorative) */}
                <View style={chatStyles.composer}>
                  <IconButton icon="plus" size={40} label="Ajouter une photo" />
                  <Field
                    placeholder="Écrire un message…"
                    editable={false}
                    containerStyle={chatStyles.input}
                  />
                  <View style={chatStyles.send}>
                    <Icon name="send" size={18} color={colors.onSolid} />
                  </View>
                </View>
              </View>
            </View>
          </Prune>
        </View>
      }
    />
  );
}
