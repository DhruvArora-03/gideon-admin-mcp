import { McpServer, StreamableHttpTransport } from "mcp-lite";
import { z } from "zod";
import { getAllUsers, getUsersByFirstName } from "./queries";

const mcp = new McpServer({
  name: "gideon-admin-mcp",
  version: "1.0.0",
  schemaAdapter: (schema) => z.toJSONSchema(schema as z.ZodType),
});

mcp.tool("Get all user info", {
  description:
    "Get some basic information about all of the users in the database",
  handler: async () => {
    try {
      const users = await getAllUsers();
      return {
        content: users.map((user: any) => ({
          type: "text",
          text: JSON.stringify(user),
        })),
      };
    } catch (error: any) {
      console.log(error);
      return {
        content: [{ type: "text", text: error.message ?? "unknown error" }],
      };
    }
  },
});

mcp.tool("Get users by first name", {
  description:
    "Get user data by first name. Returns all matching users if multiple people have the same first name. Case-insensitive search.",
  inputSchema: z.object({
    firstName: z.string().describe("The first name to search for"),
  }),
  handler: async (args) => {
    try {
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
    } catch (error: any) {
      console.log(error);
      return {
        content: [{ type: "text", text: error.message ?? "unknown error" }],
      };
    }
  },
});

const transport = new StreamableHttpTransport();
const httpHandler = transport.bind(mcp);

export default httpHandler;
