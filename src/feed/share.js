import { Share } from '@capacitor/share';
import { toast } from './Sheet.js';

/** Opens the phone's share sheet. Room links need the server, so there is none yet. */
export async function shareRoom(room) {
  const text = `I'm trying MorphPad, a live gaming app. This is a preview of ${room.game}.`;
  try {
    await Share.share({ title: 'MorphPad', text, dialogTitle: 'Share this room' });
  } catch (error) {
    // Closing the sheet without choosing an app also lands here.
    if (!/cancel|abort/i.test(`${error?.name} ${error?.message}`)) toast('Sharing is not available here');
  }
}
