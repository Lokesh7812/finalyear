import {
  type User,
  type CreateUserInput,
  type Generation,
  type InsertGeneration,
  type Team,
  type TeamMember,
  users,
  generations,
  teams,
  teamMembers,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, inArray, and } from "drizzle-orm";
import { randomUUID } from "crypto";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByMobile(mobile: string): Promise<User | undefined>;
  getUserByGoogleId(googleId: string): Promise<User | undefined>;
  createUser(user: CreateUserInput): Promise<User>;
  getUsersByIds(ids: string[]): Promise<User[]>;

  // Generations
  getGenerations(userId?: string): Promise<Generation[]>;
  getGeneration(id: string): Promise<Generation | undefined>;
  createGeneration(generation: InsertGeneration): Promise<Generation>;
  deleteGeneration(id: string): Promise<boolean>;

  // Teams
  createTeam(name: string, passwordHash: string, ownerId: string): Promise<Team>;
  getTeamByName(name: string): Promise<Team | undefined>;
  getTeamById(teamId: number): Promise<Team | undefined>;
  getTeamIdForUser(userId: string): Promise<number | null>;
  addTeamMember(teamId: number, userId: string): Promise<void>;
  removeTeamMember(userId: string): Promise<void>;
  getTeamMembers(teamId: number): Promise<TeamMember[]>;
  isTeamOwner(userId: string): Promise<boolean>;
  updateTeamCode(teamId: number, htmlCode: string, cssCode: string, jsCode: string): Promise<void>;
  getTeamCode(teamId: number): Promise<{ htmlCode: string; cssCode: string; jsCode: string } | null>;
  deleteTeam(teamId: number): Promise<void>;
}

export class SqliteStorage implements IStorage {
  // ─── Users ───────────────────────────────

  async getUser(id: string): Promise<User | undefined> {
    const [user] = db.select().from(users).where(eq(users.id, id)).limit(1).all();
    return user ?? undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = db.select().from(users).where(eq(users.email, email)).limit(1).all();
    return user ?? undefined;
  }

  async getUserByMobile(mobile: string): Promise<User | undefined> {
    const [user] = db.select().from(users).where(eq(users.mobile, mobile)).limit(1).all();
    return user ?? undefined;
  }

  async getUserByGoogleId(googleId: string): Promise<User | undefined> {
    const [user] = db.select().from(users).where(eq(users.googleId, googleId)).limit(1).all();
    return user ?? undefined;
  }

  async createUser(insertUser: CreateUserInput): Promise<User> {
    const id = randomUUID();
    const now = new Date();
    const newUser: User = {
      id,
      name: insertUser.name,
      email: insertUser.email ?? null,
      mobile: insertUser.mobile ?? null,
      passwordHash: insertUser.passwordHash ?? null,
      googleId: insertUser.googleId ?? null,
      createdAt: now,
    };
    db.insert(users).values(newUser).run();
    return newUser;
  }

  async getUsersByIds(ids: string[]): Promise<User[]> {
    if (ids.length === 0) return [];
    return db.select().from(users).where(inArray(users.id, ids)).all();
  }

  // ─── Generations ─────────────────────────

  async getGenerations(userId?: string): Promise<Generation[]> {
    if (userId) {
      return db
        .select()
        .from(generations)
        .where(eq(generations.userId, userId))
        .orderBy(desc(generations.createdAt))
        .all();
    }
    return db
      .select()
      .from(generations)
      .orderBy(desc(generations.createdAt))
      .all();
  }

  async getGeneration(id: string): Promise<Generation | undefined> {
    const [gen] = db.select().from(generations).where(eq(generations.id, id)).limit(1).all();
    return gen ?? undefined;
  }

  async createGeneration(insertGeneration: InsertGeneration): Promise<Generation> {
    const id = randomUUID();
    const now = new Date();
    const generation: Generation = {
      id,
      userId: insertGeneration.userId ?? null,
      prompt: insertGeneration.prompt,
      generatedHtml: insertGeneration.generatedHtml,
      generatedCss: insertGeneration.generatedCss ?? null,
      generatedJs: insertGeneration.generatedJs ?? null,
      files: insertGeneration.files ?? "[]",
      createdAt: now,
    };
    db.insert(generations).values(generation).run();
    return generation;
  }

  async deleteGeneration(id: string): Promise<boolean> {
    const result = db.delete(generations).where(eq(generations.id, id)).run();
    return result.changes > 0;
  }

  // ─── Teams ───────────────────────────────

  async createTeam(name: string, passwordHash: string, ownerId: string): Promise<Team> {
    const now = new Date();
    db.insert(teams).values({ name, passwordHash, ownerId, htmlCode: "", cssCode: "", jsCode: "", createdAt: now }).run();
    const [team] = db.select().from(teams).where(eq(teams.name, name)).limit(1).all();
    // Add owner as first member
    db.insert(teamMembers).values({ teamId: team.id, userId: ownerId }).run();
    return team;
  }

  async getTeamByName(name: string): Promise<Team | undefined> {
    const [team] = db.select().from(teams).where(eq(teams.name, name)).limit(1).all();
    return team ?? undefined;
  }

  async getTeamById(teamId: number): Promise<Team | undefined> {
    const [team] = db.select().from(teams).where(eq(teams.id, teamId)).limit(1).all();
    return team ?? undefined;
  }

  async getTeamIdForUser(userId: string): Promise<number | null> {
    const [member] = db.select().from(teamMembers).where(eq(teamMembers.userId, userId)).limit(1).all();
    return member ? member.teamId : null;
  }

  async addTeamMember(teamId: number, userId: string): Promise<void> {
    // Prevent duplicates
    const existing = db.select().from(teamMembers)
      .where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)))
      .limit(1).all();
    if (existing.length === 0) {
      db.insert(teamMembers).values({ teamId, userId }).run();
    }
  }

  async removeTeamMember(userId: string): Promise<void> {
    db.delete(teamMembers).where(eq(teamMembers.userId, userId)).run();
  }

  async getTeamMembers(teamId: number): Promise<TeamMember[]> {
    return db.select().from(teamMembers).where(eq(teamMembers.teamId, teamId)).all();
  }

  async isTeamOwner(userId: string): Promise<boolean> {
    const teamId = await this.getTeamIdForUser(userId);
    if (!teamId) return false;
    const [team] = db.select().from(teams).where(eq(teams.id, teamId)).limit(1).all();
    return team ? team.ownerId === userId : false;
  }

  async updateTeamCode(teamId: number, htmlCode: string, cssCode: string, jsCode: string): Promise<void> {
    db.update(teams).set({ htmlCode, cssCode, jsCode }).where(eq(teams.id, teamId)).run();
  }

  async getTeamCode(teamId: number): Promise<{ htmlCode: string; cssCode: string; jsCode: string } | null> {
    const [team] = db.select().from(teams).where(eq(teams.id, teamId)).limit(1).all();
    if (!team) return null;
    return { htmlCode: team.htmlCode ?? "", cssCode: team.cssCode ?? "", jsCode: team.jsCode ?? "" };
  }

  async deleteTeam(teamId: number): Promise<void> {
    db.delete(teamMembers).where(eq(teamMembers.teamId, teamId)).run();
    db.delete(teams).where(eq(teams.id, teamId)).run();
  }
}


export const storage = new SqliteStorage();

