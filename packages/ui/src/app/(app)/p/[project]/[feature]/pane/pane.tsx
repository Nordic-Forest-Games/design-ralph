import { Stubbed } from '@harness/design-kit'
import { Suspense } from 'react'
import { Tab, Tabs, TabsList, TabsPanel } from '@/components/ui'
import { getPreview } from '@/lib/features/preview'
import { getDecisions, getDesignTests, getPrd } from '@/lib/features/records'
import type { FeatureRef } from '@/lib/features/types'
import { Loaded } from '../shared/loaded'
import { DecisionsView } from './decisions-view'
import styles from './pane.module.css'
import { PaneSkeleton } from './pane-skeleton'
import { PrdView } from './prd-view'
import { PreviewFrame } from './preview-frame'
import { PreviewStarting } from './preview-status'
import { TestsView } from './tests-view'

/**
 * The left pane: the live preview, or one of the feature's records, chosen by tab. Every panel
 * stays mounted while hidden, so the preview keeps its state when the user reads a record. Each
 * panel reads its own data, so a slow or broken one doesn't hold up or replace the others.
 */
export function Pane({ feature }: { feature: FeatureRef }) {
  return (
    <Tabs defaultValue="preview" className={styles.pane}>
      <TabsList>
        <Tab value="preview">Preview</Tab>
        <Tab value="decisions">Decisions</Tab>
        <Tab value="tests">Tests</Tab>
        <Tab value="prd">PRD</Tab>
      </TabsList>
      <TabsPanel value="preview" keepMounted className={`${styles.panel} ${styles.preview}`}>
        <Stubbed by="001-feature-chat-screen/get-preview">
          {/* Reading the status looks like starting: no flash between two loaders before the iframe. */}
          <Suspense fallback={<PreviewStarting />}>
            <Loaded load={() => getPreview(feature)} failure="Couldn't load the preview.">
              {(preview) => <PreviewFrame feature={feature} preview={preview} />}
            </Loaded>
          </Suspense>
        </Stubbed>
      </TabsPanel>
      <TabsPanel value="decisions" keepMounted className={`${styles.panel} ${styles.record}`}>
        <Stubbed by="001-feature-chat-screen/get-decisions">
          <Suspense fallback={<PaneSkeleton shape="cards">Loading the decisions…</PaneSkeleton>}>
            <Loaded load={() => getDecisions(feature)} failure="Couldn't load the decisions.">
              {(decisions) => <DecisionsView decisions={decisions} />}
            </Loaded>
          </Suspense>
        </Stubbed>
      </TabsPanel>
      <TabsPanel value="tests" keepMounted className={`${styles.panel} ${styles.record}`}>
        <Stubbed by="001-feature-chat-screen/get-design-tests">
          <Suspense fallback={<PaneSkeleton shape="cards">Loading the design tests…</PaneSkeleton>}>
            <Loaded load={() => getDesignTests(feature)} failure="Couldn't load the design tests.">
              {(tests) => <TestsView tests={tests} />}
            </Loaded>
          </Suspense>
        </Stubbed>
      </TabsPanel>
      <TabsPanel value="prd" keepMounted className={`${styles.panel} ${styles.record}`}>
        <Stubbed by="001-feature-chat-screen/get-prd">
          <Suspense fallback={<PaneSkeleton shape="document">Loading the PRD…</PaneSkeleton>}>
            <Loaded load={() => getPrd(feature)} failure="Couldn't load the PRD.">
              {(prd) => <PrdView prd={prd} />}
            </Loaded>
          </Suspense>
        </Stubbed>
      </TabsPanel>
    </Tabs>
  )
}
