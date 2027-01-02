import { physicalPad } from '../gamepad/PhysicalPad.js';
import { PAD_BUTTONS, SCHEMES } from '../gamepad/layout.js';

const NAMES = { lb: 'LB or LT', rb: 'RB', rt: 'RT', a: 'A', b: 'B', x: 'X', y: 'Y', up: 'D-pad up', down: 'D-pad down', left: 'D-pad left', right: 'D-pad right' };

const line = (className, text) => {
  const node = document.createElement('p');
  node.className = className;
  node.textContent = text;
  return node;
};

/**
 * Says whether a gamepad is connected, how to connect one and, for one kind of
 * game, what its buttons do. Keeps itself up to date until `stop()`.
 */
export function padHelp(parent, scheme) {
  const draw = () => {
    if (!physicalPad.connected) {
      parent.replaceChildren(line('pad-name is-off', 'No controller connected'), line('pad-note', "Connect it with USB or in your phone's Bluetooth settings, then press any button on it."));
      return;
    }
    parent.replaceChildren(line('pad-name', `Connected: ${physicalPad.name}`));
    if (!scheme) {
      parent.append(line('pad-note', 'D-pad moves, A chooses, B goes back, LB and RB change tab, and the right stick changes room.'));
      return;
    }
    const words = SCHEMES[scheme];
    // Buttons that do the same thing share one line, such as RB and RT.
    const buttons = new Map();
    for (const key of [...PAD_BUTTONS.map((button) => button.key), 'rt']) {
      const [action, word] = words[key] ?? words.rb;
      const names = buttons.get(action)?.names ?? [];
      buttons.set(action, { word, names: [...names, NAMES[key]] });
    }
    const jobs = [['Left stick', words.leftStick], ['Right stick', words.rightStick], ...[...buttons.values()].map(({ names, word }) => [names.join(' or '), word]), ['Start', 'Pause'], ['View', 'Join request']];
    const list = document.createElement('dl');
    list.className = 'pad-jobs';
    for (const [button, job] of jobs) {
      const row = document.createElement('div');
      row.append(Object.assign(document.createElement('dt'), { textContent: button }), Object.assign(document.createElement('dd'), { textContent: job }));
      list.append(row);
    }
    parent.append(list);
  };
  draw();
  physicalPad.addEventListener('change', draw);
  return { stop: () => physicalPad.removeEventListener('change', draw) };
}
