import type { TextProps } from 'react-native';
import * as React from 'react';
import { Text as NNText, StyleSheet } from 'react-native';

import { twMerge } from 'tailwind-merge';

type Props = {
  className?: string;
} & TextProps;

export function Text({ className = '', style, ...props }: Props) {
  const textStyle = React.useMemo(
    () => twMerge('font-inter text-base font-normal text-black dark:text-white', className),
    [className],
  );

  const nStyle = React.useMemo(
    () => StyleSheet.flatten([{ fontFamily: 'Inter' }, style]),
    [style],
  );
  return <NNText className={textStyle} style={nStyle} {...props} />;
}
