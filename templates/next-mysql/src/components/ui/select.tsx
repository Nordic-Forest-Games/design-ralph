'use client'
import { Select as BaseSelect } from '@base-ui/react/select'
import { CheckIcon, ChevronUpDownIcon } from './icons'
import styles from './select.module.css'

export interface SelectItem {
  value: string
  label: string
}

export interface SelectProps
  extends Omit<BaseSelect.Root.Props<string>, 'items' | 'children' | 'multiple'> {
  items: readonly SelectItem[]
  /** Shown while no value is chosen. */
  placeholder?: string
  /** Applied to the trigger, for width. */
  className?: string
}

/** A short, fixed list of options. Use `Combobox` once the list is long enough to need typing. */
export function Select({ items, placeholder, className, ...props }: SelectProps) {
  return (
    <BaseSelect.Root items={items} {...props}>
      <BaseSelect.Trigger className={`${styles.trigger} ${className ?? ''}`}>
        <BaseSelect.Value className={styles.value} placeholder={placeholder} />
        <BaseSelect.Icon className={styles.icon}>
          <ChevronUpDownIcon />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner
          className={styles.positioner}
          sideOffset={4}
          align="start"
          alignItemWithTrigger={false}
        >
          <BaseSelect.Popup className={styles.popup}>
            <BaseSelect.List className={styles.list}>
              {items.map((item) => (
                <BaseSelect.Item key={item.value} value={item.value} className={styles.item}>
                  <BaseSelect.ItemText className={styles.itemText}>
                    {item.label}
                  </BaseSelect.ItemText>
                  <BaseSelect.ItemIndicator className={styles.itemIndicator}>
                    <CheckIcon />
                  </BaseSelect.ItemIndicator>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  )
}
