# When to Mock

Mock at **system boundaries** only:

- External APIs (model providers, Docker, hosted services)
- Databases (sometimes — prefer the app's isolated local MySQL test database)
- Time/randomness
- File system (sometimes)

Don't mock:

- Your own classes/modules
- Internal collaborators
- Anything you control

## Designing for Mockability

At system boundaries, design interfaces that are easy to mock:

**1. Use dependency injection**

Pass external dependencies in rather than creating them internally:

```typescript
// Easy to test — the database boundary is injected
class NotesRepository {
  constructor(db: Database) {}
}

// Hard to test — the boundary is created internally
class NotesRepository {
  constructor() {
    this.db = connectDatabase(process.env.DATABASE_URL!);
  }
}
```

**2. Prefer SDK-style interfaces over generic fetchers**

Create specific functions for each external operation instead of one generic function with conditional logic:

```typescript
// GOOD: Each operation is independently mockable
// Illustrative contract, not a path that already exists in this repo
interface NotesRepository {
  listNotes(bookId: string): Promise<Result<Note[], RepoError>>;
  saveNote(input: SaveNoteInput): Promise<Result<Note, RepoError>>;
  deleteNote(noteId: string): Promise<Result<void, RepoError>>;
}

// BAD: Mocking requires conditional logic inside the mock
const storage = {
  call: (op: string, payload: unknown) => fetch(`/notes/${op}`, payload),
};
```

The SDK approach means:
- Each mock returns one specific shape
- No conditional logic in test setup
- Easier to see which endpoints a test exercises
- Type safety per endpoint

## Prefer a real in-memory double over mocks

When a boundary already has a real in-memory implementation, use it instead of call-count mocks. Run the same contract suite against the real adapter and its fake so the fake cannot silently diverge. This tests behavior instead of incidental call shapes.
