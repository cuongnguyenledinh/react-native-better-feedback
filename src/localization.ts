import type { FeedbackLocalization } from './types';

export const en: FeedbackLocalization = {
  feedbackDescriptionText: "What's wrong?",
  placeholder: 'Describe the problem or idea',
  submitButtonText: 'Submit',
  draw: 'Draw',
  navigate: 'Navigate',
  undo: 'Undo',
  clear: 'Clear',
  close: 'Close',
  openFeedback: 'Send feedback',
  addScreenshot: 'Add screenshot',
};

/**
 * Pick strings for a locale such as `de-DE`: tries the full tag, then the
 * language, then English. Missing keys fall back to English.
 */
export function resolveLocalization(
  locale: string | undefined,
  translations: Record<string, Partial<FeedbackLocalization>> = {},
  overrides: Partial<FeedbackLocalization> = {},
): FeedbackLocalization {
  const tag = locale?.replace('_', '-');
  const lang = tag?.split('-')[0];
  const fromLocale =
    (tag && translations[tag]) || (lang && translations[lang]) || translations.en || {};
  return { ...en, ...fromLocale, ...overrides };
}
