import { isDesignMode } from '@harness/design-kit'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { UiGallery } from './gallery'

export const metadata: Metadata = {
  title: 'UI components',
}

/** Every shared component in its main states, for builders to look at. Design mode only. */
export default function UiGalleryPage() {
  if (!isDesignMode()) {
    notFound()
  }
  return <UiGallery />
}
