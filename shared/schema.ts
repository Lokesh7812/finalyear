import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// ────────────────────────────────────────────
// Users
// ────────────────────────────────────────────
export const users = sqliteTable("users", {
  id: text("id", { length: 36 })
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name").notNull(),
  email: text("email").unique(),
  mobile: text("mobile").unique(),
  passwordHash: text("password_hash"),
  googleId: text("google_id").unique(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/** Input type for createUser — id and createdAt are auto-generated */
export type CreateUserInput = Omit<InsertUser, "id" | "createdAt">;

/** Safe user type — never expose passwordHash to the frontend */
export type AuthUser = Omit<User, "passwordHash">;

// ────────────────────────────────────────────
// Generations
// ────────────────────────────────────────────
export const generations = sqliteTable("generations", {
  id: text("id", { length: 36 }).primaryKey(),
  userId: text("user_id", { length: 36 }),
  prompt: text("prompt").notNull(),
  generatedHtml: text("generated_html").notNull(),
  generatedCss: text("generated_css"),
  generatedJs: text("generated_js"),
  files: text("files").default("[]"), // Stored as JSON string
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type ProjectFile = {
  name: string;
  type: "html" | "css" | "js";
  content: string;
};

export const insertGenerationSchema = createInsertSchema(generations).omit({
  id: true,
  createdAt: true,
});

export type InsertGeneration = z.infer<typeof insertGenerationSchema>;
export type Generation = typeof generations.$inferSelect;

export const generateRequestSchema = z.object({
  prompt: z
    .string()
    .min(10, "Please describe your website in at least 10 characters"),
});

export type GenerateRequest = z.infer<typeof generateRequestSchema>;

// ────────────────────────────────────────────
// Auth validation schemas
// ────────────────────────────────────────────
export const registerSchema = z
  .object({
    name: z.string().min(1, "Name is required"),
    email: z.string().email("Invalid email address").optional().or(z.literal("")),
    mobile: z
      .string()
      .regex(/^\+?[1-9]\d{6,14}$/, "Invalid mobile number")
      .optional()
      .or(z.literal("")),
    password: z.string().min(6, "Password must be at least 6 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })
  .refine((data) => (data.email && data.email.length > 0) || (data.mobile && data.mobile.length > 0), {
    message: "Email or mobile number is required",
    path: ["email"],
  });

export type RegisterRequest = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  emailOrMobile: z.string().min(1, "Email or mobile is required"),
  password: z.string().min(1, "Password is required"),
});

export type LoginRequest = z.infer<typeof loginSchema>;

// ────────────────────────────────────────────
// Teams
// ────────────────────────────────────────────
export const teams = sqliteTable("teams", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  ownerId: text("owner_id", { length: 36 }).notNull(),
  htmlCode: text("html_code").default(""),
  cssCode: text("css_code").default(""),
  jsCode: text("js_code").default(""),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type Team = typeof teams.$inferSelect;
export type InsertTeam = typeof teams.$inferInsert;

// ────────────────────────────────────────────
// Team Members
// ────────────────────────────────────────────
export const teamMembers = sqliteTable("team_members", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  teamId: integer("team_id").notNull(),
  userId: text("user_id", { length: 36 }).notNull(),
});

export type TeamMember = typeof teamMembers.$inferSelect;
