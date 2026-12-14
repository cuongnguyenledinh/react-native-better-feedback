// Example app for react-native-better-feedback. Run it with `npx expo start`.
import { useState } from 'react';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import {
  Alert,
  Button,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  FeedbackProvider,
  addBreadcrumb,
  useFeedback,
  type FeedbackFormProps,
  type UserFeedback,
} from 'react-native-better-feedback';

// A file path rather than base64, so the screenshot can be saved to Photos.
const screenshotOptions = { result: 'tmpfile' } as const;
const logOptions = { console: true };
// A real app would add its version, build and user here, e.g. from expo-application.
const metadata = () => ({ appVersion: '1.0.0', screen: 'Home' });

export default function App() {
  const [custom, setCustom] = useState(false);
  const [last, setLast] = useState<UserFeedback | null>(null);
  return (
    <FeedbackProvider
      button={{ onFeedback: setLast }}
      logs={logOptions}
      metadata={metadata}
      reportImage
      feedbackForm={custom ? CategoryForm : undefined}
      screenshot={screenshotOptions}
      translations={{ de: { submitButtonText: 'Senden', draw: 'Zeichnen' } }}
    >
      <Home custom={custom} onCustomChange={setCustom} last={last} onFeedback={setLast} />
    </FeedbackProvider>
  );
}

function Home(props: {
  custom: boolean;
  onCustomChange: (v: boolean) => void;
  last: UserFeedback | null;
  onFeedback: (fb: UserFeedback) => void;
}) {
  const feedback = useFeedback();
  const { last } = props;
  const [count, setCount] = useState(0);

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text style={styles.h1}>Feedback demo</Text>
      <Text>The counter keeps its value while the feedback UI is open: {count}</Text>
      <Button
        title="Increment"
        onPress={() => {
          addBreadcrumb('Tapped Increment', { count: count + 1 });
          setCount((c) => c + 1);
        }}
      />
      <Button title="Log a warning" onPress={() => console.warn('Something looks off', { count })} />
      <TextInput placeholder="Some app input" style={styles.input} />
      <View style={styles.row}>
        <Text>Feedback button</Text>
        <Switch value={feedback.isButtonVisible} onValueChange={feedback.setButtonVisible} />
      </View>
      <View style={styles.row}>
        <Text>Custom form</Text>
        <Switch value={props.custom} onValueChange={props.onCustomChange} />
      </View>

      <Button
        title="Give feedback"
        onPress={() =>
          feedback.show((fb) => {
            // A real app would upload it here.
            props.onFeedback(fb);
          })
        }
      />

      {last && (
        <View style={styles.result}>
          <Text style={styles.h2}>Last feedback</Text>
          <Text>Text: {last.text || '(empty)'}</Text>
          {last.extra && <Text>Extra: {JSON.stringify(last.extra)}</Text>}
          {last.reportImage && (
            <>
              <Text style={styles.h3}>Report image</Text>
              <SaveImageButton uri={last.reportImage} title="Save report image" />
              <Image source={{ uri: last.reportImage }} style={styles.report} resizeMode="contain" />
            </>
          )}
          <Text style={styles.h3}>Logs ({last.logs.length})</Text>
          {last.logs.map((l, i) => (
            <Text key={i} style={styles.mono}>
              {new Date(l.timestamp).toLocaleTimeString()} [{l.level}] {l.message}
            </Text>
          ))}
          <Text style={styles.h3}>Metadata</Text>
          <Text style={styles.mono}>{JSON.stringify(last.metadata, null, 2)}</Text>
          <Text style={styles.h3}>Screenshots ({last.screenshots.length})</Text>
          {last.screenshots.map((uri, i) => (
            <View key={uri} style={styles.result}>
              <SaveImageButton uri={uri} title={`Save image ${i + 1}`} />
              <Image source={{ uri }} style={styles.shot} resizeMode="contain" />
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

/** Saves the screenshot to the photo library, asking for add-only access first. */
function SaveImageButton({ uri, title = 'Save image' }: { uri: string; title?: string }) {
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const { granted } = await requestPermissionsAsync(true);
      if (!granted) {
        Alert.alert('No access to Photos', 'Allow adding photos in Settings to save screenshots.');
        return;
      }
      await Asset.create(uri);
      Alert.alert('Saved', 'The screenshot is in your photo library.');
    } catch (e) {
      Alert.alert('Could not save', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return <Button title={saving ? 'Saving…' : title} disabled={saving} onPress={save} />;
}

/** A custom form: pick a category, then describe it. */
function CategoryForm({ submit, isSubmitting, theme }: FeedbackFormProps) {
  const [category, setCategory] = useState<'bug' | 'idea'>('bug');
  const [text, setText] = useState('');
  return (
    <View style={{ flex: 1, gap: 10 }}>
      <View style={styles.row}>
        {(['bug', 'idea'] as const).map((c) => (
          <Pressable
            key={c}
            onPress={() => setCategory(c)}
            style={[styles.chip, category === c && { backgroundColor: theme.activeColor }]}
          >
            <Text>{c === 'bug' ? 'Bug' : 'Idea'}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="Tell us more"
        multiline
        style={[styles.input, { flex: 1 }]}
      />
      <Button
        title={isSubmitting ? 'Sending…' : 'Send'}
        disabled={isSubmitting}
        onPress={() => submit(text, { category })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 24, paddingTop: 72, gap: 16 },
  h1: { fontSize: 28, fontWeight: '700' },
  h2: { fontSize: 18, fontWeight: '600' },
  h3: { fontSize: 15, fontWeight: '600', marginTop: 8 },
  mono: { fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontSize: 11 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: '#ccc' },
  result: { gap: 8 },
  shot: { width: '100%', height: 400, backgroundColor: '#eee' },
  report: { width: '100%', aspectRatio: 0.5, backgroundColor: '#eee' },
});
