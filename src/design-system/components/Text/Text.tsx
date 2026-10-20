import type { ElementType, HTMLAttributes, Ref } from 'react';
import { cx } from '../../utils/cx';
import styles from './Text.module.css';

export type TypeScale =
  | 'display-large' | 'display-medium' | 'display-small'
  | 'headline-large' | 'headline-medium' | 'headline-small'
  | 'title-large' | 'title-medium' | 'title-small'
  | 'body-large' | 'body-medium' | 'body-small'
  | 'label-large' | 'label-medium' | 'label-small';

export type TextColor = 'on-surface' | 'on-surface-variant' | 'primary' | 'secondary' | 'error' | 'inherit';

const defaultTag: Record<string, ElementType> = {
  display: 'h1',
  headline: 'h2',
  title: 'h3',
  body: 'p',
  label: 'span',
};

export interface TextProps extends HTMLAttributes<HTMLElement> {
  variant?: TypeScale;
  /** Elemento HTML a renderizar. Por defecto depende de la familia (display→h1, headline→h2…). */
  as?: ElementType;
  color?: TextColor;
  ref?: Ref<HTMLElement>;
}

export function Text({ variant = 'body-medium', as, color = 'inherit', className, style, ...rest }: TextProps) {
  const Tag = as ?? defaultTag[variant.split('-')[0]];
  return (
    <Tag
      className={cx(styles.text, className)}
      style={{
        font: `var(--md-sys-typescale-${variant})`,
        letterSpacing: `var(--md-sys-typescale-${variant}-tracking)`,
        color: color === 'inherit' ? undefined : `var(--md-sys-color-${color})`,
        ...style,
      }}
      {...rest}
    />
  );
}
