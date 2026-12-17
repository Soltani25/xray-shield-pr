import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyText } from '../utils/ui';

interface Props {
  text: string;
  label?: string;
  className?: string;
  title?: string;
  disabled?: boolean;
}

export default function CopyButton({ text, label = 'کپی', className, title, disabled = false }: Props) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (disabled) return;
    const ok = await copyText(text);
    setState(ok ? 'copied' : 'failed');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState('idle'), 2000);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={disabled}
      title={title ?? label}
      className={
        className ??
        'inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-primary/20 text-indigo-200 text-xs font-bold border border-primary/30 hover:bg-primary/30 transition-colors disabled:opacity-40 disabled:cursor-not-allowed'
      }
    >
      {state === 'copied' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
      {state === 'copied' ? 'کپی شد' : state === 'failed' ? 'کپی ناموفق' : label}
    </button>
  );
}
