import { useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet } from 'react-native';
import type { FeedbackButtonSide, FeedbackTheme } from '../types';
import { FeedbackIcon } from './Icons';

export const SIDE_BUTTON_WIDTH = 36;
export const SIDE_BUTTON_HEIGHT = 52;
const DRAG_SLOP = 6;
/** How far the tab sits past the screen edge, so less of it covers the app. */
const TUCK = 10;
/** Moves the icon off the rounded side, toward the screen edge. */
const INNER_PAD = 3;

interface Props {
  theme: FeedbackTheme;
  label: string;
  /** Size of the area the button moves in: the provider's root view. */
  area: { width: number; height: number };
  /** Space kept free above and below the button. */
  top: number;
  bottom: number;
  initialSide: FeedbackButtonSide;
  /** Starting center, 0 (top) to 1 (bottom) of the area. */
  initialPosition: number;
  onPress: () => void;
  /** Hidden but kept mounted, so it remembers where the user moved it. */
  hidden?: boolean;
}

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

/**
 * A tab docked to the left or right edge. Tap it to open feedback; drag it up
 * or down to move it, or across the screen to dock it on the other side.
 */
export function SideButton(props: Props) {
  const { theme, area } = props;
  const [side, setSide] = useState(props.initialSide);
  const [y, setY] = useState<number | null>(null);
  const drag = useRef(new Animated.ValueXY()).current;

  const minY = props.top;
  const maxY = Math.max(minY, area.height - props.bottom - SIDE_BUTTON_HEIGHT);
  const restY = clamp(y ?? area.height * props.initialPosition - SIDE_BUTTON_HEIGHT / 2, minY, maxY);

  // The responder is created once, so it reads the latest values from here.
  const latest = useRef({ restY, minY, maxY, width: area.width });
  latest.current = { restY, minY, maxY, width: area.width };

  const pan = useRef(
    PanResponder.create({
      // Let taps reach the Pressable; take over once the finger moves.
      onMoveShouldSetPanResponderCapture: (_, g) =>
        Math.abs(g.dx) > DRAG_SLOP || Math.abs(g.dy) > DRAG_SLOP,
      onPanResponderMove: Animated.event([null, { dx: drag.x, dy: drag.y }], {
        useNativeDriver: false,
      }),
      onPanResponderRelease: (_, g) => {
        const l = latest.current;
        setSide(g.moveX < l.width / 2 ? 'left' : 'right');
        setY(clamp(l.restY + g.dy, l.minY, l.maxY));
        drag.setValue({ x: 0, y: 0 });
      },
      onPanResponderTerminate: () => drag.setValue({ x: 0, y: 0 }),
    }),
  ).current;

  const left = side === 'left';
  return (
    <Animated.View
      {...pan.panHandlers}
      style={[
        styles.tab,
        left ? styles.left : styles.right,
        {
          top: restY,
          backgroundColor: theme.buttonColor,
          transform: [{ translateX: drag.x }, { translateY: drag.y }],
        },
        props.hidden && styles.hidden,
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={props.label}
        onPress={props.onPress}
        hitSlop={8}
        style={({ pressed }) => [styles.press, { opacity: pressed ? 0.6 : 1 }]}
      >
        <FeedbackIcon color={theme.buttonTextColor} size={18} />
      </Pressable>
    </Animated.View>
  );
}

const radius = SIDE_BUTTON_HEIGHT / 2;

const styles = StyleSheet.create({
  tab: {
    position: 'absolute',
    width: SIDE_BUTTON_WIDTH,
    height: SIDE_BUTTON_HEIGHT,
    opacity: 0.92,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  left: {
    left: -TUCK,
    paddingLeft: TUCK,
    paddingRight: INNER_PAD,
    borderTopRightRadius: radius,
    borderBottomRightRadius: radius,
  },
  right: {
    right: -TUCK,
    paddingRight: TUCK,
    paddingLeft: INNER_PAD,
    borderTopLeftRadius: radius,
    borderBottomLeftRadius: radius,
  },
  hidden: { display: 'none' },
  // The bubble's tail makes the icon look high when centered exactly.
  press: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 2 },
});
