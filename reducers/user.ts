import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

type UserProfile = {
  id: string;
  firstname: string;
  lastname: string;
  email: string;
  avatar?: {
    url: string;
    publicId: string;
  };
  onboardingDone?: boolean; // renvoyé par /users/signin : onboarding ou Accueil
};

export type UserState = {
  value: {
    email: string | null;
    photos: string[];
    profile: UserProfile | null;
    token: string | null;
  };
};

const initialState: UserState = {
  value: {
    email: null,
    photos: [],
    profile: null,
    token: null,
  },
};

export const userSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {
    updateEmail: (state, action: PayloadAction<string>) => {
      state.value.email = action.payload;
    },
    addPhoto: (state, action: PayloadAction<string>) => {
      state.value.photos.push(action.payload);
    },
    removePhoto: (state, action: PayloadAction<string>) => {
      state.value.photos = state.value.photos.filter((photo) => photo !== action.payload);
    },
    // Après une inscription (signup) ou une connexion (signin) : même format de réponse
    saveSession: (state, action: PayloadAction<{ user: UserProfile; token: string }>) => {
      const { user, token } = action.payload;
      state.value.profile = user;
      state.value.email = user.email;
      state.value.token = token;
    },
    // Après une modification du profil : remplace les champs reçus, garde les autres
    updateProfile: (state, action: PayloadAction<Partial<UserProfile>>) => {
      if (state.value.profile) {
        state.value.profile = { ...state.value.profile, ...action.payload };
      }
    },
    // Déconnexion : on efface tout (redux-persist enregistre aussitôt l'état vide)
    logout: (state) => {
      state.value = initialState.value;
    },
  },
});

export const { updateEmail, addPhoto, removePhoto, saveSession, updateProfile, logout } =
  userSlice.actions;

export default userSlice.reducer;
