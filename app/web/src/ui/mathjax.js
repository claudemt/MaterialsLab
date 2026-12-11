
let readyPromise = null;
let scheduling = false;
const pending = new Set();

function mathJaxReady() {
  if (readyPromise) return readyPromise;
  readyPromise = new Promise(resolve => {
    let attempts = 0;
    const poll = () => {
      if (window.MathJax?.startup?.promise) {
        window.MathJax.startup.promise.then(resolve, resolve);
      } else if (window.MathJax?.typesetPromise) {
        resolve();
      } else if (++attempts < 100) {
        setTimeout(poll, 100);
      } else {
        console.warn('MathJax not ready; TeX source preserved.');
        resolve();
      }
    };
    poll();
  });
  return readyPromise;
}

let serial = Promise.resolve();
export function typesetMath(nodes) {
  for (const node of nodes ?? []) if (node?.isConnected) pending.add(node);
  if (!pending.size || scheduling) return;
  scheduling = true;
  requestAnimationFrame(() => {
    scheduling = false;
    const roots = [...pending].filter(node => node.isConnected);
    pending.clear();
    if (!roots.length) return;
    serial = serial.then(mathJaxReady).then(() => {
      if (!window.MathJax?.typesetPromise) return;
      return window.MathJax.typesetPromise(roots.filter(node => node.isConnected));
    }).catch(err => console.warn('MathJax typeset error:', err));
  });
}
