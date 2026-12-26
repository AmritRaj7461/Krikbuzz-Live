export function getBallBadgeStyle(label: string): {
  bg: string;
  fg: string;
  ring: string;
  shape: string;
  ariaLabel: string;
} {
  if (label === 'W') {
    return {
      bg: 'var(--wicket)',
      fg: 'var(--wicket-ink)',
      ring: 'rgba(229, 72, 77, 0.35)',
      shape: 'rounded-full',
      ariaLabel: 'Wicket',
    };
  }
  if (label === '6') {
    return {
      bg: 'var(--accent)',
      fg: 'var(--accent-ink)',
      ring: 'var(--accent-border)',
      shape: 'rounded-lg',
      ariaLabel: 'Six runs',
    };
  }
  if (label === '4') {
    return {
      bg: 'var(--four)',
      fg: 'var(--four-ink)',
      ring: 'rgba(46, 204, 113, 0.35)',
      shape: 'rounded-lg',
      ariaLabel: 'Four runs',
    };
  }
  if (label.startsWith('Wd') || label.startsWith('Nb')) {
    return {
      bg: 'var(--extra)',
      fg: 'var(--extra-ink)',
      ring: 'rgba(245, 166, 35, 0.35)',
      shape: 'rounded-md px-1.5',
      ariaLabel: label.startsWith('Wd') ? 'Wide extra' : 'No ball extra',
    };
  }
  if (label === '0') {
    return {
      bg: 'var(--dot)',
      fg: 'var(--ink-muted)',
      ring: 'transparent',
      shape: 'rounded-full',
      ariaLabel: 'Dot ball',
    };
  }
  return {
    bg: 'var(--surface-elevated)',
    fg: 'var(--ink)',
    ring: 'var(--border)',
    shape: 'rounded-full',
    ariaLabel: `${label} runs`,
  };
}

export function formatTimeShort(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}
