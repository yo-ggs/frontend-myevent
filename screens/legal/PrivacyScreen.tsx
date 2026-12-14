import { View } from 'react-native';
import { AppText, Glass, Header, Screen } from '../../components/ui';

// Politique de confidentialité (version simple pour le projet : l'app n'est pas publiée).
// Ouverte depuis l'inscription et depuis le Profil.
const SECTIONS = [
  {
    title: 'Les données collectées',
    text:
      'Ton prénom, ton nom, ton adresse e-mail et ton mot de passe (chiffré, jamais lisible). ' +
      'Ta photo de profil si tu en ajoutes une. Les événements que tu crées, tes invitations, ' +
      'tes participations, tes publications et tes messages.',
  },
  {
    title: 'À quoi elles servent',
    text:
      'Uniquement à faire fonctionner myEvent : créer et partager des événements, inviter ' +
      'des personnes, échanger dans le chat et t’envoyer les e-mails utiles (validation du ' +
      'compte, invitations). Aucune publicité, aucune revente.',
  },
  {
    title: 'Ta position',
    text:
      'Si tu l’autorises, ta position sert à centrer la carte et à calculer la distance ' +
      'jusqu’aux événements. Elle n’est jamais enregistrée. Tu peux retirer l’autorisation ' +
      'à tout moment dans les réglages du téléphone.',
  },
  {
    title: 'Où elles sont stockées',
    text:
      'Les comptes et les événements sont dans une base MongoDB. Les photos et vidéos sont ' +
      'hébergées par Cloudinary. Les e-mails sont envoyés par Resend.',
  },
  {
    title: 'Qui peut les voir',
    text:
      'Ton nom et ta photo sont visibles par les personnes des événements auxquels tu ' +
      'participes. Un événement privé n’est visible que par ses invités.',
  },
  {
    title: 'Tes droits',
    text:
      'Tu peux modifier ton profil, ton e-mail et ton mot de passe dans le Profil. ' +
      '« Supprimer mon compte » efface ton compte et tes photos.',
  },
];

export default function PrivacyScreen() {
  return (
    <Screen gap={16}>
      <Header title='Confidentialité' />
      <AppText variant='small'>
        myEvent est un projet de fin de formation (La Capsule) : l’application n’est pas
        publiée.
      </AppText>
      {SECTIONS.map((section) => (
        <Glass key={section.title} style={{ padding: 16 }}>
          <View style={{ gap: 6 }}>
            <AppText variant='cardTitle'>{section.title}</AppText>
            <AppText variant='body'>{section.text}</AppText>
          </View>
        </Glass>
      ))}
    </Screen>
  );
}
