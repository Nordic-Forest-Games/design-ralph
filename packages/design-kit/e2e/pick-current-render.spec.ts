import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { expect, test } from '@playwright/test'

// Runs against templates/next-mysql in design mode, on a route written here and deleted afterwards.
// A client component renders one Button from line 12 on an even count and from line 14 on an odd
// one: React keeps the same fiber, with props from the line rendered now. The DOM element holds the
// fiber it was made with, which after every other render is the previous render's copy, so a pick
// read from it would name the line rendered before. The same happens after an edit moves a line.

const ROUTE = '/pick-current-render-e2e'
const DIR = path.resolve(
  import.meta.dirname,
  '../../../templates/next-mysql/src/app/pick-current-render-e2e'
)
const PROBE = 'templates/next-mysql/src/app/pick-current-render-e2e/probe.tsx'

function probe(mark: string): string {
  return `'use client'
import { useState } from 'react'
import { Button } from '@/components/ui'

export function Probe() {
  const [count, setCount] = useState(0)
  const next = () => setCount(count + 1)
  return (
    <main>
      <p>${mark} {count}</p>
      {count % 2 === 0 ? (
        <Button onClick={next}>Count</Button>
      ) : (
        <Button onClick={next}>Count</Button>
      )}
    </main>
  )
}
`
}

test.describe('a pick names the JSX rendered now', () => {
  test.beforeAll(async () => {
    await mkdir(DIR, { recursive: true })
    await writeFile(path.join(DIR, 'probe.tsx'), probe('ready-0'))
    await writeFile(
      path.join(DIR, 'page.tsx'),
      "import { Probe } from './probe'\n\nexport default function Page() {\n  return <Probe />\n}\n"
    )
  })

  test.afterAll(async () => {
    await rm(DIR, { recursive: true, force: true })
  })

  test('after a re-render that moved the JSX to another line, and back', async ({ page }) => {
    test.setTimeout(90_000)
    // The dev server can miss the files of a folder created just after another route's was
    // deleted, and answer 404 until the next write there: write again until the route answers.
    let mark = ''
    let writes = 0
    await expect(async () => {
      writes += 1
      mark = `ready-${writes}`
      await writeFile(path.join(DIR, 'probe.tsx'), probe(mark))
      expect(await (await page.request.get(ROUTE)).text()).toContain(mark)
    }).toPass({ timeout: 60_000, intervals: [1_000, 2_000, 5_000] })

    await page.goto('/sign-in')
    await page.evaluate((src) => {
      const picks: unknown[] = []
      Object.assign(window, { picks })
      window.addEventListener('message', (event) => picks.push(event.data))
      const frame = document.createElement('iframe')
      frame.src = src
      frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:2147483647'
      document.body.append(frame)
    }, ROUTE)
    const frame = page.frameLocator('iframe')
    const button = frame.getByRole('button', { name: 'Count' })
    await expect(frame.getByText(`${mark} 0`)).toBeVisible({ timeout: 60_000 })

    await button.click()
    await expect(frame.getByText(`${mark} 1`)).toBeVisible()
    await button.click({ modifiers: ['Alt'] })
    await button.click()
    await expect(frame.getByText(`${mark} 2`)).toBeVisible()
    await button.click({ modifiers: ['Alt', 'Shift'] })

    const picks = () => page.evaluate(() => (window as unknown as { picks: unknown[] }).picks)
    await expect.poll(async () => (await picks()).length).toBe(2)
    expect(await picks()).toMatchObject([
      { text: 'Count', owner: { src: `${PROBE}:14`, component: 'Probe' } },
      { text: 'Count', owner: { src: `${PROBE}:12`, component: 'Probe' } },
    ])
  })
})
