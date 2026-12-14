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
import { ReportCard, type ReportData } from './components/ReportCard';
import { SideButton } from './components/SideButton';
import { MARGIN, previewGeometry, type Size } from './geometry';
import { resolveLocalization } from './localization';
import { captureConsole, getLogs, setMaxLogEntries } from './logs';
import { collectMetadata } from './metadata';
import type { Stroke } from './path';
import { defaultDarkTheme, defaultLightTheme } from './theme';
import type {
  FeedbackButtonOptions,
  FeedbackController,
  FeedbackExtra,
  FeedbackFormComponent,
  FeedbackInsets,
  FeedbackLocalization,
  FeedbackLogOptions,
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
  /**
   * Extra details to attach to every report, such as app version, build,
   * user ID or the current screen. Called on submit; may be async.
   */
  metadata?: () => Record<string, unknown> | Promise<Record<string, unknown>>;
  /** Log capture. Breadcrumbs are always kept; console output only with `console: true`. */
  logs?: FeedbackLogOptions;
  /**
   * Most screenshots in one report. Above 1, an Add screenshot button saves the
   * current one and lets the user move on to the next. Default 5.
   */
  maxScreenshots?: number;
  /**
   * Also create `reportImage`: one image with the text, screenshots, metadata
   * and recent logs, for sharing or saving when no reporting tool is set up.
   * Default `false`.
   */
  reportImage?: boolean;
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
  metadata: getMetadata,
  logs: logOptions,
  maxScreenshots = 5,
  reportImage: makeReportImage = false,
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

  const resolvedLocale = locale ?? deviceLocale();
  const localization = useMemo(
    () => resolveLocalization(resolvedLocale, translations, localizationOverrides),
    [resolvedLocale, translations, localizationOverrides],
  );

  const [visible, setVisible] = useState(false);
  const [mode, setMode] = useState<FeedbackMode>(initialMode);
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [colorIndex, setColorIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [capturing, setCapturing] = useState(false);
  // Screenshots saved with Add screenshot; the one on screen is captured on submit.
  const [pages, setPages] = useState<string[]>([]);
  const [report, setReport] = useState<ReportData | null>(null);
  const reportViewRef = useRef<ComponentRef<typeof View>>(null);
  const reportReadyRef = useRef<(() => void) | null>(null);
  // `frozen` sizes the app and the preview. While the UI is open it ignores the
  // root shrinking (Android keyboard resize), so the app doesn't jump or relayout.
  const [frozen, setFrozen] = useState<Size | null>(null);
  const [live, setLive] = useState<Size | null>(null);
  const [keyboard, setKeyboard] = useState(0);

  const progress = useRef(new Animated.Value(0)).current;
  const captureViewRef = useRef<ComponentRef<typeof View>>(null);
  const visibleRef = useRef(false);
  // Set while a screenshot is being captured, for submit or Add screenshot.
  const busyRef = useRef(false);
  const pagesRef = useRef<string[]>([]);
  const flash = useRef(new Animated.Value(0)).current;
  const frozenRef = useRef<Size | null>(null);
  frozenRef.current = frozen;
  const onFeedbackRef = useRef<OnFeedbackCallback | null>(null);
  const initialModeRef = useRef(initialMode);
  initialModeRef.current = initialMode;

  const captureConsoleOutput = !!logOptions?.console;
  const maxLogEntries = logOptions?.maxEntries;
  useEffect(() => {
    if (maxLogEntries) setMaxLogEntries(maxLogEntries);
  }, [maxLogEntries]);
  useEffect(() => (captureConsoleOutput ? captureConsole() : undefined), [captureConsoleOutput]);

  const getMetadataRef = useRef(getMetadata);
  getMetadataRef.current = getMetadata;
  const localeRef = useRef(resolvedLocale);
  localeRef.current = resolvedLocale;

  const setSavedPages = useCallback((next: string[]) => {
    pagesRef.current = next;
    setPages(next);
  }, []);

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
      setSavedPages([]);
      setVisible(true);
      Animated.timing(progress, {
        toValue: 1,
        duration: 300,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    },
    [progress, setSavedPages],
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
      setSavedPages([]);
      onFeedbackRef.current = null;
    });
  }, [progress, setSavedPages]);

  /** Capture the preview with its drawings, after the keyboard has gone. */
  const output = useMemo(() => {
    const { result = 'base64', format = 'png', quality = 1 } = screenshotOptions ?? {};
    return { result, format, quality } as const;
  }, [screenshotOptions]);

  const capture = useCallback(async () => {
    Keyboard.dismiss();
    await keyboardHidden();
    await nextFrame();
    await nextFrame();

    const { result, format, quality } = output;
    const pixelRatio = screenshotOptions?.pixelRatio;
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
    return captureRef(captureViewRef, { result, format, quality, ...dims });
  }, [output, screenshotOptions?.pixelRatio]);

  /** Render the report card off screen, wait for its images, capture it. */
  const captureReport = useCallback(
    async (data: Omit<ReportData, 'screenshots' | 'aspect'>, screenshots: string[]) => {
      const { result, format, quality } = output;
      const mime = format === 'jpg' ? 'image/jpeg' : 'image/png';
      const toUri = (s: string) => (result === 'base64' ? `data:${mime};base64,${s}` : s);
      const size = frozenRef.current;
      try {
        const ready = new Promise<void>((resolve) => {
          reportReadyRef.current = resolve;
        });
        setReport({
          ...data,
          screenshots: screenshots.map(toUri),
          aspect: size ? size.width / size.height : 0.5,
        });
        await Promise.race([ready, new Promise<void>((r) => setTimeout(r, 3000))]);
        await nextFrame();
        await nextFrame();
        return await captureRef(reportViewRef, { result, format, quality });
      } catch (e) {
        console.warn('[react-native-better-feedback] Could not create the report image', e);
        return undefined;
      } finally {
        reportReadyRef.current = null;
        setReport(null);
      }
    },
    [output],
  );
  const onReportReady = useCallback(() => reportReadyRef.current?.(), []);

  const canAddScreenshot = pages.length < maxScreenshots - 1;

  const addScreenshot = useCallback(async () => {
    if (busyRef.current || !visibleRef.current) return;
    if (pagesRef.current.length >= maxScreenshots - 1) return;
    busyRef.current = true;
    setCapturing(true);
    try {
      const shot = await capture();
      setSavedPages([...pagesRef.current, shot]);
      setStrokes([]);
      // Usually the next screenshot is of another screen, so let them go there.
      setMode('navigate');
      flash.setValue(1);
      Animated.timing(flash, { toValue: 0, duration: 350, useNativeDriver: true }).start();
    } catch (e) {
      console.warn('[react-native-better-feedback] Could not capture screenshot', e);
    } finally {
      busyRef.current = false;
      setCapturing(false);
    }
  }, [capture, maxScreenshots, setSavedPages, flash]);

  const submit = useCallback(
    async (text: string, extra?: FeedbackExtra) => {
      if (busyRef.current || !visibleRef.current) return;
      busyRef.current = true;
      setSubmitting(true);
      try {
        const last = await capture();
        const screenshots = [...pagesRef.current, last];
        let custom: Record<string, unknown> = {};
        try {
          custom = (await getMetadataRef.current?.()) ?? {};
        } catch (e) {
          custom = { metadataError: e instanceof Error ? e.message : String(e) };
        }
        const metadata = { ...collectMetadata(localeRef.current), ...custom };
        const logs = getLogs();
        const reportImage = makeReportImage
          ? await captureReport({ text, metadata, logs, extra }, screenshots)
          : undefined;

        const onFeedback = onFeedbackRef.current;
        hide();
        await onFeedback?.({
          text,
          screenshot: screenshots[0]!,
          screenshots,
          extra,
          metadata,
          logs,
          ...(makeReportImage && { reportImage }),
        });
      } finally {
        busyRef.current = false;
        setSubmitting(false);
      }
    },
    [hide, capture, captureReport, makeReportImage],
  );

  const undo = useCallback(() => setStrokes((s) => s.slice(0, -1)), []);
  const clear = useCallback(() => setStrokes([]), []);
  const addStroke = useCallback((s: Stroke) => setStrokes((all) => [...all, s]), []);

  // Android back: undo, then leave draw mode, then close.
  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (busyRef.current) return true;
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

  // The prop sets visibility; setButtonVisible() can change it until the prop changes.
  const hasButton = !!button;
  const buttonVisibleProp = button?.visible ?? true;
  const [buttonVisible, setButtonVisible] = useState(buttonVisibleProp);
  useEffect(() => setButtonVisible(buttonVisibleProp), [buttonVisibleProp]);

  const buttonRef = useRef(button);
  buttonRef.current = button;
  const openFromButton = useCallback(
    () => show((fb) => buttonRef.current?.onFeedback(fb)),
    [show],
  );

  const controller = useMemo<FeedbackController>(
    () => ({
      show,
      hide,
      isVisible: visible,
      setButtonVisible,
      isButtonVisible: hasButton && buttonVisible,
    }),
    [show, hide, visible, hasButton, buttonVisible],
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
                enabled={mode === 'draw' && !submitting && !capturing}
                color={color}
                strokeWidth={theme.strokeWidth}
                onStrokeEnd={addStroke}
              />
            )}
          </View>
          {visible && (
            <Animated.View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, styles.flash, { opacity: flash }]}
            />
          )}
        </Animated.View>

        {report && (
          // Off screen: only captured, never seen.
          <View style={styles.offscreen} pointerEvents="none">
            <ReportCard viewRef={reportViewRef} data={report} onReady={onReportReady} />
          </View>
        )}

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
            hidden={visible || !buttonVisible}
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
              onAddScreenshot={maxScreenshots > 1 ? addScreenshot : undefined}
              canAddScreenshot={canAddScreenshot}
              screenshotCount={pages.length}
              disabled={submitting || capturing}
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
                screenshotCount={pages.length}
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
  flash: { backgroundColor: '#FFFFFF' },
  offscreen: { position: 'absolute', top: 0, left: -100000 },
});
