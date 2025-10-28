# MCP Server Queries

This document lists all available queries and planned queries for the Gideon Admin MCP Server.

## Database Overview

The database manages a scheduling/shift management system with the following tables:
- **profiles**: User information and roles
- **assignments**: User assignments to time slots (confirmed/waitlisted)
- **slots**: Specific time slots on particular dates
- **default_slots**: Recurring weekly time slot templates
- **sessions**: Clock in/out tracking for users

## Current Queries

### User Queries

#### Get all user info
**Tool**: `Get all user info`
**Description**: Get basic information about all users in the database
**Parameters**: None
**Query**: `SELECT * FROM profiles`

#### Get users by first name
**Tool**: `Get users by first name`
**Description**: Get user data by first name (case-insensitive). Returns all matching users if multiple people have the same first name.
**Parameters**:
- `firstName` (string): The first name to search for

**Query**: `SELECT * FROM profiles WHERE first_name ILIKE $1`

---

## Proposed Queries

### User Queries

#### Get user by email
**Description**: Find a specific user by their email address
**Parameters**:
- `email` (string): User's email address

**Query**: `SELECT * FROM profiles WHERE email = $1`

#### Get user by ID
**Description**: Find a specific user by their UUID
**Parameters**:
- `userId` (uuid): User's unique identifier

**Query**: `SELECT * FROM profiles WHERE id = $1`

#### Get users by role
**Description**: Get all users with a specific role (admin, manager, employee)
**Parameters**:
- `role` (enum): User role to filter by

**Query**: `SELECT * FROM profiles WHERE role = $1`

#### Get active users
**Description**: Get all currently active users
**Parameters**: None
**Query**: `SELECT * FROM profiles WHERE active = true`

#### Get inactive users
**Description**: Get all inactive users
**Parameters**: None
**Query**: `SELECT * FROM profiles WHERE active = false`

---

### Assignment Queries

#### Get user assignments
**Description**: Get all assignments for a specific user
**Parameters**:
- `userId` (uuid): User's unique identifier

**Query**:
```sql
SELECT a.*, s.date, s.start_time, s.end_time, s.capacity
FROM assignments a
JOIN slots s ON a.slot_id = s.id
WHERE a.user_id = $1
ORDER BY s.date, s.start_time
```

#### Get confirmed assignments for user
**Description**: Get only confirmed assignments for a user
**Parameters**:
- `userId` (uuid): User's unique identifier

**Query**:
```sql
SELECT a.*, s.date, s.start_time, s.end_time
FROM assignments a
JOIN slots s ON a.slot_id = s.id
WHERE a.user_id = $1 AND a.assignment_status = 'confirmed'
ORDER BY s.date, s.start_time
```

#### Get waitlisted assignments for user
**Description**: Get waitlisted assignments for a user
**Parameters**:
- `userId` (uuid): User's unique identifier

**Query**:
```sql
SELECT a.*, s.date, s.start_time, s.end_time
FROM assignments a
JOIN slots s ON a.slot_id = s.id
WHERE a.user_id = $1 AND a.assignment_status = 'waitlisted'
ORDER BY s.date, s.start_time
```

#### Get assignments for date
**Description**: Get all assignments for a specific date
**Parameters**:
- `date` (date): The date to query

**Query**:
```sql
SELECT a.*, p.first_name, p.last_name, p.email, s.start_time, s.end_time
FROM assignments a
JOIN profiles p ON a.user_id = p.id
JOIN slots s ON a.slot_id = s.id
WHERE s.date = $1
ORDER BY s.start_time, p.last_name
```

#### Get assignments for date range
**Description**: Get all assignments within a date range
**Parameters**:
- `startDate` (date): Start of date range
- `endDate` (date): End of date range

**Query**:
```sql
SELECT a.*, p.first_name, p.last_name, s.date, s.start_time, s.end_time
FROM assignments a
JOIN profiles p ON a.user_id = p.id
JOIN slots s ON a.slot_id = s.id
WHERE s.date BETWEEN $1 AND $2
ORDER BY s.date, s.start_time, p.last_name
```

#### Get slot assignments with capacity
**Description**: Get all assignments for a slot showing current vs. capacity
**Parameters**:
- `slotId` (integer): Slot ID

**Query**:
```sql
SELECT
  s.id, s.date, s.start_time, s.end_time, s.capacity,
  COUNT(CASE WHEN a.assignment_status = 'confirmed' THEN 1 END) as confirmed_count,
  COUNT(CASE WHEN a.assignment_status = 'waitlisted' THEN 1 END) as waitlisted_count,
  json_agg(
    json_build_object(
      'user_id', p.id,
      'name', p.first_name || ' ' || p.last_name,
      'status', a.assignment_status
    )
  ) as assignments
FROM slots s
LEFT JOIN assignments a ON s.id = a.slot_id
LEFT JOIN profiles p ON a.user_id = p.id
WHERE s.id = $1
GROUP BY s.id
```

---

### Slot Queries

#### Get slots by date
**Description**: Get all time slots for a specific date
**Parameters**:
- `date` (date): The date to query

**Query**:
```sql
SELECT
  s.*,
  COUNT(CASE WHEN a.assignment_status = 'confirmed' THEN 1 END) as confirmed_count,
  s.capacity - COUNT(CASE WHEN a.assignment_status = 'confirmed' THEN 1 END) as available_spots
FROM slots s
LEFT JOIN assignments a ON s.id = a.slot_id
WHERE s.date = $1
GROUP BY s.id
ORDER BY s.start_time
```

#### Get available slots
**Description**: Get slots that still have available capacity
**Parameters**:
- `date` (date): Optional - filter by specific date

**Query**:
```sql
SELECT
  s.*,
  COUNT(CASE WHEN a.assignment_status = 'confirmed' THEN 1 END) as confirmed_count,
  s.capacity - COUNT(CASE WHEN a.assignment_status = 'confirmed' THEN 1 END) as available_spots
FROM slots s
LEFT JOIN assignments a ON s.id = a.slot_id
WHERE ($1::date IS NULL OR s.date = $1)
GROUP BY s.id
HAVING COUNT(CASE WHEN a.assignment_status = 'confirmed' THEN 1 END) < s.capacity
ORDER BY s.date, s.start_time
```

#### Get fully booked slots
**Description**: Get slots that are at full capacity
**Parameters**:
- `date` (date): Optional - filter by specific date

**Query**:
```sql
SELECT
  s.*,
  COUNT(a.id) as total_assignments
FROM slots s
LEFT JOIN assignments a ON s.id = a.slot_id AND a.assignment_status = 'confirmed'
WHERE ($1::date IS NULL OR s.date = $1)
GROUP BY s.id
HAVING COUNT(a.id) >= s.capacity
ORDER BY s.date, s.start_time
```

#### Get default slots by day
**Description**: Get recurring slot templates for a specific day of week
**Parameters**:
- `dayOfWeek` (integer): Day of week (0-6, where 0 is Sunday)

**Query**: `SELECT * FROM default_slots WHERE dotw = $1 ORDER BY start_time`

---

### Session Queries

#### Get user sessions
**Description**: Get all clock in/out sessions for a user
**Parameters**:
- `userId` (uuid): User's unique identifier

**Query**:
```sql
SELECT s.*, p.first_name, p.last_name
FROM sessions s
JOIN profiles p ON s.user_id = p.id
WHERE s.user_id = $1
ORDER BY s.clock_in DESC
```

#### Get active sessions
**Description**: Get all currently active sessions (clocked in but not clocked out)
**Parameters**: None
**Query**:
```sql
SELECT s.*, p.first_name, p.last_name, p.email
FROM sessions s
JOIN profiles p ON s.user_id = p.id
WHERE s.clock_out IS NULL
ORDER BY s.clock_in
```

#### Get sessions by date
**Description**: Get all sessions for a specific date
**Parameters**:
- `date` (date): The date to query

**Query**:
```sql
SELECT s.*, p.first_name, p.last_name, p.role
FROM sessions s
JOIN profiles p ON s.user_id = p.id
WHERE DATE(s.clock_in) = $1
ORDER BY s.clock_in
```

#### Get sessions by date range
**Description**: Get all sessions within a date range
**Parameters**:
- `startDate` (date): Start of date range
- `endDate` (date): End of date range

**Query**:
```sql
SELECT s.*, p.first_name, p.last_name, p.role
FROM sessions s
JOIN profiles p ON s.user_id = p.id
WHERE DATE(s.clock_in) BETWEEN $1 AND $2
ORDER BY s.clock_in
```

#### Calculate user hours worked
**Description**: Calculate total hours worked by a user in a date range
**Parameters**:
- `userId` (uuid): User's unique identifier
- `startDate` (date): Start of date range
- `endDate` (date): End of date range

**Query**:
```sql
SELECT
  p.id,
  p.first_name,
  p.last_name,
  COUNT(s.id) as session_count,
  SUM(EXTRACT(EPOCH FROM (s.clock_out - s.clock_in)) / 3600) as total_hours
FROM sessions s
JOIN profiles p ON s.user_id = p.id
WHERE s.user_id = $1
  AND s.clock_out IS NOT NULL
  AND DATE(s.clock_in) BETWEEN $2 AND $3
GROUP BY p.id, p.first_name, p.last_name
```

#### Get unscheduled clock-ins
**Description**: Get sessions where user clocked in but wasn't scheduled
**Parameters**:
- `startDate` (date): Optional start date
- `endDate` (date): Optional end date

**Query**:
```sql
SELECT s.*, p.first_name, p.last_name, p.email
FROM sessions s
JOIN profiles p ON s.user_id = p.id
WHERE s.was_scheduled = false
  AND ($1::date IS NULL OR DATE(s.clock_in) >= $1)
  AND ($2::date IS NULL OR DATE(s.clock_in) <= $2)
ORDER BY s.clock_in DESC
```

---

### Reporting Queries

#### User schedule summary
**Description**: Get a summary of a user's upcoming schedule
**Parameters**:
- `userId` (uuid): User's unique identifier
- `daysAhead` (integer): Number of days to look ahead (default 7)

**Query**:
```sql
SELECT
  s.date,
  s.start_time,
  s.end_time,
  a.assignment_status,
  EXTRACT(EPOCH FROM (s.end_time - s.start_time)) / 3600 as hours
FROM assignments a
JOIN slots s ON a.slot_id = s.id
WHERE a.user_id = $1
  AND s.date BETWEEN CURRENT_DATE AND CURRENT_DATE + $2
ORDER BY s.date, s.start_time
```

#### Daily staffing report
**Description**: Get staffing levels for each day in a date range
**Parameters**:
- `startDate` (date): Start of date range
- `endDate` (date): End of date range

**Query**:
```sql
SELECT
  s.date,
  COUNT(DISTINCT s.id) as total_slots,
  SUM(s.capacity) as total_capacity,
  COUNT(CASE WHEN a.assignment_status = 'confirmed' THEN 1 END) as confirmed_assignments,
  COUNT(CASE WHEN a.assignment_status = 'waitlisted' THEN 1 END) as waitlisted_assignments,
  SUM(s.capacity) - COUNT(CASE WHEN a.assignment_status = 'confirmed' THEN 1 END) as available_spots
FROM slots s
LEFT JOIN assignments a ON s.id = a.slot_id
WHERE s.date BETWEEN $1 AND $2
GROUP BY s.date
ORDER BY s.date
```

#### User attendance report
**Description**: Compare scheduled assignments vs actual clock-ins for a user
**Parameters**:
- `userId` (uuid): User's unique identifier
- `startDate` (date): Start of date range
- `endDate` (date): End of date range

**Query**:
```sql
SELECT
  s.date,
  s.start_time,
  s.end_time,
  a.assignment_status,
  CASE
    WHEN ses.id IS NOT NULL THEN 'Present'
    ELSE 'Absent'
  END as attendance_status,
  ses.clock_in,
  ses.clock_out
FROM assignments a
JOIN slots s ON a.slot_id = s.id
LEFT JOIN sessions ses ON a.user_id = ses.user_id
  AND DATE(ses.clock_in) = s.date
WHERE a.user_id = $1
  AND s.date BETWEEN $2 AND $3
ORDER BY s.date, s.start_time
```

#### Employees by total hours
**Description**: Rank employees by total hours worked
**Parameters**:
- `startDate` (date): Start of date range
- `endDate` (date): End of date range
- `limit` (integer): Number of top employees to return

**Query**:
```sql
SELECT
  p.id,
  p.first_name,
  p.last_name,
  p.role,
  COUNT(s.id) as session_count,
  SUM(EXTRACT(EPOCH FROM (s.clock_out - s.clock_in)) / 3600) as total_hours,
  AVG(EXTRACT(EPOCH FROM (s.clock_out - s.clock_in)) / 3600) as avg_hours_per_session
FROM sessions s
JOIN profiles p ON s.user_id = p.id
WHERE s.clock_out IS NOT NULL
  AND DATE(s.clock_in) BETWEEN $1 AND $2
GROUP BY p.id, p.first_name, p.last_name, p.role
ORDER BY total_hours DESC
LIMIT $3
```

#### Waitlist conversion rate
**Description**: Show how many waitlisted assignments get converted to confirmed
**Parameters**:
- `startDate` (date): Start of date range
- `endDate` (date): End of date range

**Query**:
```sql
SELECT
  COUNT(CASE WHEN assignment_status = 'waitlisted' THEN 1 END) as total_waitlisted,
  COUNT(CASE WHEN assignment_status = 'confirmed' THEN 1 END) as total_confirmed,
  ROUND(
    COUNT(CASE WHEN assignment_status = 'confirmed' THEN 1 END)::numeric /
    NULLIF(COUNT(*), 0) * 100,
    2
  ) as confirmation_rate
FROM assignments a
JOIN slots s ON a.slot_id = s.id
WHERE s.date BETWEEN $1 AND $2
```

---

## Implementation Priority

### High Priority (Immediate Need)
1. Get user by email
2. Get user by ID
3. Get user assignments
4. Get slots by date
5. Get active sessions
6. Get sessions by date

### Medium Priority (Useful for Reports)
1. Get assignments for date
2. Calculate user hours worked
3. Daily staffing report
4. Get available slots
5. User schedule summary

### Low Priority (Advanced Features)
1. User attendance report
2. Employees by total hours
3. Waitlist conversion rate
4. Get fully booked slots
5. Get unscheduled clock-ins
