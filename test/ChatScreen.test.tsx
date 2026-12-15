import { configureStore } from '@reduxjs/toolkit';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';
import { Provider } from 'react-redux';
import { DeviceEventEmitter } from 'react-native';

import user from '../reducers/user';
import ChatScreen from '../screens/event/ChatScreen';
import { uploadPhoto } from '../utils/uploadPhoto';

jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    ...jest.requireActual('@react-navigation/native'),
    useNavigation: () => ({ goBack: jest.fn(), navigate: jest.fn() }),
    useRoute: () => ({ params: { eventId: 'event-1' } }),
    useFocusEffect: (callback: () => void) => React.useEffect(callback, [callback]),
  };
});
jest.mock('../components/TabBar', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return { StaticTabBar: () => React.createElement(Text, null, 'Barre de navigation') };
});
jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));
jest.mock('../utils/uploadPhoto', () => ({ uploadPhoto: jest.fn() }));

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

test('affiche la conversation, charge la page précédente et envoie un texte avec une photo', async () => {
  const date = '2026-12-14T08:30:00Z';
  const sender = { _id: 'guest', firstname: 'Lou', lastname: 'Martin' };
  const upload = { url: 'https://example.test/chat.jpg', publicId: 'myevent/messages/photo' };
  jest.mocked(uploadPhoto).mockResolvedValue(upload);
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({
    canceled: false,
    assets: [{ uri: 'file:///photo.jpg', width: 100, height: 100 }],
  });

  const fetchMock = jest.spyOn(globalThis, 'fetch').mockImplementation(async (input, options) => {
    const url = String(input);
    let response: object = { result: true };

    if (options?.method === 'POST') {
      const body = JSON.parse(String(options.body));
      expect(body).toEqual({ content: 'Voici la photo', attachment: upload });
      response = {
        result: true,
        message: { ...body, _id: 'sent', createdAt: date, sender: { _id: 'me' } },
      };
    } else if (url.endsWith('?before=latest')) {
      response = {
        result: true,
        messages: [{ _id: 'older', content: 'Premier message', sender, createdAt: '2026-12-14T08:00:00Z' }],
        nextCursor: null,
      };
    } else if (url.endsWith('/messages')) {
      response = {
        result: true,
        messages: [{ _id: 'latest', content: 'Salut MyEvent', sender, createdAt: date }],
        nextCursor: 'latest',
      };
    } else if (url.endsWith('/events/event-1')) {
      response = { result: true, event: { title: 'Rooftop' }, participantsCount: 2 };
    }

    return { ok: true, json: async () => response } as Response;
  });
  const store = configureStore({
    reducer: { user },
    preloadedState: {
      user: {
        value: {
          token: 'token',
          email: 'me@example.test',
          photos: [],
          profile: { id: 'me', firstname: 'Sam', lastname: 'Test', email: 'me@example.test' },
        },
      },
    },
  });
  await render(<Provider store={store}><ChatScreen /></Provider>);

  expect(await screen.findByText('Rooftop')).toBeOnTheScreen();
  // Pas de barre d'onglets dans une conversation, clavier ouvert ou fermé
  expect(screen.queryByText('Barre de navigation')).toBeNull();
  const keyboardEvent = { endCoordinates: { screenY: 400, height: 300 }, duration: 0 };
  await act(() => { DeviceEventEmitter.emit('keyboardDidShow', keyboardEvent); });
  expect(screen.queryByText('Barre de navigation')).toBeNull();
  expect(screen.getByLabelText('Écrire un message')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Envoyer' })).toBeOnTheScreen();
  await act(() => { DeviceEventEmitter.emit('keyboardDidHide', keyboardEvent); });
  expect(screen.queryByText('Barre de navigation')).toBeNull();
  expect(await screen.findByText('Salut MyEvent')).toBeOnTheScreen();
  expect(screen.getByText('Lou Martin')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Charger les anciens messages' }));
  expect(await screen.findByText('Premier message')).toBeOnTheScreen();

  await fireEvent.press(screen.getByLabelText('Ajouter une photo'));
  expect(await screen.findByLabelText('Photo sélectionnée')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Écrire un message'), 'Voici la photo');
  await fireEvent.press(screen.getByRole('button', { name: 'Envoyer' }));
  expect(await screen.findByText('Voici la photo')).toBeOnTheScreen();
  expect(screen.getByLabelText('Écrire un message')).toHaveProp('value', '');
  const time = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(new Date(date));
  expect(screen.getAllByText(time)).toHaveLength(2);
  await fireEvent.press(screen.getByRole('button', { name: 'Agrandir la photo' }));
  expect(await screen.findByText('1/1')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Fermer la photo' }));
  expect(screen.queryByRole('button', { name: 'Fermer la photo' })).toBeNull();
  expect(uploadPhoto).toHaveBeenCalledWith('file:///photo.jpg', 'messages', 'token');
  expect(fetchMock).toHaveBeenCalledWith(
    'http://backend.test/events/event-1/messages',
    expect.objectContaining({ method: 'POST' }),
  );
});
