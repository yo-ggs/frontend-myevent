// Jetons du UI kit myEvent (mode clair). Les noms reprennent les variables Figma.
export const colors = {
  page: '#F7F4F8',
  text: '#1C1022',
  textSecondary: '#5E5566',
  textMuted: '#8A8090',
  rose: '#FF3D8B',
  onRose: '#FFFFFF', // texte et icônes posés sur du rose : toujours blancs
  roseSoft: 'rgba(255,61,139,0.16)',
  roseLight: '#F8D7E7', // roseSoft posé sur le fond de page, opaque (pins de la carte)
  solid: '#1C1022',
  onSolid: '#FFFFFF',
  // bord du verre : liseré blanc translucide qui se fond dans le fond (plutôt qu'un trait sombre)
  glassBorder: 'rgba(255,255,255,0.7)',
  subtle: 'rgba(28,16,34,0.04)',
  divider: 'rgba(28,16,34,0.08)',
  prune: '#5A1F4E', // teinte du dégradé prune (pin sélectionné sur la carte)
  danger: '#FF4D4F', // bordure des champs obligatoires restés vides
  onPrune: '#FFFFFF',
  onPruneSecondary: 'rgba(255,255,255,0.78)',
  pruneCell: 'rgba(255,255,255,0.12)',
  white: '#FFFFFF',
};

// Dégradés (styles de couleur Figma)
export const gradients = {
  glass: ['rgba(255,61,139,0.12)', 'rgba(150,89,210,0.10)', 'rgba(255,170,120,0.14)'] as const,
  prune: ['#2A1338', '#5A1F4E', '#8E3B57'] as const,
  sunset: ['#7A68AA', '#C47EB0', '#F696AA', '#FFB296', '#78406E', '#2A1230'] as const,
};

export const radius = { s: 12, m: 16, l: 20, xl: 24, pill: 999 };
export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 24 };

// Polices : titres en Array, textes en Clash Display.
// En attendant les fichiers Array / Clash Display, on utilise Doto et Space Grotesk (voir src/theme/fonts.ts).
export const fonts = {
  title: 'Title',
  body: 'Body',
  bodyMedium: 'BodyMedium',
};

export const type = {
  titleXL: {
    fontFamily: fonts.title,
    fontSize: 34,
    lineHeight: 36,
    color: colors.text,
  },
  titleL: {
    fontFamily: fonts.title,
    fontSize: 28,
    lineHeight: 30,
    color: colors.text,
  },
  titleM: {
    fontFamily: fonts.title,
    fontSize: 22,
    lineHeight: 24,
    color: colors.text,
  },
  number: { fontFamily: fonts.title, fontSize: 30, lineHeight: 32 },
  cardTitle: {
    fontFamily: fonts.bodyMedium,
    fontSize: 16,
    lineHeight: 20,
    color: colors.text,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 21,
    color: colors.text,
  },
  button: { fontFamily: fonts.bodyMedium, fontSize: 15, lineHeight: 18 },
  small: {
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: colors.text,
  },
  label: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    lineHeight: 15,
    letterSpacing: 1,
    textTransform: 'uppercase' as const,
    color: colors.textSecondary,
  },
  micro: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    lineHeight: 14,
    color: colors.textSecondary,
  },
};

// Effet néon léger pour les titres : un petit halo rose autour des lettres
export const neon = {
  color: colors.rose,
  textShadowColor: colors.rose,
  textShadowOffset: { width: 0, height: 0 },
  textShadowRadius: 3,
};

export const TAB_BAR_SPACE = 104; // espace à laisser en bas des écrans à onglets
export const COVER_RATIO = 7 / 5; // format de la photo de couverture (création + page de l'event)
