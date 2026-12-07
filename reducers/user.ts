import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export type UserState = {
  value: {
    token: string | null;
    email: string | null;
    firstname: string | null;
    lastname: string | null;
    onboardingDone: boolean;
    photos: string[];
  };
};

const initialState: UserState = {
  value: {
    token: null,
    email: null,
    firstname: null,
    lastname: null,
    onboardingDone: false,
    photos: [],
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
      state.value.photos = state.value.photos.filter(
        (data) => data !== action.payload,
      );
    },
    login: (
      state,
      action: PayloadAction<{
        token: string;
        email: string;
        firstname: string;
        lastname: string;
        onboardingDone: boolean;
      }>,
    ) => {
      state.value.token = action.payload.token;
      state.value.email = action.payload.email;
      state.value.firstname = action.payload.firstname;
      state.value.lastname = action.payload.lastname;
      state.value.onboardingDone = action.payload.onboardingDone;
    },
    logout: (state) => {
      state.value = initialState.value;
    },
  },
});

export const { login, logout, updateEmail, addPhoto, removePhoto } =
  userSlice.actions;
export default userSlice.reducer;
