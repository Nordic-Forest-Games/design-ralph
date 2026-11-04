'use client'
import { Tabs as BaseTabs } from '@base-ui/react/tabs'
import styles from './tabs.module.css'

/**
 * Views of one thing, one at a time.
 *
 * ```tsx
 * <Tabs defaultValue="overview">
 *   <TabsList>
 *     <Tab value="overview">Overview</Tab>
 *     <Tab value="settings">Settings</Tab>
 *   </TabsList>
 *   <TabsPanel value="overview">…</TabsPanel>
 *   <TabsPanel value="settings">…</TabsPanel>
 * </Tabs>
 * ```
 */
export const Tabs = BaseTabs.Root

export interface TabsListProps extends Omit<BaseTabs.List.Props, 'className'> {
  className?: string
}

export function TabsList({ className, children, ...props }: TabsListProps) {
  return (
    <BaseTabs.List className={`${styles.list} ${className ?? ''}`} {...props}>
      {children}
      <BaseTabs.Indicator className={styles.indicator} />
    </BaseTabs.List>
  )
}

export interface TabProps extends Omit<BaseTabs.Tab.Props, 'className'> {
  className?: string
}

export function Tab({ className, ...props }: TabProps) {
  return <BaseTabs.Tab className={`${styles.tab} ${className ?? ''}`} {...props} />
}

export interface TabsPanelProps extends Omit<BaseTabs.Panel.Props, 'className'> {
  className?: string
}

export function TabsPanel({ className, ...props }: TabsPanelProps) {
  return <BaseTabs.Panel className={`${styles.panel} ${className ?? ''}`} {...props} />
}
