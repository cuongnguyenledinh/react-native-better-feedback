jest.mock('react-native-view-shot', () => ({
  captureRef: jest.fn(async () => 'BASE64PNG'),
}));

// react-native-svg's native components don't load under Jest; render plain views.
jest.mock('react-native-svg', () => {
  const React = require('react');
  const { View } = require('react-native');
  const el = (name: string) => {
    const C = (props: object) => React.createElement(View, { ...props, testID: `svg-${name}` });
    C.displayName = name;
    return C;
  };
  return { __esModule: true, default: el('Svg'), Svg: el('Svg'), Path: el('Path'), G: el('G'), Circle: el('Circle') };
});
