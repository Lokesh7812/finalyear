
import { db } from "../server/db";
import { users, generations } from "../shared/schema";

async function main() {
    console.log("🔍 Inspecting Database Contents...");
    console.log("📂 Database Location: data/teclanc.db");

    console.log("\n👤 Users Table:");
    const allUsers = await db.select().from(users);
    if (allUsers.length === 0) {
        console.log("   (No users found)");
    } else {
        console.table(allUsers.map(u => ({
            id: u.id.substring(0, 8) + "...",
            name: u.name,
            email: u.email || "(no email)",
            mobile: u.mobile || "(no mobile)",
            googleId: u.googleId ? "✅ Linked" : "❌",
            createdAt: u.createdAt
        })));
    }

    console.log("\n✨ Generations Table:");
    const allGenerations = await db.select().from(generations);
    if (allGenerations.length === 0) {
        console.log("   (No generations found)");
    } else {
        console.table(allGenerations.map(g => ({
            id: g.id.substring(0, 8) + "...",
            userId: g.userId ? g.userId.substring(0, 8) + "..." : "(anon)",
            prompt: g.prompt.substring(0, 30) + (g.prompt.length > 30 ? "..." : ""),
            createdAt: g.createdAt
        })));
    }
}

main().catch(console.error);
