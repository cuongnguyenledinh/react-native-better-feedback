import { createContext, useContext } from 'react';
import type { FeedbackController } from './types';

export const FeedbackContext = createContext<FeedbackController | null>(null);

/** Open and close the feedback UI. Must be used inside `<FeedbackProvider>`. */
export function useFeedback(): FeedbackController {
  const controller = useContext(FeedbackContext);
  if (!controller) {
    throw new Error('useFeedback() must be used inside <FeedbackProvider>.');
  }
  return controller;
}
