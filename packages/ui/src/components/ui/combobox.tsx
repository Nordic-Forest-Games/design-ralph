'use client'
import { Combobox as BaseCombobox } from '@base-ui/react/combobox'
import { useMemo } from 'react'
import styles from './combobox.module.css'
import { CheckIcon, ChevronDownIcon } from './icons'

export interface ComboboxItem {
  value: string
  label: string
}

export interface ComboboxProps
  extends Omit<
    BaseCombobox.Root.Props<string, false, ComboboxItem>,
    'items' | 'children' | 'multiple'
  > {
  items: readonly ComboboxItem[]
  placeholder?: string
  /** Applied to the input group, for width. */
  className?: string
}

/** A long list of options the user filters by typing. The value is the chosen item's `value`. */
export function Combobox({ items, placeholder, className, ...props }: ComboboxProps) {
  const collection = useMemo(
    () =>
      BaseCombobox.createItems(items, {
        getValue: (item) => item.value,
        getLabel: (item) => item.label,
      }),
    [items]
  )
  return (
    <BaseCombobox.Root items={collection} {...props}>
      <BaseCombobox.InputGroup className={`${styles.group} ${className ?? ''}`}>
        <BaseCombobox.Input className={styles.input} placeholder={placeholder} />
        <BaseCombobox.Trigger className={styles.trigger} aria-label="Show options">
          <ChevronDownIcon />
        </BaseCombobox.Trigger>
      </BaseCombobox.InputGroup>
      <BaseCombobox.Portal>
        <BaseCombobox.Positioner className={styles.positioner} sideOffset={4}>
          <BaseCombobox.Popup className={styles.popup}>
            <BaseCombobox.Empty className={styles.empty}>No matches</BaseCombobox.Empty>
            <BaseCombobox.List className={styles.list}>
              {(item: ComboboxItem) => (
                <BaseCombobox.Item key={item.value} value={item.value} className={styles.item}>
                  <span className={styles.itemText}>{item.label}</span>
                  <BaseCombobox.ItemIndicator className={styles.itemIndicator}>
                    <CheckIcon />
                  </BaseCombobox.ItemIndicator>
                </BaseCombobox.Item>
              )}
            </BaseCombobox.List>
          </BaseCombobox.Popup>
        </BaseCombobox.Positioner>
      </BaseCombobox.Portal>
    </BaseCombobox.Root>
  )
}
