'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/utils'

export function StatusBadge({
  isLive,
  hasVoided,
  labels,
}: {
  readonly isLive: boolean
  readonly hasVoided: boolean
  readonly labels: { readonly live: string; readonly voided: string; readonly none: string }
}) {
  const unissuedLabel = hasVoided ? labels.voided : labels.none
  return (
    <span
      className={cn(
        'rounded-pill px-2.5 py-1 text-[11px] font-semibold',
        isLive ? 'bg-accent-tint text-accent-hover' : 'bg-hover text-muted',
      )}
    >
      {isLive ? labels.live : unissuedLabel}
    </span>
  )
}

const COPIED_NOTE_MS = 2500

// The buyer's link goes to the clipboard; where the browser refuses that,
// the link opens in a new tab to be copied from the address bar.
export function CopyBuyerLinkButton({ link }: { readonly link: string }) {
  const [isCopied, setIsCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setIsCopied(true)
      window.setTimeout(() => setIsCopied(false), COPIED_NOTE_MS)
    } catch {
      window.open(link, '_blank', 'noopener')
    }
  }

  return (
    <Button variant="secondary" size="sm" onClick={copy}>
      {isCopied ? 'Ссылка скопирована' : 'Ссылка для покупателя'}
    </Button>
  )
}
