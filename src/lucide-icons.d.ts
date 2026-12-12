declare module 'lucide-react-native/icons/*' {
  import type { ComponentType } from 'react';
  import type { ViewProps } from 'react-native';

  const Icon: ComponentType<ViewProps & {
    size?: number;
    color?: string;
    strokeWidth?: number;
  }>;
  export default Icon;
}
