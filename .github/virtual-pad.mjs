// A simulated Xbox 360 controller, created inside Android with its own test tool.
import { spawn } from 'node:child_process';

const KEY = { a: 304, b: 305, x: 307, y: 308, lb: 310, rb: 311, view: 314, start: 315 };
const HAT = { up: [17, -1], down: [17, 1], left: [16, -1], right: [16, 1] };
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

export function plugIn() {
  const shell = spawn('adb', ['shell', 'uinput', '-'], { stdio: ['pipe', 'inherit', 'inherit'] });
  const send = (command) => shell.stdin.write(`${JSON.stringify({ id: 1, ...command })}\n`);
  const axis = (code, minimum, maximum) => ({ code, info: { value: 0, minimum, maximum, fuzz: 0, flat: 0, resolution: 0 } });
  send({
    command: 'register',
    name: 'Microsoft X-Box 360 pad',
    vid: 0x045e,
    pid: 0x028e,
    bus: 'usb',
    // 100: kinds of events, 101: buttons, 103: sticks, triggers and d-pad.
    configuration: [
      { type: 100, data: [1, 3] },
      { type: 101, data: [...Object.values(KEY), 316, 317, 318] },
      { type: 103, data: [0, 1, 2, 3, 4, 5, 16, 17] },
    ],
    abs_info: [0, 1, 3, 4].map((code) => axis(code, -32768, 32767))
      .concat([2, 5].map((code) => axis(code, 0, 255)), [16, 17].map((code) => axis(code, -1, 1))),
  });
  const events = (...list) => send({ command: 'inject', events: [...list.flat(), 0, 0, 0] });
  const full = (value) => Math.round(value * 32767);
  return {
    async press(key) {
      const [type, code, value] = HAT[key] ? [3, ...HAT[key]] : [1, KEY[key], 1];
      events([type, code, value]);
      // Long enough for the slow virtual phone to draw a frame in between.
      await wait(1500);
      events([type, code, 0]);
      await wait(1000);
    },
    stick: (x, y) => events([3, 0, full(x)], [3, 1, full(y)]),
    look: (x, y) => events([3, 3, full(x)], [3, 4, full(y)]),
    trigger: (key, value) => events([3, key === 'lt' ? 2 : 5, Math.round(value * 255)]),
    unplug: () => new Promise((resolve) => {
      shell.once('exit', resolve);
      shell.stdin.end();
    }),
  };
}
