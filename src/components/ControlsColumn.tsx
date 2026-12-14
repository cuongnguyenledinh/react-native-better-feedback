import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { FeedbackLocalization, FeedbackMode, FeedbackTheme } from '../types';
import {
  AddScreenshotIcon,
  CloseIcon,
  PencilIcon,
  PointerIcon,
  TrashIcon,
  UndoIcon,
} from './Icons';
import { CONTROLS_WIDTH } from '../geometry';

interface Props {
  theme: FeedbackTheme;
  localization: FeedbackLocalization;
  mode: FeedbackMode;
  onModeChange: (mode: FeedbackMode) => void;
  colorIndex: number;
  onColorChange: (index: number) => void;
  canUndo: boolean;
  onUndo: () => void;
  onClear: () => void;
  onClose: () => void;
  /** Omit to hide the Add screenshot button. */
  onAddScreenshot?: () => void;
  canAddScreenshot?: boolean;
  /** Screenshots saved so far, shown as a badge. */
  screenshotCount?: number;
  top: number;
  right: number;
  maxHeight: number;
  /** Blocks input, e.g. while the screenshot is captured. */
  disabled?: boolean;
}

export function ControlsColumn(props: Props) {
  const { theme, localization: t, mode } = props;
  const fg = theme.foregroundColor;
  const drawing = mode === 'draw';

  return (
    <View
      pointerEvents={props.disabled ? 'none' : 'auto'}
      style={[
        styles.column,
        props.disabled && { opacity: 0.6 },
        {
          top: props.top,
          right: props.right,
          maxHeight: props.maxHeight,
          backgroundColor: theme.controlsColor,
        },
      ]}
    >
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Button label={t.close} onPress={props.onClose}>
          <CloseIcon color={fg} />
        </Button>
        <View style={[styles.divider, { backgroundColor: theme.mutedColor }]} />
        <Button
          label={t.navigate}
          selected={!drawing}
          activeColor={theme.activeColor}
          onPress={() => props.onModeChange('navigate')}
        >
          <PointerIcon color={drawing ? fg : theme.activeColor} />
        </Button>
        <Button
          label={t.draw}
          selected={drawing}
          activeColor={theme.activeColor}
          onPress={() => props.onModeChange('draw')}
        >
          <PencilIcon color={drawing ? theme.activeColor : fg} />
        </Button>
        <View style={[styles.divider, { backgroundColor: theme.mutedColor }]} />
        {theme.drawColors.map((c, i) => {
          const selected = drawing && i === props.colorIndex;
          return (
            <Pressable
              key={c + i}
              accessibilityRole="button"
              accessibilityLabel={c}
              accessibilityState={{ selected }}
              onPress={() => {
                props.onColorChange(i);
                if (!drawing) props.onModeChange('draw');
              }}
              style={[
                styles.swatchRing,
                { borderColor: selected ? theme.activeColor : 'transparent' },
              ]}
            >
              <View style={[styles.swatch, { backgroundColor: c, opacity: drawing ? 1 : 0.5 }]} />
            </Pressable>
          );
        })}
        <View style={[styles.divider, { backgroundColor: theme.mutedColor }]} />
        <Button label={t.undo} onPress={props.onUndo} disabled={!props.canUndo}>
          <UndoIcon color={fg} />
        </Button>
        <Button label={t.clear} onPress={props.onClear} disabled={!props.canUndo}>
          <TrashIcon color={fg} />
        </Button>
        {props.onAddScreenshot && (
          <>
            <View style={[styles.divider, { backgroundColor: theme.mutedColor }]} />
            <Button
              label={t.addScreenshot}
              onPress={props.onAddScreenshot}
              disabled={!props.canAddScreenshot}
            >
              <AddScreenshotIcon color={fg} />
              {!!props.screenshotCount && (
                <View
                  style={[styles.badge, { backgroundColor: theme.activeColor }]}
                  pointerEvents="none"
                >
                  <Text style={[styles.badgeText, { color: theme.buttonTextColor }]}>
                    {props.screenshotCount}
                  </Text>
                </View>
              )}
            </Button>
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Button(props: {
  label: string;
  onPress: () => void;
  children: ReactNode;
  selected?: boolean;
  disabled?: boolean;
  activeColor?: FeedbackTheme['activeColor'];
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      accessibilityState={{ selected: props.selected, disabled: props.disabled }}
      disabled={props.disabled}
      onPress={props.onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.button,
        props.selected && { borderColor: props.activeColor, borderWidth: 2 },
        { opacity: props.disabled ? 0.35 : pressed ? 0.6 : 1 },
      ]}
    >
      {props.children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  column: {
    position: 'absolute',
    width: CONTROLS_WIDTH,
    borderRadius: CONTROLS_WIDTH / 2,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  content: { alignItems: 'center', paddingVertical: 8, gap: 4 },
  button: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: { width: 24, height: StyleSheet.hairlineWidth, marginVertical: 4 },
  swatchRing: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: { width: 24, height: 24, borderRadius: 12 },
  badge: {
    position: 'absolute',
    top: 2,
    right: 0,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 10, fontWeight: '700' },
});
