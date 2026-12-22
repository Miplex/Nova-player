import {t} from '../../i18n';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
export function IconButton({ label, children, className = '', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & {
    label: string;
    children: ReactNode;
}) {
    return <button type="button" className={`icon-button ${className}`} aria-label={t(label)} title={t(label)} {...rest}>{children}</button>;
}
