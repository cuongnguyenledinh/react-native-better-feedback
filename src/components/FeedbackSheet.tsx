import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';
import type { FeedbackTheme } from '../types';

interface Props {
  theme: FeedbackTheme;
  collapsedHeight: number;
  maxHeight: number;
  /** Lifts the sheet above the keyboard (iOS). */
  bottom: number;
  /** Extra padding under the content (home indicator). */
  bottomInset: number;
  children: ReactNode;
}

/** A bottom sheet the user can drag between its collapsed and full height. */
export function FeedbackSheet({
  theme,
  collapsedHeight,
  maxHeight,
  bottom,
  bottomInset,
  children,
}: Props) {
  const height = useRef(new Animated.Value(collapsedHeight)).current;
  const current = useRef(collapsedHeight);
  const bounds = useRef({ min: collapsedHeight, max: maxHeight });
  bounds.current = { min: collapsedHeight, max: Math.max(collapsedHeight, maxHeight) };

  useEffect(() => {
    const id = height.addListener(({ value }) => (current.current = value));
    return () => height.removeListener(id);
  }, [height]);

  // Keep the sheet inside its bounds when they change (keyboard, rotation).
  useEffect(() => {
    const { min, max } = bounds.current;
    const clamped = Math.min(max, Math.max(min, current.current));
    if (clamped !== current.current) height.setValue(clamped);
  }, [collapsedHeight, maxHeight, height]);

  const responder = useMemo(() => {
    let start = 0;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 4,
      onPanResponderGrant: () => {
        height.stopAnimation();
        start = current.current;
      },
      onPanResponderMove: (_, g) => {
        const { min, max } = bounds.current;
        height.setValue(Math.min(max, Math.max(min, start - g.dy)));
      },
      onPanResponderRelease: (_, g) => {
        const { min, max } = bounds.current;
        const expand =
          g.vy < -0.5 || (g.vy <= 0.5 && current.current > (min + max) / 2);
        Animated.spring(height, {
          toValue: expand ? max : min,
          useNativeDriver: false,
          bounciness: 0,
        }).start();
      },
    });
  }, [height]);

  return (
    <Animated.View
      style={[styles.sheet, { height, bottom, backgroundColor: theme.sheetColor }]}
    >
      <View style={styles.handleArea} {...responder.panHandlers}>
        <View style={[styles.handle, { backgroundColor: theme.mutedColor }]} />
      </View>
      <View style={[styles.body, { paddingBottom: 16 + bottomInset }]}>{children}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    elevation: 12,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -2 },
  },
  handleArea: { alignItems: 'center', paddingVertical: 10 },
  handle: { width: 40, height: 4, borderRadius: 2, opacity: 0.6 },
  body: { flex: 1, paddingHorizontal: 16 },
});
