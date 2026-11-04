import type { ReactNode } from 'react'
import { LoadError } from './load-error'

/**
 * Reads one part's data on the server and renders it: a tab, or the transcript. A read that
 * throws shows `failure` in the part's own place, so one broken part doesn't replace the whole
 * screen with the route's error page. Wrap it in Suspense: the part streams in when its data is
 * there.
 */
export async function Loaded<T>({
  load,
  failure,
  children,
}: {
  load: () => Promise<T>
  failure: string
  children: (data: T) => ReactNode
}) {
  let data: T
  try {
    data = await load()
  } catch (error) {
    console.error(failure, error)
    return <LoadError>{failure}</LoadError>
  }
  return children(data)
}
