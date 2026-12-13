import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from 'react';
import {
  Animated,
  BackHandler,
  Dimensions,
  Easing,
  Keyboard,
  LayoutAnimation,
  PixelRatio,
  Platform,
  StatusBar,
  StyleSheet,
  useColorScheme,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { FeedbackContext } from './context';
import { ControlsColumn } from './components/ControlsColumn';
import { DefaultFeedbackForm } from './components/DefaultFeedbackForm';
import { FeedbackSheet } from './components/FeedbackSheet';
import { PaintOverlay } from './components/PaintOverlay';
import { SideButton } from './components/SideButton';
import { MARGIN, previewGeometry, type Size } from './geometry';
import { resolveLocalization } from './localization';
import type { Stroke } from './path';
import { defaultDarkTheme, defaultLightTheme } from './theme';
import type {
  FeedbackButtonOptions,
  FeedbackController,
  FeedbackExtra,
  FeedbackFormComponent,
  FeedbackInsets,
  FeedbackLocalization,
  FeedbackMode,
  FeedbackTheme,
  OnFeedbackCallback,
  ScreenshotOptions,
  ThemeMode,
} from './types';

export interface FeedbackProviderProps {
  children: ReactNode;
  /** Mode the feedback UI opens in. Default `draw`, as in the Flutter package. */
  mode?: FeedbackMode;
  /** Light theme; missing keys use the default light theme. */
  theme?: Partial<FeedbackTheme>;
  /** Dark theme; falls back to `theme`, then to the default dark theme. */
  darkTheme?: Partial<FeedbackTheme>;
  /** Default `system`. */
  themeMode?: ThemeMode;
  /** BCP 47 tag such as `de-DE`. Defaults to the device locale. */
  locale?: string;
  /** Strings per locale or language, e.g. `{ de: {...}, 'pt-BR': {...} }`. */
  translations?: Record<string, Partial<FeedbackLocalization>>;
  /** Overrides applied on top of the chosen translation. */
  localization?: Partial<FeedbackLocalization>;
  /** Replace the built-in text form with your own component. */
  feedbackForm?: FeedbackFormComponent;
  screenshot?: ScreenshotOptions;
  /**
   * Safe-area space to keep free. Pass `useSafeAreaInsets()` from
   * react-native-safe-area-context if you use it.
   */
  insets?: FeedbackInsets;
  /**
   * Shows a small tab on the edge of the screen that opens feedback from any
   * screen. Users can drag it up and down or to the other edge.
   */
  button?: FeedbackButtonOptions;
}

const defaultInsets = {
  top: Platform.OS === 'ios' ? 50 : (StatusBar.currentHeight ?? 24),
  // Android 15+ draws edge to edge, so the gesture bar sits over the app.
  bottom: Platform.OS === 'ios' ? 20 : 16,
};

function deviceLocale(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale;
  } catch {
    return undefined;
  }
}

function nextFrame() {
  return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

function keyboardHidden(): Promise<void> {
  if (!Keyboard.isVisible()) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      sub.remove();
      resolve();
    };
    const sub = Keyboard.addListener('keyboardDidHide', done);
    const timer = setTimeout(done, 600);
  });
}

/**
 * Wrap your app's root with this. The app stays mounted at all times; when
 * feedback is requested it is shrunk into a preview the user can use or draw
 * on, with a sheet for their text below it.
 */
export function FeedbackProvider({
  children,
  mode: initialMode = 'draw',
  theme: lightOverrides,
  darkTheme: darkOverrides,
  themeMode = 'system',
  locale,
  translations,
  localization: localizationOverrides,
  feedbackForm: Form = DefaultFeedbackForm,
  screenshot: screenshotOptions,
  insets,
  button,
}: FeedbackProviderProps) {
  const topInset = insets?.top ?? defaultInsets.top;
  const bottomInset = insets?.bottom ?? defaultInsets.bottom;
  const scheme = useColorScheme();
  const dark = themeMode === 'dark' || (themeMode === 'system' && scheme === 'dark');
  const theme = useMemo<FeedbackTheme>(() => {
    if (!dark) return { ...defaultLightTheme, ...lightOverrides };
    if (darkOverrides) return { ...defaultDarkTheme, ...darkOverrides };
    if (lightOverrides) return { ...defaultLightTheme, ...lightOverrides };
    return defaultDarkTheme;
  }, [dark, lightOverrides, darkOverrides]);

  const localization = useMemo(
    () => resolveLocalization(locale ?? deviceLocale(), translations, localizationOverrides),
    [locale, translations, localizationOverrides],
  );

  const [visible, setVisible] = useState(false);
  const [mode, setMode] = useState<FeedbackMode>(initialMode);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [colorIndex, setColorIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  // `frozen` sizes the app and the preview. While the UI is open it ignores the
  // root shrinking (Android keyboard resize), so the app doesn't jump or relayout.
  const [frozen, setFrozen] = useState<Size | null>(null);
  const [live, setLive] = useState<Size | null>(null);
  const [keyboard, setKeyboard] = useState(0);

  const progress = useRef(new Animated.Value(0)).current;
  const captureViewRef = useRef<ComponentRef<typeof View>>(null);
  const visibleRef = useRef(false);
  const submittingRef = useRef(false);
  const frozenRef = useRef<Size | null>(null);
  frozenRef.current = frozen;
  const onFeedbackRef = useRef<OnFeedbackCallback | null>(null);
  const initialModeRef = useRef(initialMode);
  initialModeRef.current = initialMode;

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setLive({ width, height });
    const prev = frozenRef.current;
    const open = visibleRef.current;
    if (open && prev && prev.width !== width) {
      // Rotated while open: old strokes no longer line up with the app.
      setStrokes([]);
    }
    if (!open || !prev || prev.width !== width || height > prev.height) {
      frozenRef.current = { width, height };
      setFrozen(frozenRef.current);
    }
  }, []);

  // Track how much of the screen the keyboard covers. How far the sheet then
  // moves depends on whether the window also shrank (see `keyboardOffset`).
  useEffect(() => {
    if (Platform.OS === 'android') {
      const show = Keyboard.addListener('keyboardDidShow', (e) =>
        setKeyboard(e.endCoordinates.height),
      );
      const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(0));
      return () => {
        show.remove();
        hide.remove();
      };
    }
    const animate = (duration: number) => {
      if (!visibleRef.current || duration <= 0) return;
      LayoutAnimation.configureNext({
        duration,
        update: { type: LayoutAnimation.Types.keyboard },
      });
    };
    // Use how much of the window the keyboard covers, not its height: with a
    // hardware keyboard, iOS reports a full-height keyboard parked off screen.
    const change = Keyboard.addListener('keyboardWillChangeFrame', (e) => {
      const covered = Math.max(0, Dimensions.get('window').height - e.endCoordinates.screenY);
      animate(e.duration);
      setKeyboard(covered);
    });
    const hide = Keyboard.addListener('keyboardWillHide', (e) => {
      animate(e.duration);
      setKeyboard(0);
    });
    return () => {
      change.remove();
      hide.remove();
    };
  }, []);

  const show = useCallback(
    (onFeedback: OnFeedbackCallback) => {
      onFeedbackRef.current = onFeedback;
      if (visibleRef.current) return;
      visibleRef.current = true;
      Keyboard.dismiss();
      setMode(initialModeRef.current);
      setStrokes([]);
      setVisible(true);
      Animated.timing(progress, {
        toValue: 1,
        duration: 300,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    },
    [progress],
  );

  const hide = useCallback(() => {
    if (!visibleRef.current) return;
    visibleRef.current = false;
    Keyboard.dismiss();
    Animated.timing(progress, {
      toValue: 0,
      duration: 250,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished || visibleRef.current) return; // re-opened mid-animation
      setVisible(false);
      setStrokes([]);
      onFeedbackRef.current = null;
    });
  }, [progress]);

  const submit = useCallback(
    async (text: string, extra?: FeedbackExtra) => {
      if (submittingRef.current || !visibleRef.current) return;
      submittingRef.current = true;
      setSubmitting(true);
      try {
        Keyboard.dismiss();
        await keyboardHidden();
        await nextFrame();
        await nextFrame();

        const { result = 'base64', format = 'png', quality = 1, pixelRatio } =
          screenshotOptions ?? {};
        const size = frozenRef.current;
        let dims: { width: number; height: number } | undefined;
        if (pixelRatio && size) {
          // view-shot takes points on iOS (rendered at device scale) but pixels on Android.
          const factor = Platform.OS === 'ios' ? pixelRatio / PixelRatio.get() : pixelRatio;
          dims = {
            width: Math.round(size.width * factor),
            height: Math.round(size.height * factor),
          };
        }
        const screenshot = await captureRef(captureViewRef, {
          result,
          format,
          quality,
          ...dims,
        });

        const onFeedback = onFeedbackRef.current;
        hide();
        await onFeedback?.({ text, screenshot, extra });
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [hide, screenshotOptions],
  );

  const undo = useCallback(() => setStrokes((s) => s.slice(0, -1)), []);
  const clear = useCallback(() => setStrokes([]), []);
  const addStroke = useCallback((s: Stroke) => setStrokes((all) => [...all, s]), []);

  // Android back: undo, then leave draw mode, then close.
  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (submittingRef.current) return true;
      if (mode === 'draw' && strokes.length > 0) undo();
      else if (mode === 'draw') setMode('navigate');
      else hide();
      return true;
    });
    return () => sub.remove();
  }, [visible, mode, strokes.length, undo, hide]);

  const geometry = useMemo(
    () => (frozen ? previewGeometry(frozen, topInset, bottomInset) : null),
    [frozen, topInset, bottomInset],
  );

  const transform = useMemo(() => {
    if (!geometry) return undefined;
    return [
      { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, geometry.translateX] }) },
      { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, geometry.translateY] }) },
      { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, geometry.scale] }) },
    ];
  }, [geometry, progress]);

  const buttonRef = useRef(button);
  buttonRef.current = button;
  const openFromButton = useCallback(
    () => show((fb) => buttonRef.current?.onFeedback(fb)),
    [show],
  );

  const controller = useMemo<FeedbackController>(
    () => ({ show, hide, isVisible: visible }),
    [show, hide, visible],
  );

  const color = theme.drawColors[colorIndex] ?? theme.drawColors[0] ?? '#E53935';
  // Lift the sheet by the part of the keyboard the window didn't already make
  // room for: all of it on iOS and edge-to-edge Android, none of it when
  // Android resizes the window (adjustResize), which moves the sheet anyway.
  const windowShrink = frozen && live ? Math.max(0, frozen.height - live.height) : 0;
  const keyboardOffset = Math.max(0, keyboard - windowShrink);
  const sheetMax = geometry
    ? Math.max(
        geometry.sheetHeight,
        (live?.height ?? frozen!.height) - keyboardOffset - topInset - MARGIN,
      )
    : 0;
  // While open, the app keeps its frozen size, and so does the wrapper that is
  // scaled: RN scales around the view's center, so if the wrapper shrank with
  // the window (Android keyboard), the preview would drift.
  const appSize = visible && frozen ? { width: frozen.width, height: frozen.height } : styles.fill;

  return (
    <FeedbackContext.Provider value={controller}>
      <View
        style={[styles.fill, visible && { backgroundColor: theme.background }]}
        onLayout={onLayout}
      >
        <Animated.View
          style={[
            appSize,
            visible && geometry && { borderRadius: 12 / geometry.scale, overflow: 'hidden' },
            transform && { transform },
          ]}
        >
          <View
            ref={captureViewRef}
            collapsable={false}
            style={[appSize, visible && { backgroundColor: theme.appBackground }]}
          >
            {children}
            {visible && (
              <PaintOverlay
                strokes={strokes}
                enabled={mode === 'draw' && !submitting}
                color={color}
                strokeWidth={theme.strokeWidth}
                onStrokeEnd={addStroke}
              />
            )}
          </View>
        </Animated.View>

        {button && live && (
          <SideButton
            theme={theme}
            label={localization.openFeedback}
            area={live}
            top={topInset}
            bottom={bottomInset}
            initialSide={button.side ?? 'right'}
            initialPosition={button.position ?? 0.6}
            onPress={openFromButton}
            hidden={visible}
          />
        )}

        {visible && geometry && (
          <Animated.View
            style={[StyleSheet.absoluteFill, { opacity: progress }]}
            pointerEvents="box-none"
          >
            <ControlsColumn
              theme={theme}
              localization={localization}
              mode={mode}
              onModeChange={setMode}
              colorIndex={colorIndex}
              onColorChange={setColorIndex}
              canUndo={strokes.length > 0}
              onUndo={undo}
              onClear={clear}
              onClose={hide}
              disabled={submitting}
              top={topInset + MARGIN}
              right={MARGIN}
              maxHeight={geometry.availableHeight}
            />
            <FeedbackSheet
              theme={theme}
              collapsedHeight={geometry.sheetHeight}
              maxHeight={sheetMax}
              bottom={keyboardOffset}
              bottomInset={keyboard > 0 ? 0 : bottomInset}
            >
              <Form
                submit={submit}
                isSubmitting={submitting}
                theme={theme}
                localization={localization}
              />
            </FeedbackSheet>
          </Animated.View>
        )}
      </View>
    </FeedbackContext.Provider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
