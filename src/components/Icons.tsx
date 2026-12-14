import Svg, { Path } from 'react-native-svg';
import type { ColorValue } from 'react-native';

interface IconProps {
  color: ColorValue;
  size?: number;
}

function Icon({ d, color, size = 22 }: IconProps & { d: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={d}
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
}

export const CloseIcon = (p: IconProps) => <Icon {...p} d="M6 6l12 12M18 6L6 18" />;
export const PencilIcon = (p: IconProps) => (
  <Icon {...p} d="M4 20l4-1 11-11-3-3L5 16l-1 4zM14 6l3 3" />
);
export const PointerIcon = (p: IconProps) => (
  <Icon {...p} d="M5 3l14 7-6 2-2 6-6-15z" />
);
export const UndoIcon = (p: IconProps) => (
  <Icon {...p} d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3" />
);
export const TrashIcon = (p: IconProps) => (
  <Icon {...p} d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
);
export const FeedbackIcon = (p: IconProps) => (
  <Icon {...p} d="M21 14a2 2 0 01-2 2H8l-4 4V6a2 2 0 012-2h13a2 2 0 012 2v8zM8.5 8.5h8M8.5 11.5h5" />
);
export const AddScreenshotIcon = (p: IconProps) => (
  <Icon {...p} d="M3 8a2 2 0 012-2h2l2-2h6l2 2h2a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V8zM12 10v6M9 13h6" />
);
