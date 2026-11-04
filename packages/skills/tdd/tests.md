# Good and Bad Tests

## Good Tests

**Integration-style**: Test through real interfaces, not mocks of internal parts.

```typescript
// GOOD: Tests observable behavior
test("user can save a highlighted note", async () => {
  const repo = new NotesRepository(db);
  const result = await repo.saveNote({
    bookId,
    cfiRange,
    highlightedText: "Call me Ishmael",
  });
  expect(result.ok).toBe(true);
});
```

Characteristics:

- Tests behavior users/callers care about
- Uses public API only
- Survives internal refactors
- Describes WHAT, not HOW
- One logical assertion per test

## Bad Tests

**Implementation-detail tests**: Coupled to internal structure.

```typescript
// BAD: Tests implementation details
test("saveNote calls client.from('notes').insert", async () => {
  const insert = vi.spyOn(db, "insert");
  await repo.saveNote({ bookId, cfiRange, highlightedText: "x" });
  expect(insert).toHaveBeenCalled();
});
```

Red flags:

- Mocking internal collaborators
- Testing private methods
- Asserting on call counts/order
- Test breaks when refactoring without behavior change
- Test name describes HOW not WHAT
- Verifying through external means instead of interface

```typescript
// BAD: Bypasses interface to verify
test("saveNote writes a row", async () => {
  await repo.saveNote({ bookId, cfiRange, highlightedText: "x" });
  const rows = await db.query("SELECT * FROM notes WHERE book_id = ?", [bookId]);
  expect(rows).toHaveLength(1);
});

// GOOD: Verifies through interface
test("a saved note is retrievable via listNotes", async () => {
  const saved = await repo.saveNote({ bookId, cfiRange, highlightedText: "x" });
  const notes = await repo.listNotes(bookId);
  expect(notes.value.map((n) => n.id)).toContain(saved.value.id);
});
```
