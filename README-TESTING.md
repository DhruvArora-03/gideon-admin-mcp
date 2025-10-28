# Testing Guide

This project uses **Vitest** for testing with **pg-mem** as an in-memory PostgreSQL database for tests.

## Running Tests

```bash
# Run all tests once
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

## Test Structure

### Test Setup (`src/test-setup.ts`)
- Creates an in-memory PostgreSQL database using pg-mem
- Sets up the complete schema (tables, types, constraints)
- Provides utilities for seeding test data
- Exports reusable test database creation functions

### Test Files
- `src/queries.test.ts`: Tests for all database query functions

## Test Data

The test setup automatically seeds the database with:
- **5 test users** with different roles (admin, manager, employee)
- **5 test slots** across different dates
- **6 test assignments** (confirmed and waitlisted)
- **4 test sessions** (including active and completed sessions)

## Known Limitations

Due to pg-mem limitations, the following 5 tests are skipped:

1. **Get available slots** - pg-mem doesn't support HAVING with CASE in COUNT
2. **Filter available slots by date** - pg-mem doesn't support HAVING with CASE in COUNT
3. **Calculate user hours worked** - pg-mem doesn't support timestamp subtraction in EXTRACT(EPOCH)
4. **Return empty for no sessions in range** - pg-mem doesn't support timestamp subtraction
5. **Get user schedule summary** - pg-mem doesn't support interval multiplication

### Alternative Approaches

For production-grade testing, consider:

1. **Use a real test database**:
   ```bash
   # Start PostgreSQL in Docker
   docker run --name test-postgres -e POSTGRES_PASSWORD=test -p 5433:5432 -d postgres
   ```

2. **Use Testcontainers** for automated Docker-based testing:
   ```bash
   npm install --save-dev @testcontainers/postgresql
   ```

3. **Mock the database** for unit tests and use integration tests with a real database

## Test Coverage

Current test coverage:
- ✅ User queries (6 tests)
- ✅ Assignment queries (4 tests)
- ✅ Slot queries (2 tests, 2 skipped)
- ✅ Session queries (3 tests, 2 skipped)
- ✅ Reporting queries (2 tests, 1 skipped)

**Total: 17 passing, 5 skipped**

## Writing New Tests

### Example Test

```typescript
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createTestDatabase, seedTestData, cleanupTestDatabase } from "./test-setup";

describe("My New Query", () => {
  let testDb: TestDatabase;
  let client: Client;

  beforeEach(async () => {
    testDb = await createTestDatabase();
    client = testDb.client;
    await seedTestData(client);
  });

  afterEach(async () => {
    await cleanupTestDatabase(client);
  });

  it("should do something", async () => {
    const result = await client.query("SELECT * FROM profiles");
    expect(result.rows).toHaveLength(5);
  });
});
```

### Best Practices

1. **Use descriptive test names** that explain what is being tested
2. **Test both success and failure cases**
3. **Keep tests isolated** - each test should be independent
4. **Mock external dependencies** when testing queries
5. **Use beforeEach/afterEach** for setup and teardown
6. **Test edge cases** like empty results, null values, etc.

## CI/CD Integration

Add to your CI pipeline:

```yaml
# .github/workflows/test.yml
- name: Run tests
  run: npm test
```

## Future Improvements

- [ ] Add integration tests with real PostgreSQL database
- [ ] Add test coverage reporting
- [ ] Add performance/load testing
- [ ] Add snapshot testing for complex query results
- [ ] Add mutation testing
