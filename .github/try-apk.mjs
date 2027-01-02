// Drives the app inside the emulator's WebView with three real touch points.
import { execSync } from 'node:child_process';
import { plugIn } from './virtual-pad.mjs';

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
const [page] = (await (await fetch('http://127.0.0.1:9222/json')).json()).filter((entry) => entry.type === 'page');
const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
let id = 0;
const waiting = new Map();
socket.onmessage = ({ data }) => {
  const reply = JSON.parse(data);
  waiting.get(reply.id)?.(reply);
  waiting.delete(reply.id);
};
const send = (method, params = {}) => new Promise((resolve, reject) => {
  id += 1;
  const timer = setTimeout(() => reject(new Error(`${method} got no answer`)), 240000);
  waiting.set(id, (reply) => { clearTimeout(timer); if (reply.error) reject(new Error(reply.error.message)); else resolve(reply.result); });
  socket.send(JSON.stringify({ id, method, params }));
});
const evaluate = async (expression) => {
  const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
};

const began = Date.now();
const say = (text) => console.log(`${Math.round((Date.now() - began) / 1000)}s ${text}`);
const until = async (what, expression, seconds = 240) => {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    if (await evaluate(expression)) {
      say(what);
      return;
    }
    await wait(1000);
  }
  throw new Error(`Gave up waiting: ${what}`);
};
const finger = (type, x, y) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ id: 1, x, y }] });
const middle = (selector) => evaluate(`(() => { const box = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return [box.x + box.width / 2, box.y + box.height / 2]; })()`);
const tap = async (selector) => {
  const place = await middle(selector);
  await finger('touchStart', ...place);
  await finger('touchEnd');
};

await until('the feed shows live 3D', "!!document.querySelector('.room canvas.is-live')");
execSync('adb exec-out screencap -p > shots/1-home.png');
await tap('.room-say');
await wait(4000);
const keyboard = /mInputShown=true/.test(execSync('adb shell dumpsys input_method').toString());
const bar = await evaluate("({ bottom: document.querySelector('.composer-bar').getBoundingClientRect().bottom, page: innerHeight, screen: screen.height })");
execSync('adb exec-out screencap -p > shots/2-keyboard.png');
say(`typing bar: ${JSON.stringify({ keyboard, ...bar })}`);
if (keyboard && (bar.bottom > bar.page + 1 || bar.page > bar.screen * 0.85)) throw new Error('The keyboard covers the typing bar');
await send('Input.insertText', { text: 'hello' });
await tap('.composer-bar button');
await until('my message is in the chat', "!!document.querySelector('.chat-line.is-own')", 30);
await wait(3000);
// Android's own swipe, in real screen pixels. Long and slow, because without a
// graphics chip this phone notices only two or three points of a quick one.
say(`before the swipe: ${JSON.stringify(await evaluate("({ page: innerHeight, room: document.querySelector('.room').offsetHeight, at: document.querySelector('.feed-rooms').scrollTop })"))}`);
// It sometimes misses a whole swipe, so try up to three times and say how many it took.
const room = () => evaluate("Math.round(document.querySelector('.feed-rooms').scrollTop / document.querySelector('.room').offsetHeight)");
let swipes = 0;
while (swipes < 3 && await room() === 0) {
  swipes += 1;
  execSync('adb shell input swipe 300 1150 300 150 900');
  for (let second = 0; second < 15 && await room() === 0; second += 1) await wait(1000);
}
say(`swipes needed: ${swipes}`);
say(`on top: ${execSync('adb shell dumpsys window | grep mCurrentFocus').toString().trim()}`);
await until('swiped to the second room', "Math.round(document.querySelector('.feed-rooms').scrollTop / document.querySelector('.room').offsetHeight) === 1", 60);
await until('the second room is live', "!!document.querySelectorAll('.room')[1].querySelector('canvas.is-live')");
execSync('adb exec-out screencap -p > shots/3-second-room.png');
// The phone's height changes in the middle of a swipe, as when its bars slide
// away. The feed must still finish the swipe.
const before = await room();
await evaluate(`(() => {
  const rooms = document.querySelector('.feed-rooms');
  const feed = rooms.closest('.feed');
  const height = rooms.querySelector('.room').offsetHeight;
  const from = rooms.scrollTop;
  const shrink = () => {
    if (rooms.scrollTop - from < height * 0.3) return;
    rooms.removeEventListener('scroll', shrink);
    feed.style.height = (height - 17) + 'px';
  };
  rooms.addEventListener('scroll', shrink);
  rooms.scrollTo({ top: from + height, behavior: 'smooth' });
})()`);
await wait(6000);
const shrunk = await evaluate("document.querySelector('.feed').style.height !== ''");
const landed = await room();
await evaluate("document.querySelector('.feed').style.height = ''");
await wait(3000);
say(`height changed during a swipe (${shrunk}): room ${before + 1} to ${landed + 1}, then ${await room() + 1}`);
if (!shrunk || landed !== before + 1 || await room() !== landed) throw new Error('The feed jumped back during a swipe');
await tap('.tabs [data-tab=inbox]');
await until('the inbox is open', "document.querySelectorAll('.inbox-row').length === 8", 30);
await wait(1500);
execSync('adb exec-out screencap -p > shots/6-inbox.png');
await tap('.tabs [data-tab=games]');
await wait(1500);
await evaluate("document.querySelector('[data-play=controller-test]').click()");
say('opened the controller test');
let ready = false;
for (let i = 0; i < 120 && !ready; i += 1) {
  await wait(1000);
  ready = await evaluate("innerWidth > innerHeight && !!document.querySelector('[data-key=rb]') && !document.querySelector('.game-message') && /FPS/.test(document.querySelector('.checks-numbers')?.textContent ?? '')");
}
if (!ready) throw new Error(`The controller test did not open: ${await evaluate('innerWidth + "x" + innerHeight + " " + document.body.innerText')}`);

say('the game is running');
const spots = { stick: await middle('.gp-stick-left'), look: await middle('.gp-stick-right'), fire: await middle('[data-key=rb]') };
const points = (push, turn) => [
  { id: 1, x: spots.stick[0], y: spots.stick[1] - push },
  { id: 2, x: spots.look[0] + turn, y: spots.look[1] },
  { id: 3, x: spots.fire[0], y: spots.fire[1] },
];
const first = points(0, 0);
for (let count = 1; count <= 3; count += 1) await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: first.slice(0, count) });
// Keep the thumbs moving until the app has seen all three jobs at once.
let together = false;
for (let step = 1; step <= 400 && !together; step += 1) {
  await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(Math.min(40, step * 4), 60 * Math.sin(step / 6)) });
  await wait(40);
  if (step % 10 === 0) together = await evaluate("!!document.querySelector('.checks-together.is-done')");
}
say(together ? 'moved, looked and fired together' : 'did not manage all three together');
execSync('adb exec-out screencap -p > shots/4-three-fingers.png');
await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
await wait(500);
const result = await evaluate(`({
  done: [...document.querySelectorAll('.checks .is-done')].map((node) => node.textContent),
  numbers: document.querySelector('.checks-numbers').textContent,
  size: innerWidth + 'x' + innerHeight,
  native: Capacitor.isPluginAvailable('GameScreen'),
  webview: navigator.userAgent.match(/Chrome\\/[\\d.]+/)[0],
})`);
console.log(result);
if (!result.native) throw new Error('The full screen plugin is missing');
if (!result.done.includes('Move, look and fire together')) throw new Error('Moving, looking and firing together did not work');
await evaluate("document.querySelector('.gp-menu').click(), document.querySelector('[data-do=exit]').click()");
await wait(3000);
await evaluate("document.querySelector('[data-play=car-test]').click()");
await until('the car test is running', "innerWidth > innerHeight && !!document.querySelector('.car-speed') && !document.querySelector('.game-message') && document.querySelectorAll('.player').length === 9");
await until('a player asks to join', "!!document.querySelector('.bar-join.is-asking')");
await tap('.bar-join');
await wait(500);
await tap('.bar-answer.is-yes');
await until('the host let them in', "document.querySelectorAll('.player').length === 10", 30);
const gas = await middle('[data-key=a]');
await finger('touchStart', ...gas);
await until('the car drives', "Number(document.querySelector('.car-speed b').textContent) > 30", 120);
execSync('adb exec-out screencap -p > shots/7-car.png');
await finger('touchEnd');
// Tilt, through the phone's own motion sensor: turned 25 degrees clockwise.
await evaluate("document.querySelector('.gp-menu').click(), document.querySelector('.choice input[value=tilt]').click(), document.querySelector('[data-do=resume]').click()");
const wheel = () => evaluate("parseFloat(document.querySelector('.car-wheel u').style.left) || 50");
for (const [side, y, right] of [['right', 4.1, true], ['left', -4.1, false]]) {
  execSync(`adb emu sensor set acceleration 8.9:${y}:0`);
  await until(`tilting ${side} steers ${side}`, `(() => { const at = parseFloat(document.querySelector('.car-wheel u').style.left) || 50; return ${right ? 'at > 65' : 'at < 35'}; })()`, 60);
}
say(`screen angle ${await evaluate('screen.orientation.angle')}, wheel at ${await wheel()}%`);

// A simulated Xbox controller, connected to Android itself like a real one.
const pad = plugIn();
try {
  await wait(5000);
  say(`controllers in Android: ${execSync('adb shell dumpsys input').toString().split('\n').filter((line) => /X-Box|FocusedWindows|name=.*MainActivity.*focus/i.test(line)).slice(0, 6).map((line) => line.trim()).join(' | ')}`);
  let presses = 0;
  while (presses < 4 && !await evaluate("!!document.querySelector('.is-physical')")) {
    presses += 1;
    await pad.press('x');
  }
  say(`presses needed to wake the controller: ${presses}`);
  await until('Android and the app see the controller', "!!document.querySelector('.is-physical')", 60);
  const hidden = await evaluate("[...document.querySelectorAll('.gp-button, .gp-stick, .gp-zone')].every((node) => node.getBoundingClientRect().width === 0)");
  if (!hidden) throw new Error('Touch buttons are still there while a controller is connected');
  say('the touch buttons are hidden');
  // Earlier driving may have left the car against a wall: d-pad up resets it.
  await pad.press('up');
  pad.stick(0, 0);
  pad.trigger('rt', 1);
  await until('the right trigger drives', "Number(document.querySelector('.car-speed b').textContent) > 30", 120);
  for (const [side, x, test] of [['right', 1, 'at > 65'], ['left', -1, 'at < 35']]) {
    pad.stick(x, 0);
    await until(`the left stick steers ${side}`, `(() => { const at = parseFloat(document.querySelector('.car-wheel u').style.left) || 50; return ${test}; })()`, 60);
  }
  execSync('adb exec-out screencap -p > shots/8-controller-car.png');
  pad.stick(0, 0);
  pad.trigger('rt', 0);
  await pad.press('start');
  await until('Start pauses', "document.querySelector('.pause:not([hidden])')?.textContent.includes('Connected:') ?? false", 60);
  execSync('adb exec-out screencap -p > shots/9-controller-pause.png');
  await pad.press('b');
  await until('B goes back once, to the game', "document.querySelector('.pause').hidden", 60);
  await wait(2000);
  if (!await evaluate("document.querySelector('.pause').hidden && document.visibilityState === 'visible'")) throw new Error('B also worked as the back button of Android');
  await pad.press('start');
  await until('paused again', "!document.querySelector('.pause').hidden", 60);
  await pad.press('right');
  await pad.press('a');
  await until('d-pad and A leave the game', "!document.querySelector('.game')", 60);
  await wait(3000);
  await pad.press('b');
  await wait(1000);
  await pad.press('b');
  await wait(2000);
  if (!/morphpad/.test(execSync('adb shell dumpsys window').toString().match(/mCurrentFocus.*/)?.[0] ?? '')) throw new Error('B closed the app');
  await evaluate("document.querySelector('.tabs [data-tab=games]').click(), document.querySelector('[data-play=controller-test]').click()");
  await until('the shooter runs', "!!document.querySelector('.checks') && !document.querySelector('.game-message')");
  pad.stick(0, -1);
  pad.look(0.7, 0);
  pad.trigger('rt', 1);
  await until('controller: move, look and fire together', "!!document.querySelector('.checks-together.is-done')", 120);
  execSync('adb exec-out screencap -p > shots/10-controller-shooter.png');
} finally {
  await pad.unplug();
}
await until('the touch buttons are back after it disconnects', "!document.querySelector('.is-physical') && document.querySelector('.gp-button').getBoundingClientRect().width > 20", 60);

// Last Don: the harbour corner opens, fires, and closes again.
await evaluate("document.querySelector('.gp-menu').click(), document.querySelector('[data-do=exit]').click()");
await until('back at the games', "!document.querySelector('.game') && !!document.querySelector('[data-play=last-don]')", 60);
await evaluate("document.querySelector('[data-play=last-don]').click()");
await until('Last Don shows the soldiers', "!!document.querySelector('.operators [data-do=play]') && !document.querySelector('.game-message')", 300);
await wait(3000);
execSync('adb exec-out screencap -p > shots/11-last-don-soldiers.png');
await evaluate("document.querySelector('.operators [data-do=play]').click()");
await until('Last Don runs', "!document.querySelector('.operators') && !!document.querySelector('.gp-ammo b')?.textContent && !document.querySelector('.game-message') && /FPS/.test(document.querySelector('.bar-signal')?.textContent ?? '')", 240);
await wait(4000);
execSync('adb exec-out screencap -p > shots/12-last-don.png');
const trigger = await middle('[data-key=rb]');
const before30 = await evaluate("Number(document.querySelector('.gp-ammo b').textContent)");
await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ id: 1, x: trigger[0], y: trigger[1] }] });
await until('the rifle fires', `Number(document.querySelector('.gp-ammo b').textContent) < ${before30}`, 60);
await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
say(`Last Don: ${await evaluate("document.querySelector('.bar-signal').textContent")} on this virtual phone without a graphics chip`);
socket.close();
