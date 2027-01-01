// Drives the app inside the emulator's WebView with three real touch points.
import { execSync } from 'node:child_process';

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
await evaluate("document.querySelector('[data-play=controller-test]').click()");
say('opened the controller test');
let ready = false;
for (let i = 0; i < 120 && !ready; i += 1) {
  await wait(1000);
  ready = await evaluate("innerWidth > innerHeight && !!document.querySelector('.gp-fire') && !document.querySelector('.game-message') && /FPS/.test(document.querySelector('.checks-numbers')?.textContent ?? '')");
}
if (!ready) throw new Error(`The controller test did not open: ${await evaluate('innerWidth + "x" + innerHeight + " " + document.body.innerText')}`);

say('the game is running');
const spots = await evaluate(`(() => {
  const fire = document.querySelector('.gp-fire').getBoundingClientRect();
  return { stick: [innerWidth * 0.15, innerHeight * 0.75], look: [innerWidth * 0.6, innerHeight * 0.65], fire: [fire.x + fire.width / 2, fire.y + fire.height / 2] };
})()`);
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
execSync('adb exec-out screencap -p > shots/2-three-fingers.png');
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
socket.close();
