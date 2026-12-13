# react-native-better-feedback

[![npm](https://img.shields.io/npm/v/react-native-better-feedback)](https://www.npmjs.com/package/react-native-better-feedback) [![CI](https://github.com/cuongnguyenledinh/react-native-better-feedback/actions/workflows/ci.yml/badge.svg)](https://github.com/cuongnguyenledinh/react-native-better-feedback/actions/workflows/ci.yml) [![license](https://img.shields.io/npm/l/react-native-better-feedback)](LICENSE)

Let users report bugs and ideas by **drawing on a screenshot of your app** and adding a note. You get back the text, an annotated PNG and any extra fields you collect.

Inspired by Flutter's [`feedback`](https://pub.dev/packages/feedback) package, rebuilt for React Native. It works in Expo with no config plugin needed.

- The app shrinks into a preview. The user can keep using it (**Navigate**) or annotate it (**Draw**).
- Drawing tools: colors, undo and clear.
- A draggable bottom sheet holds a text field, or a form you supply.
- The screenshot includes the drawings but not the feedback UI.
- Light and dark themes, overridable strings, and Android back-button handling.
- Your app stays mounted the whole time, so no state is lost.

## Install

```sh
# Expo
npx expo install react-native-better-feedback react-native-svg react-native-view-shot

# Bare React Native
npm install react-native-better-feedback react-native-svg react-native-view-shot
cd ios && pod install
```

Requires React Native 0.72+, `react-native-svg` 13+ and `react-native-view-shot` 3.6+. Works in Expo Go.

## Usage

Wrap the root of your app. Put it **outside** your navigation container.

```tsx
import { FeedbackProvider, useFeedback } from 'react-native-better-feedback';

export default function App() {
  return (
    <FeedbackProvider>
      <NavigationContainer>{/* ... */}</NavigationContainer>
    </FeedbackProvider>
  );
}

function SettingsScreen() {
  const feedback = useFeedback();
  return (
    <Button
      title="Send feedback"
      onPress={() =>
        feedback.show(async ({ text, screenshot, extra }) => {
          // screenshot is base64 PNG by default
          await uploadFeedback(text, screenshot, extra);
        })
      }
    />
  );
}
```

The callback runs after the user taps Submit. The overlay is already closing at that point. If the user closes the overlay instead, the callback never runs.

### Side button

To let users send feedback from any screen, turn on the side button. It's a small tab on the edge of the screen. Tapping it opens the feedback UI. Users can drag it up and down, or across to the other edge.

```tsx
<FeedbackProvider button={{ onFeedback: (fb) => uploadFeedback(fb) }}>
```

The button hides while the feedback UI is open, so it never shows up in the screenshot. To hide it, for example in production builds, leave the `button` prop out.

## API

### `useFeedback()`

| Member | Description |
| --- | --- |
| `show(onFeedback)` | Opens the feedback UI. `onFeedback(feedback: UserFeedback)` can be async. |
| `hide()` | Closes it without submitting. |
| `isVisible` | Whether the UI is open. |

### `UserFeedback`

| Field | Type | Description |
| --- | --- | --- |
| `text` | `string` | What the user typed. |
| `screenshot` | `string` | Base64 (default), a `file://` URI or a data URI, depending on `screenshot.result`. |
| `extra` | `Record<string, unknown>?` | Values a custom form passed to `submit`. |

### `<FeedbackProvider>` props

| Prop | Default | Description |
| --- | --- | --- |
| `mode` | `'draw'` | Mode the UI opens in: `'draw'` or `'navigate'`. |
| `theme` | light defaults | `Partial<FeedbackTheme>` used in light mode. |
| `darkTheme` | `theme`, then dark defaults | `Partial<FeedbackTheme>` used in dark mode. |
| `themeMode` | `'system'` | `'system'`, `'light'` or `'dark'`. |
| `locale` | device locale | e.g. `'de-DE'`. Matching tries the full tag, then the language, then English. |
| `translations` | `{}` | `{ de: {...}, 'pt-BR': {...} }`. Missing keys fall back to English. |
| `localization` | — | Overrides applied on top of the chosen translation. |
| `feedbackForm` | text form | `ComponentType<FeedbackFormProps>`. See below. |
| `screenshot` | `{ result: 'base64', format: 'png' }` | `{ result?: 'base64' \| 'tmpfile' \| 'data-uri', format?: 'png' \| 'jpg', quality?, pixelRatio? }` |
| `button` | — | `{ onFeedback, side?: 'left' \| 'right', position? }`. Shows the side button. `side` defaults to `'right'`; `position` is where it starts, from 0 (top) to 1 (bottom), default `0.6`. |
| `insets` | `{ top: 50, bottom: 20 }` on iOS, `{ top: status bar, bottom: 16 }` on Android | Safe-area space to keep free. Pass `useSafeAreaInsets()` from react-native-safe-area-context if you use it. |

**`FeedbackTheme`** fields:
- `background`, `appBackground` (fills in behind your app; set it to your app's background color), `sheetColor`, `foregroundColor`, `mutedColor`, `controlsColor`, `activeColor`
- `drawColors` (a `string[]`), `strokeWidth`
- `inputBackground`, `buttonColor`, `buttonTextColor`

**`FeedbackLocalization`** keys:
- `feedbackDescriptionText`, `placeholder`, `submitButtonText`
- `draw`, `navigate`, `undo`, `clear`, `close`
- `openFeedback` (the side button's accessibility label)

### Custom form

```tsx
function BugForm({ submit, isSubmitting }: FeedbackFormProps) {
  const [severity, setSeverity] = useState('low');
  const [text, setText] = useState('');
  return (
    <>
      <SeverityPicker value={severity} onChange={setSeverity} />
      <TextInput value={text} onChangeText={setText} multiline />
      <Button title="Send" disabled={isSubmitting} onPress={() => submit(text, { severity })} />
    </>
  );
}

<FeedbackProvider feedbackForm={BugForm}>…</FeedbackProvider>
```

Define the form component at module level. An inline `feedbackForm={(p) => …}` is a new component on every render, so React would remount it and wipe what the user typed.

`submit(text, extra?)` captures the screenshot, closes the UI and calls your `show()` callback. If the capture fails, it rejects and leaves the UI open.

## Recipes

**Upload with `fetch`:**

```ts
feedback.show(async ({ text, screenshot }) => {
  const body = new FormData();
  body.append('text', text);
  body.append('screenshot', { uri: `data:image/png;base64,${screenshot}`, name: 'feedback.png', type: 'image/png' } as any);
  await fetch('https://example.com/feedback', { method: 'POST', body });
});
```

**Share it** (use `screenshot={{ result: 'tmpfile' }}`):

```ts
feedback.show(({ text, screenshot }) => Share.share({ message: text, url: screenshot }));
```

**Add device and app info:** merge values from `react-native-device-info` or `expo-device` into what you send.

## Behavior notes

- **Android back button:** in Draw mode it undoes the last stroke. With nothing left to undo, it switches to Navigate. In Navigate it closes the UI.
- **Keyboard:** the sheet moves above the keyboard on iOS and Android, whether or not Android resizes the window for it (edge-to-edge apps on Android 15+ don't). While the UI is open, the app preview keeps its size even if Android resizes the window. The keyboard is closed before the screenshot is taken.
- **`pixelRatio`:** sets output pixels per point (the Flutter package defaults to 3). If unset, the device's pixel ratio is used.

## Limitations

- React Native `Modal`s render above everything, including this overlay and the side button. Close them before calling `show()`, or render the dialog as a normal view. Flutter's `showDialog` has the same issue.
- Some native views can come out blank in the screenshot, notably `SurfaceView`/`TextureView`-based maps, video and camera views on Android. This is a `react-native-view-shot` limitation.
- Not supported on web.

## Development

```sh
npm install
npm run typecheck
npm test        # Jest + React Native Testing Library
npm run build   # builds lib/ with react-native-builder-bob
```

### Example app

`example/` is an Expo app that bundles the library straight from `src/`, so edits show up with Fast Refresh. It runs in Expo Go, with no native build needed.

```sh
cd example
npm install
npx expo start --ios   # or --android
```

## Credits

The idea, UX and API shape come from [ueman/feedback](https://github.com/ueman/feedback) for Flutter. This is an independent React Native implementation.

## License

[MIT](LICENSE)
