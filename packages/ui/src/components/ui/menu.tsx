'use client'
import { Menu as BaseMenu } from '@base-ui/react/menu'
import { Button } from './button'
import styles from './menu.module.css'

/**
 * A list of actions behind a trigger.
 *
 * ```tsx
 * <Menu>
 *   <MenuTrigger>Options</MenuTrigger>
 *   <MenuPopup>
 *     <MenuItem onClick={rename}>Rename</MenuItem>
 *     <MenuSeparator />
 *     <MenuItem danger onClick={remove}>Delete</MenuItem>
 *   </MenuPopup>
 * </Menu>
 * ```
 */
export const Menu = BaseMenu.Root

/** Renders a secondary `Button`. Pass `render={<Button variant="ghost" size="sm" />}` for another look. */
export function MenuTrigger(props: BaseMenu.Trigger.Props) {
  return <BaseMenu.Trigger render={<Button />} {...props} />
}

export interface MenuPopupProps extends Omit<BaseMenu.Popup.Props, 'className'> {
  /** Which edge of the trigger the menu lines up with. */
  align?: BaseMenu.Positioner.Props['align']
  className?: string
}

export function MenuPopup({ align = 'start', className, ...props }: MenuPopupProps) {
  return (
    <BaseMenu.Portal>
      <BaseMenu.Positioner className={styles.positioner} sideOffset={4} align={align}>
        <BaseMenu.Popup className={`${styles.popup} ${className ?? ''}`} {...props} />
      </BaseMenu.Positioner>
    </BaseMenu.Portal>
  )
}

export interface MenuItemProps extends Omit<BaseMenu.Item.Props, 'className'> {
  /** A destructive action: shown in the danger colour. Say what it destroys in the label. */
  danger?: boolean
  className?: string
}

export function MenuItem({ danger, className, ...props }: MenuItemProps) {
  return (
    <BaseMenu.Item
      className={`${styles.item} ${danger ? styles.danger : ''} ${className ?? ''}`}
      {...props}
    />
  )
}

export function MenuSeparator() {
  return <BaseMenu.Separator className={styles.separator} />
}
