import { useEffect, useRef, type ComponentRef, type ReactNode, type Ref } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import type { FeedbackExtra, FeedbackLogEntry, FeedbackMetadata } from '../types';

export const REPORT_WIDTH = 720;
const PADDING = 24;
const GAP = 12;
const MAX_SHOT_WIDTH = 260;
const MAX_LOGS = 40;
const MAX_LOG_LENGTH = 300;

export interface ReportData {
  text: string;
  /** Image URIs the Image component can load. */
  screenshots: string[];
  /** Width / height of the screenshots. */
  aspect: number;
  metadata: FeedbackMetadata;
  logs: FeedbackLogEntry[];
  extra?: FeedbackExtra;
}

interface Props {
  data: ReportData;
  /** Called once every screenshot has loaded (or failed to). */
  onReady: () => void;
  /** The view to capture. */
  viewRef: Ref<ComponentRef<typeof View>>;
}

function formatValue(value: unknown): string {
  if (value == null) return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (
    typeof value === 'object' &&
    'width' in value &&
    'height' in value &&
    Object.keys(value).length === 2
  ) {
    const { width, height } = value as { width: unknown; height: unknown };
    return `${width} × ${height}`;
  }
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toTimeString().slice(0, 8);
}

/**
 * A one-image summary of a report: text, screenshots, device details, extra
 * fields and recent logs. Rendered off screen and captured on submit.
 */
export function ReportCard({ data, onReady, viewRef }: Props) {
  const pending = useRef(data.screenshots.length);
  const readyRef = useRef(onReady);
  readyRef.current = onReady;

  useEffect(() => {
    if (data.screenshots.length === 0) readyRef.current();
  }, [data.screenshots.length]);

  const loaded = () => {
    pending.current -= 1;
    if (pending.current === 0) readyRef.current();
  };

  const n = Math.max(1, data.screenshots.length);
  // With one screenshot, put the details beside it instead of leaving the right half empty.
  const single = data.screenshots.length <= 1;
  const shotWidth = Math.min(MAX_SHOT_WIDTH, (REPORT_WIDTH - 2 * PADDING - (n - 1) * GAP) / n);
  const shotHeight = shotWidth / (data.aspect || 0.5);
  const logs = data.logs.slice(-MAX_LOGS);
  const extra = Object.entries(data.extra ?? {});

  return (
    <View ref={viewRef} collapsable={false} style={styles.card}>
      <Text style={styles.title}>Feedback</Text>
      <Text style={styles.meta}>{new Date(data.metadata.timestamp).toString()}</Text>
      <View style={styles.description}>
        <Text style={styles.descriptionLabel}>Description</Text>
        <Text style={[styles.text, !data.text && styles.empty]}>
          {data.text || 'No description given.'}
        </Text>
      </View>

      <View style={single ? styles.side : undefined}>
      <View style={styles.shots}>
        {data.screenshots.map((uri, i) => (
          <View key={i} style={styles.shotWrap}>
            <Image
              testID="feedback-report-screenshot"
              source={{ uri }}
              // Android fades images in; the card would be captured mid-fade.
              fadeDuration={0}
              style={[styles.shot, { width: shotWidth, height: shotHeight }]}
              onLoad={loaded}
              onError={loaded}
            />
            {data.screenshots.length > 1 && <Text style={styles.meta}>{i + 1}</Text>}
          </View>
        ))}
      </View>

      <View style={single ? styles.sideInfo : undefined}>
        {extra.length > 0 && (
          <Section title="Details">
            {extra.map(([k, v]) => (
              <Row key={k} label={k} value={formatValue(v)} narrow={single} />
            ))}
          </Section>
        )}

        <Section title="Device">
          {Object.entries(data.metadata).map(([k, v]) => (
            <Row key={k} label={k} value={formatValue(v)} narrow={single} />
          ))}
        </Section>
      </View>
      </View>

      {logs.length > 0 && (
        <Section
          title={
            data.logs.length > logs.length
              ? `Logs (last ${logs.length} of ${data.logs.length})`
              : `Logs (${logs.length})`
          }
        >
          {logs.map((l, i) => {
            const message =
              l.message.length > MAX_LOG_LENGTH ? `${l.message.slice(0, MAX_LOG_LENGTH)}…` : l.message;
            const data_ = l.data ? ` ${formatValue(l.data)}` : '';
            return (
              <Text key={i} style={[styles.mono, levelStyle[l.level]]}>
                {formatTime(l.timestamp)} [{l.level}] {message}
                {data_}
              </Text>
            );
          })}
        </Section>
      )}
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.heading}>{title}</Text>
      {children}
    </View>
  );
}

function Row({ label, value, narrow }: { label: string; value: string; narrow?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.mono, styles.label, narrow && styles.labelNarrow]}>{label}</Text>
      <Text style={[styles.mono, styles.value]}>{value}</Text>
    </View>
  );
}

const mono = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

const levelStyle = StyleSheet.create({
  log: {},
  info: {},
  debug: { color: '#757575' },
  warn: { color: '#B26A00' },
  error: { color: '#C62828' },
  breadcrumb: { color: '#1565C0' },
});

const styles = StyleSheet.create({
  card: {
    width: REPORT_WIDTH,
    padding: PADDING,
    backgroundColor: '#FFFFFF',
    gap: 8,
  },
  title: { fontSize: 22, fontWeight: '700', color: '#111111' },
  description: {
    marginTop: 8,
    padding: 14,
    borderRadius: 8,
    backgroundColor: '#F4F7FB',
    borderLeftWidth: 4,
    borderLeftColor: '#1E88E5',
    gap: 4,
  },
  descriptionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1E88E5',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  text: { fontSize: 17, lineHeight: 24, color: '#111111' },
  empty: { color: '#9E9E9E', fontStyle: 'italic' },
  meta: { fontSize: 12, color: '#757575' },
  shots: { flexDirection: 'row', gap: GAP, marginTop: 8 },
  shotWrap: { alignItems: 'center', gap: 4 },
  shot: { borderWidth: 1, borderColor: '#DDDDDD', borderRadius: 6, backgroundColor: '#F2F2F2' },
  section: { marginTop: 12, gap: 3 },
  heading: { fontSize: 15, fontWeight: '700', color: '#111111', marginBottom: 2 },
  row: { flexDirection: 'row', gap: 12 },
  label: { width: 160, color: '#757575' },
  labelNarrow: { width: 130 },
  side: { flexDirection: 'row', gap: 20, alignItems: 'flex-start' },
  sideInfo: { flex: 1, marginTop: 8 },
  value: { flex: 1 },
  mono: { fontFamily: mono, fontSize: 11, color: '#222222' },
});
