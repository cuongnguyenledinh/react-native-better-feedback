import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { FeedbackFormProps } from '../types';

/** The built-in form: one text field and a submit button. */
export function DefaultFeedbackForm({ submit, isSubmitting, theme, localization: t }: FeedbackFormProps) {
  const [text, setText] = useState('');

  const onSubmit = () => {
    submit(text).catch((e) => console.warn('[react-native-better-feedback] submit failed', e));
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.title, { color: theme.foregroundColor }]}>
        {t.feedbackDescriptionText}
      </Text>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={t.placeholder}
        placeholderTextColor={theme.mutedColor}
        multiline
        textAlignVertical="top"
        style={[
          styles.input,
          { color: theme.foregroundColor, backgroundColor: theme.inputBackground },
        ]}
      />
      <Pressable
        accessibilityRole="button"
        disabled={isSubmitting}
        onPress={onSubmit}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: theme.buttonColor, opacity: pressed || isSubmitting ? 0.7 : 1 },
        ]}
      >
        {isSubmitting ? (
          <ActivityIndicator color={theme.buttonTextColor} />
        ) : (
          <Text style={[styles.buttonText, { color: theme.buttonTextColor }]}>
            {t.submitButtonText}
          </Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, gap: 12 },
  title: { fontSize: 17, fontWeight: '600' },
  input: { flex: 1, minHeight: 56, borderRadius: 12, padding: 12, fontSize: 15 },
  button: { height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 16, fontWeight: '600' },
});
