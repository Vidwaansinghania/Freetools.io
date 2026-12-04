import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { copyToClipboard } from '../lib/format';
import { useI18n } from '../i18n';

interface CopyButtonProps {
  text: string;
  label?: string;
  className?: string;
  disabled?: boolean;
}

export function CopyButton({ text, label, className = '', disabled }: CopyButtonProps) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!text) return;
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={disabled || !text}
      className={`jk-btn ${className}`}
    >
      {copied ? <Check className="size-4 text-[var(--success)]" /> : <Copy className="size-4" />}
      <span>{copied ? t.common.copied : (label ?? t.common.copy)}</span>
    </button>
  );
}
