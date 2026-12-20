export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

export function setHidden(selectorOrNode, hidden) {
  const node = typeof selectorOrNode === 'string' ? $(selectorOrNode) : selectorOrNode;
  node?.classList.toggle('hidden', Boolean(hidden));
}
