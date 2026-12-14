import type { ComponentType } from 'react';
import type { ColorValue } from 'react-native';

/** Whether touches go to the app (`navigate`) or draw on it (`draw`). */
export type FeedbackMode = 'draw' | 'navigate';

export type ThemeMode = 'system' | 'light' | 'dark';

/** Free-form values a custom feedback form can attach to the result. */
export type FeedbackExtra = Record<string, unknown>;

export interface FeedbackMetadata {
  /** `ios` or `android`. */
  platform: string;
  osVersion: string;
  /** Manufacturer and model on Android; `phone` or `pad` on iOS. */
  device?: string;
  reactNativeVersion?: string;
  /** Window and screen size in points. */
  windowSize: { width: number; height: number };
  screenSize: { width: number; height: number };
  pixelRatio: number;
  /** The user's text size setting; 1 is the default. */
  fontScale: number;
  colorScheme: 'light' | 'dark' | null;
  locale?: string;
  /** When the feedback was submitted, as an ISO 8601 string. */
  timestamp: string;
  /** Values returned by the provider's `metadata` prop. */
  [key: string]: unknown;
}

export type FeedbackLogLevel = 'log' | 'info' | 'warn' | 'error' | 'debug' | 'breadcrumb';

export interface FeedbackLogEntry {
  level: FeedbackLogLevel;
  message: string;
  /** ISO 8601 string. */
  timestamp: string;
  /** Data passed to `addBreadcrumb`. */
  data?: Record<string, unknown>;
}

export interface FeedbackLogOptions {
  /** Record `console.log`, `info`, `warn`, `error` and `debug` output. Default `false`. */
  console?: boolean;
  /** How many entries to keep; older ones are dropped. Default `100`. */
  maxEntries?: number;
}

export interface UserFeedback {
  /** The text the user entered. */
  text: string;
  /**
   * The first annotated screenshot. Its shape depends on the provider's
   * `screenshot.result` option: base64 (default), a temp-file URI or a data URI.
   */
  screenshot: string;
  /** Every screenshot in the report, in the order they were taken. */
  screenshots: string[];
  /** Extra values supplied by a custom feedback form. */
  extra?: FeedbackExtra;
  /** Device and app details, plus whatever the `metadata` prop returns. */
  metadata: FeedbackMetadata;
  /** Recent breadcrumbs and, with `logs.console`, console output. Oldest first. */
  logs: FeedbackLogEntry[];
  /**
   * With the provider's `reportImage` prop: one image with the text, screenshots,
   * extra fields, metadata and recent logs. Same format as the screenshots.
   * Missing if it could not be created.
   */
  reportImage?: string;
}

/** Called after the user submits. Not called if the user closes the overlay. */
export type OnFeedbackCallback = (feedback: UserFeedback) => void | Promise<void>;

/** Submit function handed to custom feedback forms. */
export type OnSubmit = (text: string, extra?: FeedbackExtra) => Promise<void>;

export interface FeedbackFormProps {
  /** Capture the screenshot, close the overlay and call the `show()` callback. */
  submit: OnSubmit;
  /** True while the screenshot is being captured. */
  isSubmitting: boolean;
  /** How many screenshots were saved with Add screenshot, not counting the current one. */
  screenshotCount: number;
  theme: FeedbackTheme;
  localization: FeedbackLocalization;
}

/**
 * A custom feedback form. Pass a component defined at module level, not an
 * inline function: a new function on every render would remount the form and
 * wipe what the user typed.
 */
export type FeedbackFormComponent = ComponentType<FeedbackFormProps>;

export interface FeedbackInsets {
  /** Space kept free at the top (status bar, notch). */
  top?: number;
  /** Space kept free below the sheet's content (home indicator). */
  bottom?: number;
}

export interface FeedbackTheme {
  /** Color behind the shrunken app. */
  background: ColorValue;
  /**
   * Fills in behind your app while the UI is open, so screens without a
   * background color don't show through or come out transparent in the
   * screenshot. Use your app's own background color.
   */
  appBackground: ColorValue;
  /** Background of the feedback sheet. */
  sheetColor: ColorValue;
  /** Text and icon color on the sheet and controls. */
  foregroundColor: ColorValue;
  /** Muted text color, e.g. placeholders. */
  mutedColor: ColorValue;
  /** Background of the controls column. */
  controlsColor: ColorValue;
  /** Highlight for the active mode and selected color. */
  activeColor: ColorValue;
  /** Colors the user can draw with. The first is selected by default. */
  drawColors: string[];
  /** Stroke width of drawings, in points of the full-size app. */
  strokeWidth: number;
  /** Background of the text field on the sheet. */
  inputBackground: ColorValue;
  /** Submit button background and text colors. */
  buttonColor: ColorValue;
  buttonTextColor: ColorValue;
}

export interface FeedbackLocalization {
  feedbackDescriptionText: string;
  placeholder: string;
  submitButtonText: string;
  draw: string;
  navigate: string;
  undo: string;
  clear: string;
  close: string;
  /** Accessibility label of the side button. */
  openFeedback: string;
  /** Saves the current screenshot and starts another. */
  addScreenshot: string;
}

export interface ScreenshotOptions {
  /** `base64` (default), `tmpfile` (file URI) or `data-uri`. */
  result?: 'base64' | 'tmpfile' | 'data-uri';
  /** Image format. Default `png`. */
  format?: 'png' | 'jpg';
  /** 0–1, for `jpg`. Default 1. */
  quality?: number;
  /**
   * Output pixels per point. Defaults to the device's pixel ratio.
   * The original Flutter package defaults to 3.
   */
  pixelRatio?: number;
}

export type FeedbackButtonSide = 'left' | 'right';

export interface FeedbackButtonOptions {
  /** Runs after the user submits feedback opened from the side button. */
  onFeedback: OnFeedbackCallback;
  /** Edge the button starts on. The user can drag it to the other edge. Default `right`. */
  side?: FeedbackButtonSide;
  /** Where the button starts, from 0 (top) to 1 (bottom). Default `0.6`. */
  position?: number;
  /**
   * Whether the button shows. Default `true`. Change it to show or hide the
   * button, or call `setButtonVisible()` from `useFeedback()`.
   */
  visible?: boolean;
}

export interface FeedbackController {
  /** Open the feedback UI. `onFeedback` runs after the user submits. */
  show: (onFeedback: OnFeedbackCallback) => void;
  /** Close the feedback UI without submitting. */
  hide: () => void;
  isVisible: boolean;
  /**
   * Show or hide the side button (needs the provider's `button` prop). A later
   * change to `button.visible` overrides it.
   */
  setButtonVisible: (visible: boolean) => void;
  /** Whether the side button is set to show. Always false without the `button` prop. */
  isButtonVisible: boolean;
}
