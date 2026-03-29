import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import type { Response } from "express";

const SALT_ROUNDS = 12;
const JWT_EXPIRY = "7d";
const COOKIE_NAME = "teclanc_token";

function getJwtSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error("JWT_SECRET environment variable is required");
    }
    return secret;
}

// ─── Password Hashing ─────────────────────

export async function hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, SALT_ROUNDS);
}

export async function comparePassword(
    password: string,
    hash: string
): Promise<boolean> {
    return bcrypt.compare(password, hash);
}

// ─── JWT ──────────────────────────────────

export function generateToken(userId: string): string {
    return jwt.sign({ userId }, getJwtSecret(), { expiresIn: JWT_EXPIRY });
}

export function verifyToken(token: string): { userId: string } | null {
    try {
        const decoded = jwt.verify(token, getJwtSecret()) as { userId: string };
        return decoded;
    } catch {
        return null;
    }
}

// ─── Cookies ──────────────────────────────

export function setTokenCookie(res: Response, token: string): void {
    res.cookie(COOKIE_NAME, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        path: "/",
    });
}

export function clearTokenCookie(res: Response): void {
    res.clearCookie(COOKIE_NAME, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
    });
}

export function getTokenFromCookie(cookies: Record<string, string>): string | undefined {
    return cookies?.[COOKIE_NAME];
}

// ─── Google OAuth Token Verification ──────

export async function verifyGoogleToken(
    idToken: string
): Promise<{ sub: string; email: string; name: string } | null> {
    try {
        const response = await fetch(
            `https://oauth2.googleapis.com/tokeninfo?id_token=${idToken}`
        );
        if (!response.ok) return null;
        const data = await response.json();
        if (!data.sub || !data.email) return null;
        return {
            sub: data.sub,
            email: data.email,
            name: data.name || data.email.split("@")[0],
        };
    } catch {
        return null;
    }
}
