import { createSlice, PayloadAction } from '@reduxjs/toolkit';

// État de l'application (séparé du user : une déconnexion ne remet pas l'onboarding)
export type AppState = {
  value: {
    onboardingDone: boolean;
    pendingInviteToken: string | null; // lien d'invitation ouvert sans être connecté
    // Écrans dont les bulles d'aide ont été vues (première utilisation).
    // Facultatif : absent de l'état déjà sauvegardé sur les téléphones avant cet ajout.
    tipsSeen?: string[];
  };
};

const initialState: AppState = {
  value: { onboardingDone: false, pendingInviteToken: null, tipsSeen: [] },
};

export const appSlice = createSlice({
  name: 'app',
  initialState,
  reducers: {
    // Appelée à la fin de l'onboarding (Passer ou Commencer)
    finishOnboarding: (state) => {
      state.value.onboardingDone = true;
    },
    // Pour le développement : revoir l'onboarding au prochain lancement
    resetOnboarding: (state) => {
      state.value.onboardingDone = false;
    },
    // Lien ouvert sans compte : on garde le token jusqu'à la connexion
    setPendingInvite: (state, action: PayloadAction<string>) => {
      state.value.pendingInviteToken = action.payload;
    },
    clearPendingInvite: (state) => {
      state.value.pendingInviteToken = null;
    },
    // Bulles d'aide d'un écran vues (C'est compris ou Passer) : elles ne reviennent plus
    markTipsSeen: (state, action: PayloadAction<string>) => {
      const seen = state.value.tipsSeen ?? [];
      if (!seen.includes(action.payload)) state.value.tipsSeen = [...seen, action.payload];
    },
    // Revoir toutes les bulles d'aide
    resetTips: (state) => {
      state.value.tipsSeen = [];
    },
  },
});

export const {
  finishOnboarding,
  resetOnboarding,
  setPendingInvite,
  clearPendingInvite,
  markTipsSeen,
  resetTips,
} = appSlice.actions;
export default appSlice.reducer;
