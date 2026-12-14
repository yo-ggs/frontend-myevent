import { createSlice, PayloadAction } from '@reduxjs/toolkit';

// État de l'application (séparé du user : une déconnexion ne remet pas l'onboarding)
export type AppState = {
  value: {
    onboardingDone: boolean;
    pendingInviteToken: string | null; // lien d'invitation ouvert sans être connecté
  };
};

const initialState: AppState = {
  value: { onboardingDone: false, pendingInviteToken: null },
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
  },
});

export const { finishOnboarding, resetOnboarding, setPendingInvite, clearPendingInvite } =
  appSlice.actions;
export default appSlice.reducer;
