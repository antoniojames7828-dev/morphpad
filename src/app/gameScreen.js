import { Capacitor, registerPlugin } from '@capacitor/core';

/** Our own small Android plugin: see android/.../GameScreenPlugin.java. */
const GameScreen = registerPlugin('GameScreen');

export async function enterGameScreen(orientation) {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await GameScreen.enter({ orientation });
  } catch (error) {
    console.error('Could not switch to full screen', error);
  }
}

export async function leaveGameScreen() {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await GameScreen.leave();
  } catch (error) {
    console.error('Could not leave full screen', error);
  }
}
