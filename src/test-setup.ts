import { newDb, IMemoryDb } from "pg-mem";
import { Client } from "pg";

export interface TestDatabase {
  db: IMemoryDb;
  client: Client;
}

export const createTestDatabase = async (): Promise<TestDatabase> => {
  const db = newDb();

  // Create the schema
  db.public.none(`
    CREATE TYPE user_role AS ENUM ('admin', 'manager', 'employee');
    CREATE TYPE assignment_status AS ENUM ('confirmed', 'waitlisted');

    CREATE TABLE profiles (
      id uuid PRIMARY KEY,
      created_at timestamp with time zone DEFAULT now() NOT NULL,
      updated_at timestamp with time zone DEFAULT now() NOT NULL,
      first_name text NOT NULL,
      last_name text NOT NULL,
      email text NOT NULL UNIQUE,
      phone_number text NOT NULL,
      role user_role DEFAULT 'employee' NOT NULL,
      active boolean DEFAULT true NOT NULL
    );

    CREATE TABLE slots (
      id serial PRIMARY KEY,
      created_at timestamp with time zone DEFAULT now() NOT NULL,
      updated_at timestamp with time zone DEFAULT now() NOT NULL,
      start_time time without time zone NOT NULL,
      end_time time without time zone NOT NULL,
      capacity integer NOT NULL,
      date date NOT NULL
    );

    CREATE TABLE assignments (
      id serial PRIMARY KEY,
      created_at timestamp with time zone DEFAULT now() NOT NULL,
      updated_at timestamp with time zone DEFAULT now() NOT NULL,
      user_id uuid NOT NULL REFERENCES profiles(id),
      slot_id integer NOT NULL REFERENCES slots(id),
      assignment_status assignment_status NOT NULL,
      UNIQUE(user_id, slot_id)
    );

    CREATE TABLE sessions (
      id serial PRIMARY KEY,
      created_at timestamp with time zone DEFAULT now() NOT NULL,
      updated_at timestamp with time zone DEFAULT now() NOT NULL,
      user_id uuid NOT NULL REFERENCES profiles(id),
      clock_in timestamp without time zone NOT NULL,
      clock_out timestamp without time zone,
      was_scheduled boolean NOT NULL,
      admin_notes text,
      employee_notes text
    );

    CREATE TABLE default_slots (
      id serial PRIMARY KEY,
      created_at timestamp with time zone DEFAULT now() NOT NULL,
      updated_at timestamp with time zone DEFAULT now() NOT NULL,
      start_time time without time zone NOT NULL,
      end_time time without time zone NOT NULL,
      capacity integer NOT NULL,
      dotw integer NOT NULL
    );
  `);

  // Get a pg-compatible client (pg-mem doesn't require connect())
  const pgAdapter = db.adapters.createPg();
  const ClientConstructor = pgAdapter.Client as any;
  const client = new ClientConstructor() as Client;

  return { db, client };
};

export const seedTestData = async (client: Client) => {
  // Insert test users
  await client.query(`
    INSERT INTO profiles (id, first_name, last_name, email, phone_number, role, active)
    VALUES
      ('550e8400-e29b-41d4-a716-446655440001', 'John', 'Doe', 'john@example.com', '555-0001', 'employee', true),
      ('550e8400-e29b-41d4-a716-446655440002', 'Jane', 'Smith', 'jane@example.com', '555-0002', 'manager', true),
      ('550e8400-e29b-41d4-a716-446655440003', 'Bob', 'Johnson', 'bob@example.com', '555-0003', 'admin', true),
      ('550e8400-e29b-41d4-a716-446655440004', 'Alice', 'Williams', 'alice@example.com', '555-0004', 'employee', false),
      ('550e8400-e29b-41d4-a716-446655440005', 'John', 'Brown', 'johnb@example.com', '555-0005', 'employee', true)
  `);

  // Insert test slots
  await client.query(`
    INSERT INTO slots (id, start_time, end_time, capacity, date)
    VALUES
      (1000, '09:00:00', '13:00:00', 5, '2025-01-15'),
      (1001, '13:00:00', '17:00:00', 3, '2025-01-15'),
      (1002, '09:00:00', '13:00:00', 4, '2025-01-16'),
      (1003, '09:00:00', '17:00:00', 2, CURRENT_DATE + INTERVAL '1 day'),
      (1004, '09:00:00', '17:00:00', 2, CURRENT_DATE + INTERVAL '2 days')
  `);

  // Insert test assignments
  await client.query(`
    INSERT INTO assignments (user_id, slot_id, assignment_status)
    VALUES
      ('550e8400-e29b-41d4-a716-446655440001', 1000, 'confirmed'),
      ('550e8400-e29b-41d4-a716-446655440002', 1000, 'confirmed'),
      ('550e8400-e29b-41d4-a716-446655440003', 1000, 'waitlisted'),
      ('550e8400-e29b-41d4-a716-446655440001', 1001, 'confirmed'),
      ('550e8400-e29b-41d4-a716-446655440001', 1003, 'confirmed'),
      ('550e8400-e29b-41d4-a716-446655440005', 1002, 'confirmed')
  `);

  // Insert test sessions
  await client.query(`
    INSERT INTO sessions (user_id, clock_in, clock_out, was_scheduled)
    VALUES
      ('550e8400-e29b-41d4-a716-446655440001', '2025-01-10 09:00:00', '2025-01-10 17:00:00', true),
      ('550e8400-e29b-41d4-a716-446655440001', '2025-01-11 09:00:00', '2025-01-11 13:00:00', true),
      ('550e8400-e29b-41d4-a716-446655440002', '2025-01-10 09:00:00', '2025-01-10 18:00:00', true),
      ('550e8400-e29b-41d4-a716-446655440001', CURRENT_TIMESTAMP - INTERVAL '2 hours', NULL, false)
  `);
};

export const cleanupTestDatabase = async (client: Client) => {
  // pg-mem doesn't require closing connections
  // No-op for cleanup
};
