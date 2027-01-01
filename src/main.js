import './app/app.css';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Shell } from './app/Shell.js';

const shell = new Shell(document.getElementById('app'));

if (Capacitor.isNativePlatform()) {
  App.addListener('backButton', () => { if (!shell.back()) App.minimizeApp(); });
}
