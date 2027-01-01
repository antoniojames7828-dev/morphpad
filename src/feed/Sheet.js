import { face } from '../social/face.js';

/** A panel that slides up from the bottom. Only one is open at a time. */
let open = null;

/** @param {{title:string, text?:string, actions:Array<{label:string, quiet?:boolean, danger?:boolean, run?:Function}>,
 *   people?:Array<{person:object, done:boolean, run:Function}>}} options */
export function showSheet({ title, text = '', people = [], actions }) {
  closeSheet();
  const before = document.activeElement;
  const element = document.createElement('div');
  element.className = 'sheet';
  const card = document.createElement('div');
  card.className = 'sheet-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-label', title);
  const heading = document.createElement('h2');
  heading.textContent = title;
  card.append(heading);
  if (text) {
    const body = document.createElement('p');
    body.textContent = text;
    card.append(body);
  }
  if (people.length) {
    const list = document.createElement('div');
    list.className = 'sheet-people';
    for (const { person, done, run } of people) {
      const button = document.createElement('button');
      const note = document.createElement('small');
      const show = (sent) => { note.textContent = sent ? 'Invited' : 'Invite'; button.disabled = sent; };
      const name = document.createElement('span');
      name.textContent = person.name.split(' ')[0];
      button.append(face(person), name, note);
      button.addEventListener('click', () => { run(); show(true); });
      show(done);
      list.append(button);
    }
    card.append(list);
  }
  for (const action of actions) {
    const button = document.createElement('button');
    button.className = `button${action.quiet ? ' button-quiet' : ''}${action.danger ? ' button-danger' : ''}`;
    button.textContent = action.label;
    button.addEventListener('click', () => { closeSheet(); action.run?.(); });
    card.append(button);
  }
  element.append(card);
  // Lifting the finger that opened the sheet must not press what appeared
  // under it. Only a fresh touch counts (or a keyboard or screen reader).
  let touched = false;
  element.addEventListener('pointerdown', () => { touched = true; }, { capture: true });
  element.addEventListener('click', (event) => { if (!touched && event.detail !== 0) event.stopPropagation(); }, { capture: true });
  element.addEventListener('click', (event) => { if (event.target === element) closeSheet(); });
  document.body.append(element);
  open = { element, before };
  card.querySelector('button').focus({ preventScroll: true });
}

/** @returns {boolean} whether there was one to close */
export function closeSheet() {
  if (!open) return false;
  open.element.remove();
  open.before?.focus?.({ preventScroll: true });
  open = null;
  return true;
}

let toastTimer;

/** A short line of feedback that goes away by itself. */
export function toast(text) {
  let node = document.querySelector('.toast');
  if (!node) {
    node = document.createElement('div');
    node.className = 'toast';
    node.setAttribute('role', 'status');
    document.body.append(node);
  }
  node.textContent = text;
  node.classList.add('is-shown');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('is-shown'), 2800);
}
