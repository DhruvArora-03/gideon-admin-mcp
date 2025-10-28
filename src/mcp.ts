import { McpServer, StreamableHttpTransport } from "mcp-lite";
import { z } from "zod";
import {
  getAllUsers,
  getUsersByFirstName,
  getUserByEmail,
  getUserById,
  getUserAssignments,
  getSlotsByDate,
  getActiveSessions,
  getSessionsByDate,
  getAssignmentsForDate,
  calculateUserHoursWorked,
  getDailyStaffingReport,
  getAvailableSlots,
  getUserScheduleSummary,
} from "./queries";

const mcp = new McpServer({
  name: "gideon-admin-mcp",
  version: "1.0.0",
  schemaAdapter: (schema) => z.toJSONSchema(schema as z.ZodType),
});

mcp.tool("Get all user info", {
  description:
    "Get some basic information about all of the users in the database",
  handler: async () => {
    const users = await getAllUsers();
    return {
      content: users.map((user: any) => ({
        type: "text",
        text: JSON.stringify(user),
      })),
    };
  },
});

mcp.tool("Get users by first name", {
  description:
    "Get user data by first name. Returns all matching users if multiple people have the same first name. Case-insensitive search.",
  inputSchema: z.object({
    firstName: z.string().describe("The first name to search for"),
  }),
  handler: async (args) => {
    const users = await getUsersByFirstName(args.firstName);
    if (users.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: `No users found with first name: ${args.firstName}`,
          },
        ],
      };
    }
    return {
      content: users.map((user: any) => ({
        type: "text",
        text: JSON.stringify(user),
      })),
    };
  },
});

mcp.tool("Get user by email", {
  description: "Find a specific user by their email address",
  inputSchema: z.object({
    email: z.string().email().describe("User's email address"),
  }),
  handler: async (args) => {
    const users = await getUserByEmail(args.email);
    if (users.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: `No user found with email: ${args.email}`,
          },
        ],
      };
    }
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(users[0]),
        },
      ],
    };
  },
});

mcp.tool("Get user by ID", {
  description: "Find a specific user by their UUID",
  inputSchema: z.object({
    userId: z.string().uuid().describe("User's unique identifier"),
  }),
  handler: async (args) => {
    const users = await getUserById(args.userId);
    if (users.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: `No user found with ID: ${args.userId}`,
          },
        ],
      };
    }
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(users[0]),
        },
      ],
    };
  },
});

mcp.tool("Get user assignments", {
  description:
    "Get all assignments for a specific user, including slot details (date, time, capacity)",
  inputSchema: z.object({
    userId: z.string().uuid().describe("User's unique identifier"),
  }),
  handler: async (args) => {
    const assignments = await getUserAssignments(args.userId);
    if (assignments.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: `No assignments found for user ID: ${args.userId}`,
          },
        ],
      };
    }
    return {
      content: assignments.map((assignment: any) => ({
        type: "text",
        text: JSON.stringify(assignment),
      })),
    };
  },
});

mcp.tool("Get slots by date", {
  description:
    "Get all time slots for a specific date with confirmed count and available spots",
  inputSchema: z.object({
    date: z.string().describe("The date to query (YYYY-MM-DD format)"),
  }),
  handler: async (args) => {
    const slots = await getSlotsByDate(args.date);
    if (slots.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: `No slots found for date: ${args.date}`,
          },
        ],
      };
    }
    return {
      content: slots.map((slot: any) => ({
        type: "text",
        text: JSON.stringify(slot),
      })),
    };
  },
});

mcp.tool("Get active sessions", {
  description:
    "Get all currently active sessions (clocked in but not clocked out)",
  handler: async () => {
    const sessions = await getActiveSessions();
    if (sessions.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: "No active sessions found",
          },
        ],
      };
    }
    return {
      content: sessions.map((session: any) => ({
        type: "text",
        text: JSON.stringify(session),
      })),
    };
  },
});

mcp.tool("Get sessions by date", {
  description:
    "Get all sessions for a specific date with user details (name, role)",
  inputSchema: z.object({
    date: z.string().describe("The date to query (YYYY-MM-DD format)"),
  }),
  handler: async (args) => {
    const sessions = await getSessionsByDate(args.date);
    if (sessions.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: `No sessions found for date: ${args.date}`,
          },
        ],
      };
    }
    return {
      content: sessions.map((session: any) => ({
        type: "text",
        text: JSON.stringify(session),
      })),
    };
  },
});

mcp.tool("Get assignments for date", {
  description:
    "Get all assignments for a specific date with user and slot details",
  inputSchema: z.object({
    date: z.string().describe("The date to query (YYYY-MM-DD format)"),
  }),
  handler: async (args) => {
    const assignments = await getAssignmentsForDate(args.date);
    if (assignments.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: `No assignments found for date: ${args.date}`,
          },
        ],
      };
    }
    return {
      content: assignments.map((assignment: any) => ({
        type: "text",
        text: JSON.stringify(assignment),
      })),
    };
  },
});

mcp.tool("Calculate user hours worked", {
  description:
    "Calculate total hours worked by a user within a date range, including session count",
  inputSchema: z.object({
    userId: z.string().uuid().describe("User's unique identifier"),
    startDate: z.string().describe("Start date (YYYY-MM-DD format)"),
    endDate: z.string().describe("End date (YYYY-MM-DD format)"),
  }),
  handler: async (args) => {
    const results = await calculateUserHoursWorked(
      args.userId,
      args.startDate,
      args.endDate
    );
    if (results.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: `No completed sessions found for user ${args.userId} between ${args.startDate} and ${args.endDate}`,
          },
        ],
      };
    }
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(results[0]),
        },
      ],
    };
  },
});

mcp.tool("Get daily staffing report", {
  description:
    "Get staffing levels for each day in a date range with slot counts, capacity, and assignment details",
  inputSchema: z.object({
    startDate: z.string().describe("Start date (YYYY-MM-DD format)"),
    endDate: z.string().describe("End date (YYYY-MM-DD format)"),
  }),
  handler: async (args) => {
    const report = await getDailyStaffingReport(args.startDate, args.endDate);
    if (report.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: `No slots found between ${args.startDate} and ${args.endDate}`,
          },
        ],
      };
    }
    return {
      content: report.map((day: any) => ({
        type: "text",
        text: JSON.stringify(day),
      })),
    };
  },
});

mcp.tool("Get available slots", {
  description:
    "Get slots that still have available capacity. Optionally filter by a specific date.",
  inputSchema: z.object({
    date: z
      .string()
      .optional()
      .describe("Optional date to filter by (YYYY-MM-DD format)"),
  }),
  handler: async (args) => {
    const slots = await getAvailableSlots(args.date);
    if (slots.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: args.date
              ? `No available slots found for date: ${args.date}`
              : "No available slots found",
          },
        ],
      };
    }
    return {
      content: slots.map((slot: any) => ({
        type: "text",
        text: JSON.stringify(slot),
      })),
    };
  },
});

mcp.tool("Get user schedule summary", {
  description:
    "Get a summary of a user's upcoming schedule with assignment status and hours",
  inputSchema: z.object({
    userId: z.string().uuid().describe("User's unique identifier"),
    daysAhead: z
      .number()
      .int()
      .positive()
      .default(7)
      .describe("Number of days to look ahead (default: 7)"),
  }),
  handler: async (args) => {
    const schedule = await getUserScheduleSummary(
      args.userId,
      args.daysAhead || 7
    );
    if (schedule.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: `No upcoming assignments found for user ${args.userId} in the next ${args.daysAhead || 7} days`,
          },
        ],
      };
    }
    return {
      content: schedule.map((item: any) => ({
        type: "text",
        text: JSON.stringify(item),
      })),
    };
  },
});

const transport = new StreamableHttpTransport();
const httpHandler = transport.bind(mcp);

export default httpHandler;
