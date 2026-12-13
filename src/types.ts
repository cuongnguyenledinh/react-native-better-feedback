import type { ComponentType } from 'react';
import type { ColorValue } from 'react-native';

/** Whether touches go to the app (`navigate`) or draw on it (`draw`). */
export type FeedbackMode = 'draw' | 'navigate';

export type ThemeMode = 'system' | 'light' | 'dark';

/** Free-form values a custom feedback form can attach to the result. */
export type FeedbackExtra = Record<string, unknown>;

export interface UserFeedback {
  /** The text the user entered. */
  text: string;
  /**
   * The annotated screenshot. Its shape depends on the provider's
   * `screenshot.result` option: base64 (default), a temp-file URI or a data URI.
   */
  screenshot: string;
  /** Extra values supplied by a custom feedback form. */
  extra?: FeedbackExtra;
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
}

export interface FeedbackController {
  /** Open the feedback UI. `onFeedback` runs after the user submits. */
  show: (onFeedback: OnFeedbackCallback) => void;
  /** Close the feedback UI without submitting. */
  hide: () => void;
  isVisible: boolean;
}
