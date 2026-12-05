// apps/mobile/src/components/useKeyboardHeight.ts
//
// Tells a screen how tall the on-screen keyboard is right now (0 when it is hidden).
// The chat and the receipt form add this height as empty space at the bottom, so the
// box you type in is pushed above the keyboard. This works the same on iPhone and
// Android, because it measures the keyboard itself instead of trusting the phone to
// move the screen.
// Owned by Rubaiya.

import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

export function useKeyboardHeight(): number {
  const [height, setHeight] = useState(0);

  useEffect(() => {
    // On iPhone the keyboard announces itself before it slides up ("will"),
    // which keeps the screen move in step with the keyboard. Android only says "did".
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const show = Keyboard.addListener(showEvent, (event) => {
      setHeight(event.endCoordinates.height);
    });
    const hide = Keyboard.addListener(hideEvent, () => setHeight(0));

    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  return height;
}
