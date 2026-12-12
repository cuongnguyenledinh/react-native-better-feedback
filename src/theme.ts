import type { FeedbackTheme } from './types';

const drawColors = ['#E53935', '#43A047', '#1E88E5', '#FDD835', '#000000'];

export const defaultLightTheme: FeedbackTheme = {
  background: '#9E9E9E',
  appBackground: '#FFFFFF',
  sheetColor: '#FFFFFF',
  foregroundColor: '#1C1B1F',
  mutedColor: '#757575',
  controlsColor: '#FFFFFF',
  activeColor: '#1E88E5',
  drawColors,
  strokeWidth: 5,
  inputBackground: '#F2F2F2',
  buttonColor: '#1E88E5',
  buttonTextColor: '#FFFFFF',
};

export const defaultDarkTheme: FeedbackTheme = {
  background: '#424242',
  appBackground: '#FFFFFF',
  sheetColor: '#212121',
  foregroundColor: '#F5F5F5',
  mutedColor: '#9E9E9E',
  controlsColor: '#303030',
  activeColor: '#64B5F6',
  drawColors: ['#EF5350', '#66BB6A', '#64B5F6', '#FFEE58', '#FFFFFF'],
  strokeWidth: 5,
  inputBackground: '#303030',
  buttonColor: '#64B5F6',
  buttonTextColor: '#0D1B2A',
};
