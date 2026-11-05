'use client'
import { type ReactNode, useState } from 'react'
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Combobox,
  type ComboboxItem,
  ConfirmDialog,
  Dialog,
  DialogClose,
  DialogPopup,
  DialogTrigger,
  Field,
  Ghost,
  Grid,
  Heading,
  Input,
  Menu,
  MenuItem,
  MenuPopup,
  MenuSeparator,
  MenuTrigger,
  Placeholder,
  Popover,
  PopoverPopup,
  PopoverTrigger,
  Row,
  Select,
  type SelectItem,
  Skeleton,
  Sketch,
  Spinner,
  Stack,
  Switch,
  Tab,
  Tabs,
  TabsList,
  TabsPanel,
  Text,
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
        <Row wrap>
          <Button variant="primary">Create issue</Button>
          <Button>Cancel</Button>
          <Button variant="ghost">Skip</Button>
          <Button variant="danger">Delete project</Button>
        </Row>
        <Row wrap>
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
        <Row wrap>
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
        <Row wrap>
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
        <Row wrap>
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
        <Row wrap>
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
        <Row wrap>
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
        <Row wrap>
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
        <Row wrap>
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
        <Row wrap>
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

      <Section
        name="Stack"
        note="a column; gap and pad take a space step (gap={3} is --space-3); align start · center · end · stretch"
      >
        <Row gap={6} align="start" wrap>
          {([1, 3, 5] as const).map((gap) => (
            <Stack key={gap} gap={2}>
              <Text size="xs" tone="muted">{`gap={${gap}}`}</Text>
              <Stack gap={gap}>
                <Card pad={2} tone="sunken">
                  <Text size="sm">Backlog</Text>
                </Card>
                <Card pad={2} tone="sunken">
                  <Text size="sm">In progress</Text>
                </Card>
                <Card pad={2} tone="sunken">
                  <Text size="sm">Done</Text>
                </Card>
              </Stack>
            </Stack>
          ))}
        </Row>
        <Row gap={4} align="start" wrap>
          {(['start', 'center', 'end', 'stretch'] as const).map((align) => (
            <Stack key={align} align={align} gap={2} pad={3} className={styles.specimen}>
              <Text size="xs" tone="muted">{`align="${align}" pad={3}`}</Text>
              <Button size="sm">Save</Button>
              <Button size="sm">Save and close</Button>
            </Stack>
          ))}
        </Row>
      </Section>

      <Section
        name="Row"
        note="gap · align start · center · end · baseline · stretch · justify start · center · end · between · wrap"
      >
        {([1, 3, 5] as const).map((gap) => (
          <Row key={gap} gap={gap}>
            <Text size="xs" tone="muted">{`gap={${gap}}`}</Text>
            <Button size="sm">Cancel</Button>
            <Button size="sm" variant="primary">
              Save
            </Button>
          </Row>
        ))}
        <Row align="baseline">
          <Text size="2xl" weight="semibold">
            128
          </Text>
          <Text size="sm" tone="muted">
            open issues, on one baseline
          </Text>
        </Row>
        <Card pad={3}>
          <Row justify="between">
            <Text weight="medium">Billing</Text>
            <Button size="sm">Edit</Button>
          </Row>
        </Card>
        <Card pad={3}>
          <Row justify="end">
            <Button size="sm">Cancel</Button>
            <Button size="sm" variant="primary">
              Publish
            </Button>
          </Row>
        </Card>
        <Row wrap className={styles.narrow}>
          {statuses.slice(0, 6).map((status) => (
            <Button key={status.value} size="sm">
              {status.label}
            </Button>
          ))}
        </Row>
      </Section>

      <Section
        name="Grid"
        note={'cols={3} for fixed columns, or min="xs" for columns that reflow; never both'}
      >
        <Grid cols={3} gap={3}>
          {statuses.slice(0, 6).map((status) => (
            <Card key={status.value} pad={3} tone="sunken">
              <Text size="sm">{status.label}</Text>
            </Card>
          ))}
        </Grid>
        <Grid min="xs" gap={3}>
          {people.slice(0, 8).map((person) => (
            <Card key={person.value} pad={3}>
              <Text size="sm" weight="medium">
                {person.label}
              </Text>
            </Card>
          ))}
        </Grid>
      </Section>

      <Section
        name="Card"
        note="surface · sunken · raised · accent · success · warning · danger; pad 4 by default"
      >
        <Grid min="xs" gap={3}>
          {(['surface', 'sunken', 'raised', 'accent', 'success', 'warning', 'danger'] as const).map(
            (tone) => (
              <Card key={tone} tone={tone}>
                <Text size="sm" weight="medium">{`tone="${tone}"`}</Text>
              </Card>
            )
          )}
        </Grid>
        <Row gap={3} align="start" wrap>
          {([2, 4, 6] as const).map((pad) => (
            <Card key={pad} pad={pad}>
              <Text size="sm">{`pad={${pad}}`}</Text>
            </Card>
          ))}
        </Row>
      </Section>

      <Section
        name="Text"
        note="size xs to 3xl · tone default · muted · subtle · accent · success · danger · weight normal · medium · semibold"
      >
        <Stack gap={2}>
          {(['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl'] as const).map((size) => (
            <Text key={size} size={size}>
              {`Invoices for March, size="${size}"`}
            </Text>
          ))}
        </Stack>
        <Row gap={4} wrap>
          {(['default', 'muted', 'subtle', 'accent', 'success', 'danger'] as const).map((tone) => (
            <Text key={tone} tone={tone}>
              {`tone="${tone}"`}
            </Text>
          ))}
        </Row>
        <Row gap={4} wrap>
          {(['normal', 'medium', 'semibold'] as const).map((weight) => (
            <Text key={weight} weight={weight}>
              {`weight="${weight}"`}
            </Text>
          ))}
        </Row>
        <Text>
          Updated{' '}
          <Text as="span" weight="semibold">
            3 minutes
          </Text>{' '}
          ago, with as="span" for text inside text
        </Text>
      </Section>

      <Section name="Heading" note="level={2} renders an <h2>; the size follows the level">
        <Stack gap={3}>
          {([1, 2, 3, 4, 5, 6] as const).map((level) => (
            <Heading key={level} level={level}>
              {`Billing, level={${level}}`}
            </Heading>
          ))}
        </Stack>
      </Section>

      <Section
        name="Placeholder"
        note="holds the place of content not built yet; height xs · sm · md · lg · xl, sm by default"
      >
        <Grid min="sm" gap={3} className={styles.top}>
          <Placeholder label="Weekly sign-ups chart" height="xs">
            <Text size="xs" tone="subtle">
              height="xs"
            </Text>
          </Placeholder>
          <Placeholder label="Map of open sites">
            <Text size="xs" tone="subtle">
              height="sm"
            </Text>
          </Placeholder>
          <Placeholder label="Invoice preview" height="md">
            <Text size="xs" tone="subtle">
              height="md"
            </Text>
          </Placeholder>
        </Grid>
      </Section>
      <Section
        name="Sketch"
        note="a box at sketch fidelity: everything inside renders grey and flat, with no change to the components"
      >
        <Sketch name="gallery-filter">
          <Stack gap={2}>
            <Heading level={4}>Filter decisions</Heading>
            <Row gap={2}>
              <Button variant="primary">Apply</Button>
              <Button>Clear</Button>
              <Badge tone="success">3 match</Badge>
            </Row>
          </Stack>
        </Sketch>
      </Section>

      <Section
        name="Ghost"
        note="a suggestion shown, not built; Accept or Dismiss writes a line to the feature's design log"
      >
        <Ghost
          id="gallery-empty-state"
          label="Empty state"
          reason="No decisions yet needs its own message."
        />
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
