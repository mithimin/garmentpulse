// apps/web/components/copyText.ts
//
// Puts a piece of text on the clipboard (the place "paste" reads from).
//
// Browsers have a newer way and an older way to do this. Some browsers refuse
// the newer one (for example a browser inside another app, or a page opened
// without https), so when it fails we try the older one.

/** Copies `text`. Says true when it worked, false when both ways failed. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyTheOldWay(text);
  }
}

// The older way copies whatever is selected, so we put the text in a box that
// nobody can see, select it, copy, and take the box away again.
function copyTheOldWay(text: string): boolean {
  const before = document.activeElement as HTMLElement | null;
  const box = document.createElement('textarea');
  box.value = text;
  // Stops a phone keyboard from opening, and the page from jumping.
  box.setAttribute('readonly', '');
  box.style.position = 'fixed';
  box.style.opacity = '0';
  document.body.appendChild(box);
  try {
    box.select();
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    box.remove();
    // Give the keyboard back to the button that was pressed.
    before?.focus();
  }
}
