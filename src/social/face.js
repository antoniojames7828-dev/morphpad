/** A round photo, or the first letter for people without one. */
export function face(person, className = '') {
  const node = document.createElement('span');
  node.className = `face ${className}`.trim();
  node.setAttribute('aria-hidden', 'true');
  if (person.photo) {
    const image = document.createElement('img');
    image.src = person.photo;
    image.alt = '';
    image.draggable = false;
    node.append(image);
  } else {
    node.textContent = firstLetter(person.name);
    node.style.background = person.color;
  }
  return node;
}

export function firstLetter(name) {
  return ([...name.trim()][0] ?? '?').toUpperCase();
}
