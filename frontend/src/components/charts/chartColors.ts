/**
 * Status colours for part-to-whole charts, validated with the dataviz palette
 * script on a white surface. Use them in this order (good, warning, neutral,
 * critical) so red only ever sits next to grey. Green and amber fall in the
 * colour-blind 6–8 ΔE band, so charts using them must also label every part
 * in text (SegmentedBar does).
 */
export const STATUS_COLORS = { good: '#16a34a', warning: '#f59e0b', neutral: '#94a3b8', critical: '#dc2626' } as const;

/** Ordinal ramp for the activity calendar (one hue, light → dark). */
export const ACTIVITY_RAMP = ['#7cb4fb', '#3b82f6', '#1d4ed8', '#1e3a8a'];
/** Neutral cell for days with no activity - not part of the data ramp. */
export const EMPTY_CELL = '#f1f5f9';
