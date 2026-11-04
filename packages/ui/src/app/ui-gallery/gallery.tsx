'use client'
import { type ReactNode, useState } from 'react'
import {
  Badge,
  Button,
  Checkbox,
  Combobox,
  type ComboboxItem,
  ConfirmDialog,
  Dialog,
  DialogClose,
  DialogPopup,
  DialogTrigger,
  Field,
  Input,
  Menu,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
  Popover,
  PopoverPopup,
  PopoverTrigger,
  Select,
  type SelectItem,
  Skeleton,
  Spinner,
  Switch,
  Tab,
  Tabs,
  TabsList,
  TabsPanel,
  Textarea,
  ToastProvider,
  Tooltip,
  useToast,
} from '@/components/ui'
import styles from './page.module.css'

const statuses: SelectItem[] = [
  { value: 'backlog', label: 'Backlog' },
  { value: 'todo', label: 'Todo' },
  { value: 'in-progress', label: 'In progress' },
  { value: 'in-review', label: 'In review' },
  { value: 'done', label: 'Done' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'long', label: 'Waiting on the vendor to confirm the replacement part ships this week' },
]

const people: ComboboxItem[] = [
  'Ada Lovelace',
  'Alan Turing',
  'Barbara Liskov',
  'Claude Shannon',
  'Donald Knuth',
  'Edsger Dijkstra',
  'Frances Allen',
  'Grace Hopper',
  'John Backus',
  'Ken Thompson',
  'Leslie Lamport',
  'Margaret Hamilton',
  'Niklaus Wirth',
  'Radia Perlman',
  'Tony Hoare',
  'Bartholomew Montgomery-Fitzwilliam the Third, Head of Infrastructure',
].map((name) => ({ value: name.toLowerCase().replaceAll(' ', '-'), label: name }))

export function UiGallery() {
  return (
    <ToastProvider>
      <Gallery />
    </ToastProvider>
  )
}

function Gallery() {
  const toast = useToast()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [renameOpen, setRenameOpen] = useState(false)

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.heading}>UI components</h1>
        <p className={styles.lede}>
          Every shared component in <code>src/components/ui</code>, in its main states. For review.
        </p>
      </header>

      <Section name="Button" note="primary · secondary · ghost · danger, at md and sm">
        <Row>
          <Button variant="primary">Create issue</Button>
          <Button>Cancel</Button>
          <Button variant="ghost">Skip</Button>
          <Button variant="danger">Delete project</Button>
        </Row>
        <Row>
          <Button variant="primary" size="sm">
            Create issue
          </Button>
          <Button size="sm">Cancel</Button>
          <Button variant="ghost" size="sm">
            Skip
          </Button>
          <Button variant="danger" size="sm">
            Delete project
          </Button>
        </Row>
        <Row>
          <Button variant="primary" disabled>
            Disabled
          </Button>
          <Button disabled>Disabled</Button>
          <Button variant="ghost" disabled>
            Disabled
          </Button>
          <Button variant="danger" disabled>
            Disabled
          </Button>
        </Row>
      </Section>

      <Section
        name="Badge"
        note="accent · neutral · success · warning · danger, always with a text label"
      >
        <Row>
          <Badge tone="accent">agent</Badge>
          <Badge tone="neutral">AFK</Badge>
          <Badge tone="success">Done</Badge>
          <Badge tone="warning">HITL</Badge>
          <Badge tone="danger">Failed</Badge>
        </Row>
      </Section>

      <Section
        name="Spinner"
        note="sm sits in a status row at icon size, md stands alone; always beside a text label"
      >
        <Row>
          <Spinner />
          <Spinner size="md" />
        </Row>
      </Section>

      <Section
        name="Skeleton"
        note="grey bars in the shape of what is loading; sized by the caller, always beside a text label"
      >
        <div className={styles.skeletonDemo}>
          <Skeleton className={styles.skeletonTitle} />
          <Skeleton />
          <Skeleton />
          <Skeleton className={styles.skeletonShort} />
        </div>
        <div className={styles.skeletonDemo}>
          <Skeleton className={styles.skeletonControl} />
        </div>
      </Section>

      <Section name="Field" note="Input and Textarea, with description, error and disabled">
        <div className={styles.grid}>
          <Field label="Project name" description="Shown in the sidebar and in links.">
            <Input placeholder="e.g. Billing" />
          </Field>
          <Field label="Email" error="Enter an email address, like name@example.com.">
            <Input type="email" defaultValue="ada@" />
          </Field>
          <Field label="Workspace URL" disabled>
            <Input defaultValue="acme.example.com" />
          </Field>
          <Field
            label="Required, checked on blur"
            description="Base UI's own message shows once you edit it and leave."
            validationMode="onBlur"
          >
            <Input required placeholder="Type, clear, then leave" />
          </Field>
          <Field label="Description" description="Markdown is supported." className={styles.wide}>
            <Textarea placeholder="What is this project for?" />
          </Field>
        </div>
      </Section>

      <Section name="Select" note="placeholder, chosen, long value, error, disabled">
        <div className={styles.grid}>
          <Field label="Status">
            <Select items={statuses} placeholder="Choose a status" />
          </Field>
          <Field label="Status (chosen)">
            <Select items={statuses} defaultValue="in-progress" />
          </Field>
          <Field label="Status (long value)">
            <Select items={statuses} defaultValue="long" />
          </Field>
          <Field label="Status (error)" error="Choose a status before you publish.">
            <Select items={statuses} placeholder="Choose a status" />
          </Field>
          <Field label="Status (disabled)" disabled>
            <Select items={statuses} defaultValue="done" />
          </Field>
        </div>
      </Section>

      <Section name="Checkbox" note="unchecked, checked, mixed, disabled, long label">
        <div className={styles.stack}>
          <Checkbox>Email me about new comments</Checkbox>
          <Checkbox defaultChecked>Email me about mentions</Checkbox>
          <Checkbox indeterminate>Select all projects</Checkbox>
          <Checkbox disabled>Weekly digest (needs a verified email)</Checkbox>
          <Checkbox disabled defaultChecked>
            Security alerts (always on)
          </Checkbox>
          <Checkbox className={styles.narrow}>
            Send a notification to every member of the workspace whenever an issue they follow
            changes status
          </Checkbox>
        </div>
      </Section>

      <Section name="Switch" note="off, on, disabled">
        <div className={styles.stack}>
          <Switch>Compact rows</Switch>
          <Switch defaultChecked>Show closed issues</Switch>
          <Switch disabled>Single sign-on (Enterprise plan)</Switch>
          <Switch disabled defaultChecked>
            Audit log (required by your admin)
          </Switch>
        </div>
      </Section>

      <Section name="Menu" note="items, separator, disabled item, danger item, long label">
        <Row>
          <Menu>
            <MenuTrigger>Options</MenuTrigger>
            <MenuPopup>
              <MenuItem onClick={() => toast({ title: 'Renamed' })}>Rename</MenuItem>
              <MenuItem>Duplicate</MenuItem>
              <MenuItem disabled>Move to team (no other teams)</MenuItem>
              <MenuItem>Copy link to the project overview page for sharing</MenuItem>
              <MenuSeparator />
              <MenuItem danger onClick={() => setConfirmOpen(true)}>
                Delete project
              </MenuItem>
            </MenuPopup>
          </Menu>
          <Menu>
            <MenuTrigger disabled>Disabled</MenuTrigger>
            <MenuPopup>
              <MenuItem>Never shown</MenuItem>
            </MenuPopup>
          </Menu>
        </Row>
      </Section>

      <Section name="Combobox" note="type to filter; type “zzz” for the empty state">
        <div className={styles.grid}>
          <Field label="Assignee">
            <Combobox items={people} placeholder="Search people" />
          </Field>
          <Field label="Assignee (chosen)">
            <Combobox items={people} defaultValue="grace-hopper" />
          </Field>
          <Field label="Assignee (error)" error="Assign someone before you move it to Todo.">
            <Combobox items={people} placeholder="Search people" />
          </Field>
          <Field label="Assignee (disabled)" disabled>
            <Combobox items={people} defaultValue="alan-turing" />
          </Field>
        </div>
      </Section>

      <Section name="Dialog" note="a form dialog, and a confirm dialog (also opens from the menu)">
        <Row>
          <Dialog>
            <DialogTrigger>Edit project</DialogTrigger>
            <DialogPopup
              title="Edit project"
              description="Changes apply to everyone in the workspace."
              footer={
                <>
                  <DialogClose>Cancel</DialogClose>
                  <DialogClose render={<Button variant="primary" />}>Save changes</DialogClose>
                </>
              }
            >
              <Field label="Name">
                <Input defaultValue="Billing" />
              </Field>
              <Field label="Status">
                <Select items={statuses} defaultValue="in-progress" />
              </Field>
              <Field label="Description">
                <Textarea defaultValue="Invoices, payment methods and the customer portal." />
              </Field>
            </DialogPopup>
          </Dialog>
          <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
            <DialogPopup
              title="Rename a project whose name is long enough to need two lines in the title"
              footer={
                <>
                  <DialogClose>Cancel</DialogClose>
                  <DialogClose render={<Button variant="primary" />}>Rename</DialogClose>
                </>
              }
            >
              <Field label="Name">
                <Input defaultValue="Billing" />
              </Field>
            </DialogPopup>
          </Dialog>
          <Button onClick={() => setRenameOpen(true)}>Rename (controlled)</Button>
          <Button variant="danger" onClick={() => setConfirmOpen(true)}>
            Delete project
          </Button>
          <ConfirmDialog
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            title="Delete Billing?"
            description="This deletes the project and its 128 issues for everyone. You can't undo this."
            confirmLabel="Delete project"
            danger
            onConfirm={() => toast({ title: 'Project deleted' })}
          />
        </Row>
      </Section>

      <Section name="Popover" note="non-modal details on a trigger">
        <Row>
          <Popover>
            <PopoverTrigger>Build 1042</PopoverTrigger>
            <PopoverPopup title="Build 1042">
              <dl className={styles.details}>
                <dt>Status</dt>
                <dd>Passed</dd>
                <dt>Duration</dt>
                <dd className={styles.figure}>4m 12s</dd>
                <dt>Commit</dt>
                <dd>
                  <code>a1b2c3d</code>
                </dd>
              </dl>
            </PopoverPopup>
          </Popover>
        </Row>
      </Section>

      <Section name="Tooltip" note="hover or focus the triggers">
        <Row>
          <Tooltip content="Copy link">
            <Button variant="ghost" aria-label="Copy link">
              Copy
            </Button>
          </Tooltip>
          <Tooltip content="Archived projects stay searchable but leave the sidebar.">
            <Button>Archive</Button>
          </Tooltip>
        </Row>
      </Section>

      <Section name="Toast" note="a message, a message with a description, one with an action">
        <Row>
          <Button onClick={() => toast({ title: 'Changes saved' })}>Show toast</Button>
          <Button
            onClick={() =>
              toast({
                title: 'Export started',
                description: 'We’ll email you a link when the 2,400 rows are ready.',
              })
            }
          >
            With description
          </Button>
          <Button
            onClick={() =>
              toast({
                title: 'Issue archived',
                action: { label: 'Undo', onClick: () => toast({ title: 'Issue restored' }) },
              })
            }
          >
            With action
          </Button>
        </Row>
      </Section>

      <Section name="Tabs" note="with a count and a disabled tab">
        <Tabs defaultValue="overview">
          <TabsList>
            <Tab value="overview">Overview</Tab>
            <Tab value="issues">
              Issues <span className={styles.count}>128</span>
            </Tab>
            <Tab value="settings">Settings</Tab>
            <Tab value="billing" disabled>
              Billing
            </Tab>
          </TabsList>
          <TabsPanel value="overview">Workspace stats and recent activity.</TabsPanel>
          <TabsPanel value="issues">128 open issues across 6 projects.</TabsPanel>
          <TabsPanel value="settings">Name, members and integrations.</TabsPanel>
        </Tabs>
      </Section>
    </main>
  )
}

function Section({ name, note, children }: { name: string; note: string; children: ReactNode }) {
  return (
    <section className={styles.section} aria-labelledby={`ui-${name}`}>
      <div className={styles.meta}>
        <h2 id={`ui-${name}`} className={styles.name}>
          {name}
        </h2>
        <p className={styles.note}>{note}</p>
      </div>
      <div className={styles.demo}>{children}</div>
    </section>
  )
}

function Row({ children }: { children: ReactNode }) {
  return <div className={styles.row}>{children}</div>
}
