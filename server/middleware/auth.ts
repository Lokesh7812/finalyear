import type { Request, Response, NextFunction } from "express";
import { verifyToken, getTokenFromCookie } from "../auth";
import { storage } from "../storage";
import type { AuthUser } from "@shared/schema";

// Extend Express Request with user property
declare global {
    namespace Express {
        interface Request {
            user?: AuthUser;
        }
    }
}

/**
 * Middleware that requires a valid JWT token.
 * Attaches the user object (without passwordHash) to req.user.
 * Returns 401 if no valid token is found.
 */
export async function requireAuth(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const token = getTokenFromCookie(req.cookies);
        if (!token) {
            res.status(401).json({ error: "Authentication required" });
            return;
        }

        const decoded = verifyToken(token);
        if (!decoded) {
            res.status(401).json({ error: "Invalid or expired token" });
            return;
        }

        const user = await storage.getUser(decoded.userId);
        if (!user) {
            res.status(401).json({ error: "User not found" });
            return;
        }

        // Strip passwordHash before attaching to request
        const { passwordHash, ...safeUser } = user;
        req.user = safeUser;
        next();
    } catch (error) {
        res.status(500).json({ error: "Authentication error" });
    }
}

/**
 * Optional auth middleware — same as requireAuth but doesn't reject.
 * If a valid token is present, attaches user; otherwise continues without user.
 */
export async function optionalAuth(
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> {
    try {
        const token = getTokenFromCookie(req.cookies);
        if (token) {
            const decoded = verifyToken(token);
            if (decoded) {
                const user = await storage.getUser(decoded.userId);
                if (user) {
                    const { passwordHash, ...safeUser } = user;
                    req.user = safeUser;
                }
            }
        }
    } catch {
        // Silently continue without user
    }
    next();
}
