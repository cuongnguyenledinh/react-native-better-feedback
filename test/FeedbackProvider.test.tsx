import { useState } from 'react';
import { Button, Text, TextInput, View } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { captureRef } from 'react-native-view-shot';
import {
  FeedbackProvider,
  useFeedback,
  type FeedbackFormProps,
  type FeedbackProviderProps,
  type UserFeedback,
} from '../src';

const layout = { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 844 } } };

function App({ onFeedback }: { onFeedback: (fb: UserFeedback) => void }) {
  const feedback = useFeedback();
  const [count, setCount] = useState(0);
  return (
    <View>
      <Text>Count: {count}</Text>
      <Button title="Increment" onPress={() => setCount((c) => c + 1)} />
      <Button title="Give feedback" onPress={() => feedback.show(onFeedback)} />
    </View>
  );
}

async function setup(props: Partial<FeedbackProviderProps> = {}) {
  const onFeedback = jest.fn();
  const { root } = await render(
    <FeedbackProvider locale="en" {...props}>
      <App onFeedback={onFeedback} />
    </FeedbackProvider>,
  );
  // The provider sizes the preview from its root view's layout.
  await fireEvent(root!, 'layout', layout);
  return { onFeedback };
}

/**
 * Let async work finish inside act: submitting waits two frames before the
 * capture, then the close animation runs for 250ms.
 */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 500)));
const isClosed = () => screen.queryByLabelText('Close') === null;

beforeEach(() => jest.mocked(captureRef).mockClear());

it('throws when useFeedback is used outside the provider', async () => {
  const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
  await expect(render(<App onFeedback={() => {}} />)).rejects.toThrow(/FeedbackProvider/);
  spy.mockRestore();
});

it('opens the feedback UI and keeps the app mounted', async () => {
  await setup();
  await fireEvent.press(screen.getByText('Increment'));
  expect(screen.queryByPlaceholderText('Describe the problem or idea')).toBeNull();

  await fireEvent.press(screen.getByText('Give feedback'));

  expect(screen.getByPlaceholderText('Describe the problem or idea')).toBeTruthy();
  expect(screen.getByLabelText('Draw')).toBeTruthy();
  expect(screen.getByLabelText('Navigate')).toBeTruthy();
  expect(screen.getByText('Count: 1')).toBeTruthy();
});

it('submits the text and screenshot, then closes', async () => {
  const { onFeedback } = await setup();
  await fireEvent.press(screen.getByText('Give feedback'));
  await fireEvent.changeText(screen.getByPlaceholderText('Describe the problem or idea'), 'It broke');
  await fireEvent.press(screen.getByText('Submit'));

  await settle();
  expect(onFeedback).toHaveBeenCalledWith({
    text: 'It broke',
    screenshot: 'BASE64PNG',
    extra: undefined,
  });
  expect(captureRef).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ result: 'base64', format: 'png' }),
  );
  expect(isClosed()).toBe(true);
});

it('passes screenshot options to view-shot', async () => {
  const { onFeedback } = await setup({ screenshot: { result: 'tmpfile', format: 'jpg', quality: 0.8 } });
  await fireEvent.press(screen.getByText('Give feedback'));
  await fireEvent.press(screen.getByText('Submit'));

  await settle();
  expect(onFeedback).toHaveBeenCalled();
  expect(captureRef).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({ result: 'tmpfile', format: 'jpg', quality: 0.8 }),
  );
  expect(isClosed()).toBe(true);
});

it('closes without calling back when the user taps close', async () => {
  const { onFeedback } = await setup();
  await fireEvent.press(screen.getByText('Give feedback'));
  await fireEvent.press(screen.getByLabelText('Close'));
  await settle();

  expect(isClosed()).toBe(true);
  expect(onFeedback).not.toHaveBeenCalled();
  expect(captureRef).not.toHaveBeenCalled();
});

it('renders a custom form and returns its extra fields', async () => {
  function Form({ submit, localization }: FeedbackFormProps) {
    const [text, setText] = useState('');
    return (
      <View>
        <TextInput placeholder="Custom" value={text} onChangeText={setText} />
        <Button
          title={localization.submitButtonText}
          onPress={() => submit(text, { category: 'idea' })}
        />
      </View>
    );
  }
  const { onFeedback } = await setup({ feedbackForm: Form });
  await fireEvent.press(screen.getByText('Give feedback'));
  await fireEvent.changeText(screen.getByPlaceholderText('Custom'), 'Dark mode please');
  // Keep the press and the async submit in one act scope.
  await act(async () => {
    await fireEvent.press(screen.getByText('Submit'));
    await settle();
  });
  expect(onFeedback).toHaveBeenCalledWith({
    text: 'Dark mode please',
    screenshot: 'BASE64PNG',
    extra: { category: 'idea' },
  });
  expect(isClosed()).toBe(true);
});

it('uses translations for the current locale', async () => {
  await setup({ locale: 'de', translations: { de: { submitButtonText: 'Senden' } } });
  await fireEvent.press(screen.getByText('Give feedback'));
  expect(screen.getByText('Senden')).toBeTruthy();
});

it('switches between draw and navigate modes', async () => {
  await setup();
  await fireEvent.press(screen.getByText('Give feedback'));
  expect(screen.getByLabelText('Draw')).toBeSelected();

  await fireEvent.press(screen.getByLabelText('Navigate'));
  expect(screen.getByLabelText('Navigate')).toBeSelected();
  expect(screen.getByLabelText('Draw')).not.toBeSelected();

  // In navigate mode the app inside the preview still responds.
  await fireEvent.press(screen.getByText('Increment'));
  expect(screen.getByText('Count: 1')).toBeTruthy();
});

describe('side button', () => {
  it('is not shown unless the button prop is set', async () => {
    await setup();
    expect(screen.queryByLabelText('Send feedback')).toBeNull();
  });

  it('opens feedback, hides while open and sends results to its callback', async () => {
    const onButtonFeedback = jest.fn();
    const { onFeedback } = await setup({ button: { onFeedback: onButtonFeedback } });

    await fireEvent.press(screen.getByLabelText('Send feedback'));
    expect(screen.getByLabelText('Close')).toBeTruthy();
    expect(screen.queryByLabelText('Send feedback')).toBeNull();

    await fireEvent.changeText(screen.getByPlaceholderText('Describe the problem or idea'), 'Typo');
    await fireEvent.press(screen.getByText('Submit'));
    await settle();

    expect(onButtonFeedback).toHaveBeenCalledWith({
      text: 'Typo',
      screenshot: 'BASE64PNG',
      extra: undefined,
    });
    expect(onFeedback).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Send feedback')).toBeTruthy();
  });

  it('uses the openFeedback string as its label', async () => {
    await setup({ button: { onFeedback: () => {} }, localization: { openFeedback: 'Feedback geben' } });
    expect(screen.getByLabelText('Feedback geben')).toBeTruthy();
  });
});
