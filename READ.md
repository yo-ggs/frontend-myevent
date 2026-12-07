Inititalisation du frontend :

A été fait :

- yarn create expo-app <u>**my-app**</u> --template blank (Le projet “myapp” est maintenant généré.)
- yarn start

Installation modules principaux

- yarn add @react-navigation/native@6
- npx expo install react-native-screens react-native-safe-area-context

---

Stack navigation

- yarn add @react-navigation/native-stack@6

---

Tab navigation

- yarn add @react-navigation/bottom-tabs@6

## fontawesome

yarn add @fortawesome/react-fontawesome @fortawesome/fontawesome-svg-core @fortawesome/free-solid-svg-icons

## Initialisation Typescript

yarn create expo-app -t expo-template-blank-typeScript myapp

## initilisation React OAuth2 | Google

- Installer le module OAuth2
  yarn add @react-oauth/google@latest

- Installer le module JWT (Une petite bibliothèque utilitaire qui sert à décoder les jetons de sécurité JWT)
  yarn add jwt-decode

## initialisation redux et redux persist

yarn add react-redux @reduxjs/toolkit
yarn add redux-persist
