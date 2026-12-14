import { useState } from 'react';
import { Button, Text, TextInput, View } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { captureRef } from 'react-native-view-shot';
import {
  FeedbackProvider,
  addBreadcrumb,
  clearLogs,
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

beforeEach(() => {
  jest.mocked(captureRef).mockClear();
  clearLogs();
});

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
  expect(onFeedback).toHaveBeenCalledWith(
    expect.objectContaining({
      text: 'It broke',
      screenshot: 'BASE64PNG',
      extra: undefined,
    }),
  );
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
  expect(onFeedback).toHaveBeenCalledWith(
    expect.objectContaining({
      text: 'Dark mode please',
      screenshot: 'BASE64PNG',
      extra: { category: 'idea' },
    }),
  );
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

    expect(onButtonFeedback).toHaveBeenCalledWith(
      expect.objectContaining({
        text: 'Typo',
        screenshot: 'BASE64PNG',
        extra: undefined,
      }),
    );
    expect(onFeedback).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Send feedback')).toBeTruthy();
  });

  it('uses the openFeedback string as its label', async () => {
    await setup({ button: { onFeedback: () => {} }, localization: { openFeedback: 'Feedback geben' } });
    expect(screen.getByLabelText('Feedback geben')).toBeTruthy();
  });
});

describe('report contents', () => {
  const submitEmpty = async () => {
    await fireEvent.press(screen.getByText('Submit'));
    await settle();
  };

  it('includes device metadata and values from the metadata prop', async () => {
    const { onFeedback } = await setup({
      metadata: async () => ({ appVersion: '2.1.0', screen: 'Home' }),
    });
    await fireEvent.press(screen.getByText('Give feedback'));
    await submitEmpty();

    const { metadata } = onFeedback.mock.calls[0][0] as UserFeedback;
    expect(metadata).toMatchObject({
      platform: 'ios',
      locale: 'en',
      appVersion: '2.1.0',
      screen: 'Home',
    });
    expect(typeof metadata.osVersion).toBe('string');
    // App values with common names don't replace the built-in sizes.
    expect(metadata.screenSize).toEqual(expect.objectContaining({ width: expect.any(Number) }));
    expect(new Date(metadata.timestamp).getTime()).not.toBeNaN();
  });

  it('still submits when the metadata prop throws', async () => {
    const { onFeedback } = await setup({
      metadata: () => {
        throw new Error('no user');
      },
    });
    await fireEvent.press(screen.getByText('Give feedback'));
    await submitEmpty();

    const { metadata } = onFeedback.mock.calls[0][0] as UserFeedback;
    expect(metadata.metadataError).toBe('no user');
  });

  it('sends breadcrumbs, and console output only when enabled', async () => {
    const spy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { onFeedback } = await setup();
    addBreadcrumb('Opened settings', { tab: 'privacy' });
    console.warn('not recorded');
    await fireEvent.press(screen.getByText('Give feedback'));
    await submitEmpty();
    spy.mockRestore();

    const { logs } = onFeedback.mock.calls[0][0] as UserFeedback;
    expect(logs).toEqual([
      expect.objectContaining({
        level: 'breadcrumb',
        message: 'Opened settings',
        data: { tab: 'privacy' },
      }),
    ]);
  });

  it('records console output with logs.console', async () => {
    const spy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const { onFeedback } = await setup({ logs: { console: true, maxEntries: 2 } });
    console.warn('first');
    console.warn('second', { code: 42 });
    console.warn(new Error('third'));
    await fireEvent.press(screen.getByText('Give feedback'));
    await submitEmpty();
    // Still printed, not swallowed.
    expect(spy).toHaveBeenCalledWith('first');
    spy.mockRestore();

    const { logs } = onFeedback.mock.calls[0][0] as UserFeedback;
    expect(logs.map((l) => [l.level, l.message.split('\n')[0]])).toEqual([
      ['warn', 'second {"code":42}'],
      ['warn', 'Error: third'],
    ]);
  });

  it('collects several screenshots with Add screenshot', async () => {
    jest
      .mocked(captureRef)
      .mockResolvedValueOnce('SHOT1')
      .mockResolvedValueOnce('SHOT2')
      .mockResolvedValueOnce('SHOT3');
    const { onFeedback } = await setup();
    await fireEvent.press(screen.getByText('Give feedback'));

    await act(async () => {
      await fireEvent.press(screen.getByLabelText('Add screenshot'));
      await settle();
    });
    // Switches to navigate so the user can go to the next screen.
    expect(screen.getByLabelText('Navigate')).toBeSelected();
    expect(screen.getByText('1')).toBeTruthy();

    await act(async () => {
      await fireEvent.press(screen.getByLabelText('Add screenshot'));
      await settle();
    });
    await submitEmpty();

    expect(onFeedback).toHaveBeenCalledWith(
      expect.objectContaining({ screenshot: 'SHOT1', screenshots: ['SHOT1', 'SHOT2', 'SHOT3'] }),
    );
  });

  it('stops offering Add screenshot at maxScreenshots', async () => {
    await setup({ maxScreenshots: 2 });
    await fireEvent.press(screen.getByText('Give feedback'));
    await act(async () => {
      await fireEvent.press(screen.getByLabelText('Add screenshot'));
      await settle();
    });
    expect(screen.getByLabelText('Add screenshot')).toBeDisabled();
  });

  it('hides Add screenshot when maxScreenshots is 1', async () => {
    await setup({ maxScreenshots: 1 });
    await fireEvent.press(screen.getByText('Give feedback'));
    expect(screen.queryByLabelText('Add screenshot')).toBeNull();
  });
});

describe('report image', () => {
  it('is not created unless reportImage is set', async () => {
    const { onFeedback } = await setup();
    await fireEvent.press(screen.getByText('Give feedback'));
    await fireEvent.press(screen.getByText('Submit'));
    await settle();
    expect(captureRef).toHaveBeenCalledTimes(1);
    expect(onFeedback.mock.calls[0][0]).not.toHaveProperty('reportImage');
  });

  it('renders text, screenshots, details and logs into one image', async () => {
    jest.mocked(captureRef).mockResolvedValueOnce('SHOT').mockResolvedValueOnce('REPORT');
    const { onFeedback } = await setup({
      reportImage: true,
      metadata: () => ({ appVersion: '3.0.0' }),
    });
    addBreadcrumb('Opened cart');
    await fireEvent.press(screen.getByText('Give feedback'));
    await fireEvent.changeText(screen.getByPlaceholderText('Describe the problem or idea'), 'Price is wrong');
    await fireEvent.press(screen.getByText('Submit'));

    // The card is rendered off screen; wait for it, then let its screenshot load.
    const card = await screen.findByText('Device');
    expect(screen.getAllByText('Price is wrong').length).toBeGreaterThan(0);
    expect(screen.getByText('Description')).toBeTruthy();
    expect(screen.getByText('3.0.0')).toBeTruthy();
    expect(screen.getByText(/\[breadcrumb\] Opened cart/)).toBeTruthy();
    const shot = screen.getByTestId('feedback-report-screenshot');
    expect(shot.props.source).toEqual({ uri: 'data:image/png;base64,SHOT' });
    await fireEvent(shot, 'load');
    await settle();

    expect(card).not.toBeOnTheScreen();
    expect(captureRef).toHaveBeenCalledTimes(2);
    expect(onFeedback).toHaveBeenCalledWith(
      expect.objectContaining({ screenshot: 'SHOT', reportImage: 'REPORT' }),
    );
  });

  it('still sends the report if the image cannot be created', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest
      .mocked(captureRef)
      .mockResolvedValueOnce('SHOT')
      .mockRejectedValueOnce(new Error('view-shot failed'));
    const { onFeedback } = await setup({ reportImage: true });
    await fireEvent.press(screen.getByText('Give feedback'));
    await fireEvent.press(screen.getByText('Submit'));
    await screen.findByText('Device');
    await fireEvent(screen.getByTestId('feedback-report-screenshot'), 'load');
    await settle();
    warn.mockRestore();

    expect(onFeedback).toHaveBeenCalledWith(
      expect.objectContaining({ screenshot: 'SHOT', reportImage: undefined }),
    );
  });
});

describe('side button visibility', () => {
  function ButtonToggles() {
    const feedback = useFeedback();
    return (
      <View>
        <Text>Button visible: {String(feedback.isButtonVisible)}</Text>
        <Button title="Show button" onPress={() => feedback.setButtonVisible(true)} />
        <Button title="Hide button" onPress={() => feedback.setButtonVisible(false)} />
      </View>
    );
  }

  async function renderWith(button: FeedbackProviderProps['button']) {
    const result = await render(
      <FeedbackProvider locale="en" button={button}>
        <ButtonToggles />
      </FeedbackProvider>,
    );
    await fireEvent(result.root!, 'layout', layout);
    return result;
  }

  it('is hidden with visible: false', async () => {
    await renderWith({ onFeedback: () => {}, visible: false });
    expect(screen.queryByLabelText('Send feedback')).toBeNull();
    expect(screen.getByText('Button visible: false')).toBeTruthy();
  });

  it('can be shown and hidden from code', async () => {
    await renderWith({ onFeedback: () => {}, visible: false });
    await fireEvent.press(screen.getByText('Show button'));
    expect(screen.getByLabelText('Send feedback')).toBeTruthy();
    expect(screen.getByText('Button visible: true')).toBeTruthy();

    await fireEvent.press(screen.getByText('Hide button'));
    expect(screen.queryByLabelText('Send feedback')).toBeNull();
  });

  it('follows changes to the visible prop', async () => {
    const onFeedback = () => {};
    const { rerender } = await renderWith({ onFeedback, visible: true });
    expect(screen.getByLabelText('Send feedback')).toBeTruthy();

    await rerender(
      <FeedbackProvider locale="en" button={{ onFeedback, visible: false }}>
        <ButtonToggles />
      </FeedbackProvider>,
    );
    expect(screen.queryByLabelText('Send feedback')).toBeNull();
  });

  it('reports false without the button prop', async () => {
    await renderWith(undefined);
    expect(screen.getByText('Button visible: false')).toBeTruthy();
  });
});
