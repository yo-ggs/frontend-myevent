import { useEffect, useState } from 'react';
import { View } from 'react-native';
import OnboardingSlide from '../../components/OnboardingSlide';
import MicButton from '../../components/event/MicButton';
import { AiHighlight, AppText, Icon, Prune, RotatingBorder } from '../../components/ui';
import { colors, radius } from '../../styles/theme';

// Champs du faux formulaire : vides au départ, puis remplis par l'organisateur IA
const FIELDS = [
  { icon: 'edit', empty: 'Nom de l’event…', text: 'Anniversaire de Lou' },
  { icon: 'calendar', empty: 'Date', text: 'Samedi 14 juin · 20:00' },
  { icon: 'pin', empty: 'Lieu', text: 'Lyon' },
] as const;

// Ce que l'utilisateur dit, affiché mot à mot
const WORDS = 'L’anniversaire de Lou, samedi à 20 h à Lyon'.split(' ');

// Déroulé de l'animation, étape par étape (durée de chaque étape en ms), puis il recommence :
// écoute · un mot à la fois · l'IA réfléchit · un champ à la fois · « C'est prêt ! »
export const STEPS = [900, ...WORDS.map(() => 230), 900, ...FIELDS.map(() => 650), 2200];
const FIRST_FIELD_STEP = WORDS.length + 2; // étape où le 1er champ se remplit

// Un champ du faux formulaire : vide (texte gris), ou rempli par l'IA (bordure rose + vague)
function DemoField({
  icon,
  empty,
  text,
  filled,
}: {
  icon: (typeof FIELDS)[number]['icon'];
  empty: string;
  text: string;
  filled: boolean;
}) {
  return (
    // La vague passe une fois, au moment où le champ se remplit
    <AiHighlight on={filled} waveKey={filled ? 1 : 0} rounded={10}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          height: 30,
          paddingHorizontal: 10,
          borderRadius: 10,
          backgroundColor: '#F3ECF4',
        }}
      >
        <Icon name={icon} size={11} color={colors.textSecondary} />
        <AppText
          variant='small'
          style={{ fontSize: 11, lineHeight: 14, color: filled ? colors.text : colors.textMuted }}
        >
          {filled ? text : empty}
        </AppText>
      </View>
    </AiHighlight>
  );
}

// Page 1 · Créer avec l'IA : une animation en boucle, comme le vrai formulaire de création.
// On parle (la phrase s'écrit mot à mot), puis les champs se remplissent un par un.
export default function OnBoardingIA({ width }: { width: number }) {
  // Étape de l'animation en cours (voir STEPS) ; elle avance toute seule et repart à 0
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => setStep((step + 1) % STEPS.length), STEPS[step]);
    return () => clearTimeout(timer);
  }, [step]);

  const wordsShown = Math.min(step, WORDS.length); // mots déjà « dits »
  const listening = step <= WORDS.length; // micro allumé tant qu'on parle
  const fieldsFilled = Math.max(0, step - FIRST_FIELD_STEP + 1); // champs déjà remplis
  const ready = step === STEPS.length - 1;
  const panelText = ready
    ? 'C’est prêt !'
    : wordsShown === 0
      ? 'Décris-nous ton event !'
      : '« ' + WORDS.slice(0, wordsShown).join(' ') + (wordsShown === WORDS.length ? ' »' : '');

  return (
    <OnboardingSlide
      width={width}
      kicker='01 / Créer avec l’IA'
      title='Dis-le. C’est créé.'
      text='Décris ton event à voix haute : l’organisateur IA remplit le nom, la date et le lieu pour toi.'
      visual={
        // pointerEvents none : rien n'est touchable, le glissement du doigt va à l'onboarding
        <View pointerEvents='none' style={{ flex: 1 }}>
          <Prune rounded={radius.xl} style={{ flex: 1, alignItems: 'center', paddingTop: 24 }}>
            {/* Faux écran de création : il dépasse en bas, coupé par l'arrondi du cadre */}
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
              {FIELDS.map((field, i) => (
                <DemoField key={field.text} {...field} filled={i < fieldsFilled} />
              ))}

              {/* Panneau de l'organisateur IA : bordure qui tourne, phrase dite, micro */}
              <RotatingBorder
                rounded={16}
                innerStyle={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  padding: 8,
                  backgroundColor: colors.white,
                }}
              >
                <AppText
                  variant='small'
                  style={{
                    flex: 1,
                    fontSize: 11,
                    lineHeight: 14,
                    minHeight: 42, // 3 lignes : le panneau ne change pas de taille pendant la phrase
                    textAlignVertical: 'center',
                    color: wordsShown === 0 && !ready ? colors.textSecondary : colors.text,
                  }}
                >
                  {panelText}
                </AppText>
                {/* Le vrai bouton micro, réduit (64 px → 45 px) : allumé pendant qu'on parle */}
                <View style={{ transform: [{ scale: 0.7 }], margin: -10 }}>
                  <MicButton on={listening} onPress={() => {}} />
                </View>
              </RotatingBorder>
            </View>
          </Prune>
        </View>
      }
    />
  );
}
