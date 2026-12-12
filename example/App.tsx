// Drop this into a fresh Expo or React Native app (with react-native-svg and
// react-native-view-shot installed) to try the library.
import { useState } from 'react';
import {
  Button,
  Image,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  FeedbackProvider,
  useFeedback,
  type FeedbackFormProps,
  type UserFeedback,
} from 'react-native-better-feedback';

export default function App() {
  const [custom, setCustom] = useState(false);
  return (
    <FeedbackProvider
      feedbackForm={custom ? CategoryForm : undefined}
      translations={{ de: { submitButtonText: 'Senden', draw: 'Zeichnen' } }}
    >
      <Home custom={custom} onCustomChange={setCustom} />
    </FeedbackProvider>
  );
}

function Home(props: { custom: boolean; onCustomChange: (v: boolean) => void }) {
  const feedback = useFeedback();
  const [last, setLast] = useState<UserFeedback | null>(null);
  const [count, setCount] = useState(0);

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <Text style={styles.h1}>Feedback demo</Text>
      <Text>The counter keeps its value while the feedback UI is open: {count}</Text>
      <Button title="Increment" onPress={() => setCount((c) => c + 1)} />
      <TextInput placeholder="Some app input" style={styles.input} />
      <View style={styles.row}>
        <Text>Custom form</Text>
        <Switch value={props.custom} onValueChange={props.onCustomChange} />
      </View>

      <Button
        title="Give feedback"
        onPress={() =>
          feedback.show(async (fb) => {
            setLast(fb);
            // e.g. upload, or hand it to the share sheet:
            await Share.share({ message: fb.text });
          })
        }
      />

      {last && (
        <View style={styles.result}>
          <Text style={styles.h2}>Last feedback</Text>
          <Text>Text: {last.text || '(empty)'}</Text>
          {last.extra && <Text>Extra: {JSON.stringify(last.extra)}</Text>}
          <Image
            source={{ uri: `data:image/png;base64,${last.screenshot}` }}
            style={styles.shot}
            resizeMode="contain"
          />
        </View>
      )}
    </ScrollView>
  );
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
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  chip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: '#ccc' },
  result: { gap: 8 },
  shot: { width: '100%', height: 400, backgroundColor: '#eee' },
});
