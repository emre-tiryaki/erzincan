import Constants from 'expo-constants';
import { setApiBase } from './shared.ts';

// On a phone, localhost is the phone itself. By default use the dev machine that serves the bundle
// (Expo's hostUri) on the backend port; EXPO_PUBLIC_API_URL overrides it.
const host = Constants.expoConfig?.hostUri?.split(':')[0];
export const apiBase = process.env.EXPO_PUBLIC_API_URL ?? `http://${host ?? 'localhost'}:3000`;

setApiBase(apiBase);
