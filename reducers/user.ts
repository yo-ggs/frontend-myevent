import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

type UserProfile = {
  id: string;
  firstname: string;
  lastname: string;
  email: string;
  avatar: {
    url: string;
    publicId: string;
  };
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
  name: "user",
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
        (photo) => photo !== action.payload,
      );
    },
    saveSession: (
      state,
      action: PayloadAction<{ user: UserProfile; token: string }>,
    ) => {
      const { user, token } = action.payload;
      state.value.profile = user;
      state.value.email = user.email;
      state.value.token = token;
    },
  },
});

export const { updateEmail, addPhoto, removePhoto, saveSession } =
  userSlice.actions;

export default userSlice.reducer;