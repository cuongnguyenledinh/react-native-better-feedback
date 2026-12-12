import { memo, useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { strokeToPath, type Stroke } from '../path';

interface Props {
  strokes: Stroke[];
  /** When false, touches pass through to the app. */
  enabled: boolean;
  color: string;
  strokeWidth: number;
  onStrokeEnd: (stroke: Stroke) => void;
}

function StrokePath({ stroke }: { stroke: Stroke }) {
  return (
    <Path
      d={strokeToPath(stroke.points)}
      stroke={stroke.color}
      strokeWidth={stroke.width}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  );
}

/** Finished strokes only change on stroke end, undo or clear, not on every move. */
const CommittedStrokes = memo(function CommittedStrokes({ strokes }: { strokes: Stroke[] }) {
  return (
    <>
      {strokes.map((s, i) => (
        <StrokePath key={i} stroke={s} />
      ))}
    </>
  );
});

/** True for a second finger; drawing follows one finger only. */
const isMultiTouch = (e: GestureResponderEvent) => e.nativeEvent.touches.length > 1;

/**
 * Sits on top of the app, inside the captured view, so drawings end up in the
 * screenshot. Coordinates are local to this full-size view; the preview
 * shrink is a transform on an ancestor, which touch coordinates account for.
 */
export function PaintOverlay({ strokes, enabled, color, strokeWidth, onStrokeEnd }: Props) {
  const [current, setCurrent] = useState<Stroke | null>(null);
  const currentRef = useRef<Stroke | null>(null);
  const latest = useRef({ color, strokeWidth, onStrokeEnd });
  latest.current = { color, strokeWidth, onStrokeEnd };

  const responder = useMemo(() => {
    const finish = () => {
      const stroke = currentRef.current;
      currentRef.current = null;
      setCurrent(null);
      if (stroke) latest.current.onStrokeEnd(stroke);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        const { locationX: x, locationY: y } = e.nativeEvent;
        const stroke: Stroke = {
          points: [x, y],
          color: latest.current.color,
          width: latest.current.strokeWidth,
        };
        currentRef.current = stroke;
        setCurrent(stroke);
      },
      onPanResponderMove: (e) => {
        const stroke = currentRef.current;
        if (!stroke || isMultiTouch(e)) return;
        const { locationX: x, locationY: y } = e.nativeEvent;
        const p = stroke.points;
        const dx = x - p[p.length - 2];
        const dy = y - p[p.length - 1];
        if (dx * dx + dy * dy < 4) return; // skip sub-2pt jitter
        const next = { ...stroke, points: [...p, x, y] };
        currentRef.current = next;
        setCurrent(next);
      },
      onPanResponderRelease: finish,
      onPanResponderTerminate: finish,
    });
  }, []);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={enabled ? 'auto' : 'none'}>
      <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
        <CommittedStrokes strokes={strokes} />
        {current && <StrokePath stroke={current} />}
      </Svg>
      {/* A childless view takes the touches, so locationX/Y are always relative to it. */}
      {enabled && <View style={StyleSheet.absoluteFill} {...responder.panHandlers} />}
    </View>
  );
}
