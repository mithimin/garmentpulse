// apps/mobile/src/screens/IntroScreen.tsx
//
// The opening intro that introduces GarmentPulse: a short silent film. A camera
// glides along one factory floor while a machine breaks, the worker reports it and
// the technician walks over and fixes it. The drawings are in
// `components/introArtSvg.ts` and the timing is in `components/introTimeline.ts`.
// Sound effects play along, with a button to turn them off.
// "Skip" is always there; at the end "Get started" and "Watch again" appear.
// The language switch is in the top-right corner, as on every screen.
// `App.tsx` decides when the intro is shown.
// Owned by Rubaiya.

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useAudioPlayer } from 'expo-audio';
import { Volume2, VolumeX } from 'lucide-react-native';
import { Button } from '../components/Button';
import {
  HIP,
  INTRO_ACTORS,
  INTRO_PARTS,
  PART_HEIGHT,
  PART_WIDTH,
  SHOULDER,
} from '../components/introArtSvg';
import * as T from '../components/introTimeline';
import { LanguageSwitch } from '../components/LanguageSwitch';
import { useLanguage } from '../language/LanguageContext';
import { INTRO_TEXT } from '../language/screenText';
import { COLORS as C, SOUNDS } from '../theme';

const WORLD_WIDTH = PART_WIDTH * INTRO_PARTS.length;
/** The height in the drawing that sits in the middle of the screen. */
const LOOK_Y = 430;

export function IntroScreen({ onDone }: { onDone: () => void }) {
  const { language } = useLanguage();
  const { width, height } = useWindowDimensions();
  const clock = useRef(new Animated.Value(0)).current;
  const [ended, setEnded] = useState(false);
  // The sound effects are one file, exactly as long as the film.
  const sound = useAudioPlayer(SOUNDS.intro);
  const [quiet, setQuiet] = useState(false);

  const toggleSound = () => {
    sound.muted = !quiet;
    setQuiet(!quiet);
  };

  const play = useCallback(() => {
    setEnded(false);
    clock.setValue(0);
    try {
      sound.seekTo(0);
      sound.play();
    } catch {
      // a sound that does not play must never stop the film
    }
    Animated.timing(clock, {
      toValue: T.FILM_SECONDS,
      duration: T.FILM_SECONDS * 1000,
      easing: Easing.linear,
      useNativeDriver: true,
    }).start(({ finished }) => finished && setEnded(true));
  }, [clock, sound]);

  useEffect(() => {
    play();
    return () => clock.stopAnimation();
  }, [play, clock]);

  // Screen points for one drawing unit: big enough to fill the whole screen.
  const s = Math.max(width / PART_WIDTH, height / PART_HEIGHT);
  const at = (values: readonly number[]) =>
    clock.interpolate({ inputRange: T.TIMES, outputRange: [...values] });
  const turn = (values: readonly number[]) =>
    clock.interpolate({ inputRange: T.TIMES, outputRange: values.map((v) => `${v}deg`) });

  /** One moving drawing, lying over one part of the floor. */
  const actor = (xml: string, part: number, style: object) => (
    <Animated.View
      style={[
        { position: 'absolute', left: part * PART_WIDTH * s, top: 0 },
        { width: PART_WIDTH * s, height: PART_HEIGHT * s },
        style,
      ]}
    >
      <SvgXml xml={xml} width={PART_WIDTH * s} height={PART_HEIGHT * s} />
    </Animated.View>
  );

  const walk = [
    { translateX: at(T.TECH_AWAY.map((v) => v * s)) },
    { translateY: at(T.WALK_BOB.map((v) => v * s)) },
  ];
  const legStyle = (side: 1 | -1) => ({
    opacity: at(T.TECH_SEEN),
    transformOrigin: [HIP.x * s, HIP.y * s, 0],
    transform: [...walk, { rotate: turn(T.LEG_SWING.map((v) => v * side)) }],
  });

  return (
    <View style={styles.page}>
      <Animated.View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          position: 'absolute',
          left: width / 2 - (WORLD_WIDTH / 2) * s,
          top: height / 2 - (PART_HEIGHT / 2) * s,
          width: WORLD_WIDTH * s,
          height: PART_HEIGHT * s,
          transform: [
            {
              translateX: at(
                T.CAMERA_X.map((x, i) => T.CAMERA_ZOOM[i]! * (WORLD_WIDTH / 2 - x) * s),
              ),
            },
            { translateY: at(T.CAMERA_ZOOM.map((z) => z * (PART_HEIGHT / 2 - LOOK_Y) * s)) },
            { scale: at(T.CAMERA_ZOOM) },
          ],
        }}
      >
        {INTRO_PARTS.map((xml, part) => (
          <View key={part} style={{ position: 'absolute', left: part * PART_WIDTH * s, top: 0 }}>
            <SvgXml xml={xml} width={PART_WIDTH * s + 1} height={PART_HEIGHT * s} />
          </View>
        ))}
        {actor(INTRO_ACTORS.thread, 1, { opacity: at(T.BROKEN) })}
        {actor(INTRO_ACTORS.happy, 1, { opacity: at(T.DONE) })}
        {actor(INTRO_ACTORS.warning, 1, { opacity: at(T.WARNING) })}
        {actor(INTRO_ACTORS.phone, 1, {
          opacity: at(T.PHONE),
          transform: [{ translateY: at(T.PHONE.map((v) => (1 - v) * 40 * s)) }],
        })}
        {actor(INTRO_ACTORS.alert, 2, { opacity: at(T.ALERT) })}
        {actor(INTRO_ACTORS.message, 1, {
          opacity: at(T.MESSAGE),
          transform: [
            // from the phone to the manager's screen, in a gentle arc
            { translateX: at(T.MESSAGE_WAY.map((v) => v * 468 * s)) },
            {
              translateY: at(T.MESSAGE_WAY.map((v) => (v * 110 - Math.sin(v * Math.PI) * 90) * s)),
            },
          ],
        })}
        {actor(INTRO_ACTORS.legBack, 1, legStyle(-1))}
        {actor(INTRO_ACTORS.legFront, 1, legStyle(1))}
        {actor(INTRO_ACTORS.technician, 1, { opacity: at(T.TECH_SEEN), transform: walk })}
        {actor(INTRO_ACTORS.wrench, 1, {
          opacity: at(T.WRENCH_SEEN),
          transformOrigin: [SHOULDER.x * s, SHOULDER.y * s, 0],
          transform: [{ rotate: turn(T.WRENCH_TURN) }],
        })}
        {actor(INTRO_ACTORS.tick, 1, {
          opacity: at(T.TICK),
          transform: [{ translateY: at(T.TICK.map((v) => (1 - v) * 24 * s)) }],
        })}
      </Animated.View>

      <View style={styles.top}>
        <Pressable accessibilityRole="button" onPress={onDone} style={styles.skip}>
          <Text style={styles.skipText}>{INTRO_TEXT.skip[language]}</Text>
        </Pressable>
        <View style={styles.topRight}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={INTRO_TEXT[quiet ? 'soundOn' : 'soundOff'][language]}
            onPress={toggleSound}
            style={styles.sound}
          >
            {quiet ? <VolumeX color={C.text} size={20} /> : <Volume2 color={C.text} size={20} />}
          </Pressable>
          <LanguageSwitch tone="onLight" />
        </View>
      </View>

      <View style={styles.bottom}>
        <View>
          {T.CAPTIONS.map(({ id, seen }) => (
            <Animated.View
              key={id}
              style={[styles.caption, id !== 'welcome' && styles.stacked, { opacity: at(seen) }]}
            >
              <Text style={styles.title}>{INTRO_TEXT[`${id}Title`][language]}</Text>
              <Text style={styles.body}>{INTRO_TEXT[`${id}Body`][language]}</Text>
            </Animated.View>
          ))}
        </View>
        {/* The buttons keep their room, so the words do not jump when they appear. */}
        <View
          style={[styles.buttons, !ended && styles.hidden]}
          pointerEvents={ended ? 'auto' : 'none'}
        >
          <Button label={INTRO_TEXT.start[language]} onPress={onDone} />
          <Button label={INTRO_TEXT.again[language]} onPress={play} kind="second" />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.page, overflow: 'hidden' },
  top: {
    position: 'absolute',
    top: 44,
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  skip: {
    minWidth: 64,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,251,239,0.9)',
  },
  skipText: { color: C.text, fontSize: 15, fontWeight: '600' },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sound: {
    width: 44,
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,251,239,0.9)',
  },
  bottom: { position: 'absolute', left: 20, right: 20, bottom: 24, gap: 12 },
  caption: { backgroundColor: 'rgba(255,251,239,0.94)', borderRadius: 22, padding: 16 },
  stacked: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  title: { color: C.text, fontSize: 21, fontWeight: '700', textAlign: 'center' },
  body: { color: C.softText, fontSize: 15, lineHeight: 23, textAlign: 'center', marginTop: 4 },
  buttons: { gap: 8 },
  hidden: { opacity: 0 },
});
