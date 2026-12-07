import { createSlice } from "@reduxjs/toolkit";

// État de l'application (séparé du user : une déconnexion ne remet pas l'onboarding)
export type AppState = {
  value: {
    onboardingDone: boolean;
  };
};

const initialState: AppState = {
  value: { onboardingDone: false },
};

export const appSlice = createSlice({
  name: "app",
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
  },
});

export const { finishOnboarding, resetOnboarding } = appSlice.actions;
export default appSlice.reducer;
