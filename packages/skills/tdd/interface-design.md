# Interface Design for Testability

Good interfaces make testing natural:

1. **Accept dependencies, don't create them**

   ```typescript
   // Testable — the database boundary is passed in (illustrative)
   class NotesRepository {
     constructor(db: Database) {}
   }

   // Hard to test — the boundary is built internally
   class NotesRepository {
     constructor() {
       this.db = connectDatabase(process.env.DATABASE_URL!);
     }
   }
   ```

2. **Return results, don't produce side effects**

   ```typescript
   // Testable — returns a new sorted list
   function sortNotesByCfi(notes: Note[]): Note[] {}

   // Hard to test — mutates its argument in place
   function insertNoteSorted(notes: Note[], note: Note): void {
     notes.splice(indexForCfi(note), 0, note);
   }
   ```

3. **Small surface area**
   - Fewer methods = fewer tests needed
   - Fewer params = simpler test setup
