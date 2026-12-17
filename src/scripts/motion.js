// One motion controller for the document, shared by every page script.
import { createMotion } from 'miguel-personal-style/motion';
export const motion = createMotion();
window.addEventListener('pagehide', event => { if (!event.persisted) motion.destroy(); });

/** Native dialogs open and close through the kit's motion; their close forms and backdrop work as before. */
const dialogs = new Map();
export function bindDialogs(root = document) {
  for (const dialog of root.querySelectorAll('dialog')) {
    if (dialogs.has(dialog)) continue;
    const controller = motion.bindDialog(dialog);
    dialogs.set(dialog, controller);
    dialog.querySelectorAll('form[method="dialog"]').forEach(form => form.addEventListener('submit', event => { event.preventDefault(); controller.close(); }));
    dialog.addEventListener('click', event => { if (event.target === dialog) controller.close(); });
  }
}
export const openDialog = dialog => dialogs.get(dialog)?.open();
export const closeDialog = dialog => dialogs.get(dialog)?.close();

/** A short confirmation at the bottom right, such as "Copied". */
let toaster;
export function toast(message) {
  const host = document.getElementById('site-toast');
  if (!host) return;
  toaster ??= motion.bindToast(host);
  toaster.show(message);
}
