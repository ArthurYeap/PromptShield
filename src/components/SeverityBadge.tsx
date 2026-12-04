import { AlertOctagon, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { AttackCategory, SeverityLevel } from '../engine/types';

export function getSeverityStyles(severity: SeverityLevel) {
  switch (severity) {
    case 'Critical':
      return {
        text: 'text-rose-300',
        bg: 'bg-rose-500/12',
        border: 'border-rose-500/35',
        bar: 'bg-rose-500',
        ring: 'stroke-rose-500',
        Icon: AlertOctagon,
      };
    case 'High':
      return {
        text: 'text-orange-300',
        bg: 'bg-orange-500/12',
        border: 'border-orange-500/35',
        bar: 'bg-orange-500',
        ring: 'stroke-orange-500',
        Icon: ShieldAlert,
      };
    case 'Medium':
      return {
        text: 'text-amber-300',
        bg: 'bg-amber-500/12',
        border: 'border-amber-500/35',
        bar: 'bg-amber-500',
        ring: 'stroke-amber-400',
        Icon: AlertTriangle,
      };
    case 'Low':
    default:
      return {
        text: 'text-emerald-300',
        bg: 'bg-emerald-500/12',
        border: 'border-emerald-500/35',
        bar: 'bg-emerald-500',
        ring: 'stroke-emerald-400',
        Icon: CheckCircle2,
      };
  }
}

export function getCategoryAccent(category: AttackCategory) {
  switch (category) {
    case 'instruction_override':
      return 'bg-rose-500/20 text-rose-200 border-rose-400/50';
    case 'system_prompt_extraction':
      return 'bg-violet-500/20 text-violet-200 border-violet-400/50';
    case 'roleplay_manipulation':
      return 'bg-amber-500/20 text-amber-200 border-amber-400/50';
    case 'safety_bypass':
      return 'bg-orange-500/20 text-orange-200 border-orange-400/50';
    case 'confidential_extraction':
      return 'bg-red-500/20 text-red-200 border-red-400/50';
    case 'context_manipulation':
      return 'bg-blue-500/20 text-blue-200 border-blue-400/50';
  }
}

interface SeverityTagProps {
  severity: SeverityLevel;
  compact?: boolean;
}

export function SeverityTag({ severity, compact = false }: SeverityTagProps) {
  const styles = getSeverityStyles(severity);
  const { Icon } = styles;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border font-medium whitespace-nowrap shrink-0 ${styles.bg} ${styles.text} ${styles.border} ${
        compact ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs'
      }`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{severity}</span>
    </span>
  );
}
