import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { generateRequestSchema, registerSchema, loginSchema } from "@shared/schema";
import archiver from "archiver";
import { Readable } from "stream";
import {
  hashPassword,
  comparePassword,
  generateToken,
  setTokenCookie,
  clearTokenCookie,
  verifyGoogleToken,
} from "./auth";
import { requireAuth } from "./middleware/auth";

// OpenRouter API Configuration
if (!process.env.OPENROUTER_API_KEY) {
  throw new Error("OPENROUTER_API_KEY is missing. Check your .env file");
}

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";

// Use the officially recommended free model from memory
// google/gemini-2.5-flash is confirmed to work with OpenRouter
// google/gemini-2.5-flash is confirmed to work with OpenRouter
// google/gemini-2.5-flash is confirmed to work with OpenRouter
const FREE_MODEL = 'google/gemini-2.5-flash';
const MAX_TOKENS = 6000; // Decreased to safe limit to avoid 402 errors

// Rate limiting - track requests (adjusted for better model)
const requestTracker = {
  requests: [] as number[],
  maxRequestsPerMinute: 8, // Reasonable limit for free tier
  maxRequestsPerDay: 150,  // Daily limit for free tier
};

function canMakeRequest(): { allowed: boolean; waitTime?: number; reason?: string } {
  const now = Date.now();
  const oneMinuteAgo = now - 60 * 1000;
  const oneDayAgo = now - 24 * 60 * 60 * 1000;

  // Clean old requests
  requestTracker.requests = requestTracker.requests.filter(time => time > oneDayAgo);

  // Check per-minute limit
  const recentRequests = requestTracker.requests.filter(time => time > oneMinuteAgo);
  if (recentRequests.length >= requestTracker.maxRequestsPerMinute) {
    const oldestRecent = Math.min(...recentRequests);
    const waitTime = Math.ceil((oldestRecent + 60 * 1000 - now) / 1000);
    return {
      allowed: false,
      waitTime,
      reason: `Rate limit: ${requestTracker.maxRequestsPerMinute} requests/minute. Please wait ${waitTime}s.`
    };
  }

  // Check daily limit
  if (requestTracker.requests.length >= requestTracker.maxRequestsPerDay) {
    return {
      allowed: false,
      reason: `Daily quota exceeded (${requestTracker.maxRequestsPerDay} requests/day). Try again tomorrow.`
    };
  }

  return { allowed: true };
}

function trackRequest() {
  requestTracker.requests.push(Date.now());
}

const SYSTEM_PROMPT = `You are an expert Senior Web Developer & UI/UX Designer. 
Your goal is to generate "AWARD-WINNING" website code that is visually stunning, modern, and fully responsive.

RETURN FORMAT (JSON ONLY):
{
  "files": {
    "index.html": "<!DOCTYPE html>...",
    "style.css": "/* CSS */...",
    "script.js": "// JS..."
  }
}

STRICT GUIDELINES:
1. DESIGN EXCELLENCE
   - Use beautiful, harmonious color palettes (gradients, subtle shadows, glassmorphism).
   - Typography must be modern and readable (sans-serif for body, stylish headings).
   - Use plenty of whitespace (padding/margin) for a clean look.
   - Add subtle animations and transitions (hover effects, fade-ins) to make it feel "alive".

2. TECHNICAL STANDARDS
   - HTML: Semantic HTML5 only. Accessible structure.
   - CSS: Modern CSS3. Flexbox & Grid layouts. CSS Variables for theme colors.
   - JS: ES6+ syntax. Clean, efficient, and error-free.
   - RESPONSIVE: Mobile-first approach. MUST look perfect on Phone, Tablet, and Desktop.

3. CONTENT
   - Use realistic placeholder text (Micah, Lorem Ipsum is okay but context-aware is better).
   - Use placeholder images (e.g., https://placehold.co/600x400) where appropriate.

CRITICAL RULES:
- RETURN ONLY RAW JSON. DO NOT wrap in \`\`\`json or markdown blocks.
- MINIFY CSS and JS slightly to save tokens, but keep it readable enough if needed.
- TOTAL OUTPUT MUST BE UNDER 7000 TOKENS to avoid cutoffs.
- DO NOT hallucinate external CSS/JS libraries unless they are CDN links (e.g., Google Fonts, FontAwesome). Prefer native CSS.`;

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // ══════════════════════════════════════
  // AUTH ROUTES
  // ══════════════════════════════════════

  // Register
  app.post("/api/auth/register", async (req, res) => {
    try {
      const validation = registerSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          error: validation.error.errors[0]?.message || "Invalid input",
        });
      }

      const { name, email, mobile, password } = validation.data;

      // Check if user already exists
      if (email) {
        const existing = await storage.getUserByEmail(email);
        if (existing) {
          return res.status(409).json({ error: "Email already registered" });
        }
      }
      if (mobile) {
        const existing = await storage.getUserByMobile(mobile);
        if (existing) {
          return res.status(409).json({ error: "Mobile number already registered" });
        }
      }

      const passwordHash = await hashPassword(password);
      const user = await storage.createUser({
        name,
        email: email || null,
        mobile: mobile || null,
        passwordHash,
      });

      const token = generateToken(user.id);
      setTokenCookie(res, token);

      const { passwordHash: _, ...safeUser } = user;
      return res.status(201).json({ user: safeUser });
    } catch (error: any) {
      console.error("Register error:", error);
      return res.status(500).json({ error: "Registration failed" });
    }
  });

  // Login
  app.post("/api/auth/login", async (req, res) => {
    try {
      const validation = loginSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          error: validation.error.errors[0]?.message || "Invalid input",
        });
      }

      const { emailOrMobile, password } = validation.data;

      // Try finding user by email first, then by mobile
      let user = await storage.getUserByEmail(emailOrMobile);
      if (!user) {
        user = await storage.getUserByMobile(emailOrMobile);
      }

      if (!user || !user.passwordHash) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const isValid = await comparePassword(password, user.passwordHash);
      if (!isValid) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const token = generateToken(user.id);
      setTokenCookie(res, token);

      const { passwordHash: _, ...safeUser } = user;
      return res.json({ user: safeUser });
    } catch (error: any) {
      console.error("Login error:", error);
      return res.status(500).json({ error: "Login failed" });
    }
  });

  // Google OAuth
  app.post("/api/auth/google", async (req, res) => {
    try {
      const { idToken } = req.body;
      if (!idToken) {
        return res.status(400).json({ error: "Missing Google ID token" });
      }

      const googleUser = await verifyGoogleToken(idToken);
      if (!googleUser) {
        return res.status(401).json({ error: "Invalid Google token" });
      }

      // Find existing user by googleId or email
      let user = await storage.getUserByGoogleId(googleUser.sub);
      if (!user && googleUser.email) {
        user = await storage.getUserByEmail(googleUser.email);
        // Link Google ID to existing email account
        // (would need an update method; for now, just use the existing account)
      }

      // Create new user if not found
      if (!user) {
        user = await storage.createUser({
          name: googleUser.name,
          email: googleUser.email,
          googleId: googleUser.sub,
        });
      }

      const token = generateToken(user.id);
      setTokenCookie(res, token);

      const { passwordHash: _, ...safeUser } = user;
      return res.json({ user: safeUser });
    } catch (error: any) {
      console.error("Google auth error:", error);
      return res.status(500).json({ error: "Google authentication failed" });
    }
  });

  // Logout
  app.post("/api/auth/logout", (_req, res) => {
    clearTokenCookie(res);
    return res.json({ success: true });
  });

  // Batch get users
  app.post("/api/users/batch", requireAuth, async (req, res) => {
    try {
      const { ids } = req.body;
      if (!Array.isArray(ids)) {
        return res.status(400).json({ error: "Invalid user IDs array" });
      }

      const foundUsers = await storage.getUsersByIds(ids);
      const safeUsers = foundUsers.map(({ id, name }) => ({ id, name }));
      return res.json({ users: safeUsers });
    } catch (error: any) {
      console.error("Batch users error:", error);
      return res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  // ══════════════════════════════════════
  // GENERATION ROUTES (protected)
  // ══════════════════════════════════════

  // Generate website using OpenAI
  app.post("/api/generate", requireAuth, async (req, res) => {
    try {
      // Check rate limits before processing
      const rateLimitCheck = canMakeRequest();
      if (!rateLimitCheck.allowed) {
        return res.status(429).json({
          error: rateLimitCheck.reason,
          code: "RATE_LIMIT",
          waitTime: rateLimitCheck.waitTime
        });
      }

      const validation = generateRequestSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({
          error: validation.error.errors[0]?.message || "Invalid request"
        });
      }

      const { prompt } = validation.data;

      // Track this request
      trackRequest();

      // Generate content using OpenRouter API
      // Retry logic: Try once, if 429 wait 5s and retry once more
      let generatedText: string | undefined;
      let lastError: any;

      // Try initial request
      try {
        console.log(`Calling OpenRouter API with model: ${FREE_MODEL}`);

        const response = await fetch(OPENROUTER_API_URL, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
            'Content-Type': 'application/json',
            'HTTP-Referer': 'https://teclanc.ai',
            'X-Title': 'Teclanc AI Website Builder'
          },
          body: JSON.stringify({
            model: FREE_MODEL,
            max_tokens: MAX_TOKENS,
            messages: [
              {
                role: 'system',
                content: SYSTEM_PROMPT
              },
              {
                role: 'user',
                content: prompt
              }
            ]
          })
        });

        // Handle HTTP errors
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          const error: any = new Error(errorData.error?.message || `HTTP ${response.status}`);
          error.status = response.status;
          throw error;
        }

        const data = await response.json();
        generatedText = data.choices?.[0]?.message?.content;

        if (!generatedText) {
          throw new Error('Empty response from API');
        }

      } catch (apiError: any) {
        lastError = apiError;

        // If it's a 429 rate limit error, wait and retry ONCE
        if (apiError?.status === 429) {
          console.log('Rate limit (429) detected. Waiting 5 seconds before retry...');

          // Wait 5 seconds
          await new Promise(resolve => setTimeout(resolve, 5000));

          // Retry once
          try {
            console.log('Retrying API call after rate limit...');

            const retryResponse = await fetch(OPENROUTER_API_URL, {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
                'Content-Type': 'application/json',
                'HTTP-Referer': 'https://teclanc.ai',
                'X-Title': 'Teclanc AI Website Builder'
              },
              body: JSON.stringify({
                model: FREE_MODEL,
                max_tokens: MAX_TOKENS,
                messages: [
                  {
                    role: 'system',
                    content: SYSTEM_PROMPT
                  },
                  {
                    role: 'user',
                    content: prompt
                  }
                ]
              })
            });

            if (!retryResponse.ok) {
              const errorData = await retryResponse.json().catch(() => ({}));
              const error: any = new Error(errorData.error?.message || `HTTP ${retryResponse.status}`);
              error.status = retryResponse.status;
              throw error;
            }

            const retryData = await retryResponse.json();
            generatedText = retryData.choices?.[0]?.message?.content;

            if (!generatedText) {
              throw new Error('Empty response from API');
            }

            console.log('Retry successful!');

          } catch (retryError: any) {
            // Retry failed, use this error
            lastError = retryError;
            console.error('Retry failed:', retryError.message);
          }
        }

        // If we still don't have generated text, throw the last error
        if (!generatedText) {
          throw lastError;
        }
      }

      if (!generatedText) {
        return res.status(500).json({
          error: "AI returned empty response. Please retry.",
          code: "EMPTY_RESPONSE"
        });
      }

      // STEP 1: Clean up the response - remove markdown code blocks if present
      let cleanText = generatedText.trim();

      // Remove ```json and ``` markers
      if (cleanText.startsWith("```json")) {
        cleanText = cleanText.slice(7);
      } else if (cleanText.startsWith("```")) {
        cleanText = cleanText.slice(3);
      }
      if (cleanText.endsWith("```")) {
        cleanText = cleanText.slice(0, -3);
      }
      cleanText = cleanText.trim();

      // CRITICAL: Try to fix common JSON issues before parsing
      // Sometimes AI returns JSON with unescaped newlines in string values
      // This attempts to parse and stringify to normalize the JSON
      try {
        // If the JSON has literal newlines inside strings, they need to be escaped
        // Attempt a lenient parse by escaping common control characters
        const jsonWithEscapedControlChars = cleanText
          .replace(/(?<!\\)\n/g, '\\n')  // Escape unescaped newlines
          .replace(/(?<!\\)\r/g, '\\r')  // Escape unescaped carriage returns
          .replace(/(?<!\\)\t/g, '\\t'); // Escape unescaped tabs

        // Try parsing the cleaned version
        JSON.parse(jsonWithEscapedControlChars);
        cleanText = jsonWithEscapedControlChars;
      } catch (e) {
        // If that fails, continue with original cleanText
        console.log('[JSON CLEANUP] Could not pre-process JSON, using as-is');
      }

      // STEP 2: Parse JSON response with strict validation and fallback support
      let parsedResponse: { files: { "index.html": string; "style.css": string; "script.js": string } };
      try {
        // First, try parsing as-is
        const rawParsed = JSON.parse(cleanText);

        // Check if it's the new format {files: {...}}
        if (rawParsed.files && typeof rawParsed.files === 'object') {
          parsedResponse = rawParsed;

          // Validate required fields
          if (!parsedResponse.files["index.html"] || typeof parsedResponse.files["index.html"] !== 'string') {
            throw new Error('Missing or invalid "index.html" in files');
          }

          // Optional fields - set defaults if missing
          if (!parsedResponse.files["style.css"]) {
            parsedResponse.files["style.css"] = '';
          }
          if (!parsedResponse.files["script.js"]) {
            parsedResponse.files["script.js"] = '';
          }

          // Fallback: Check if it's the old format {html, css, js}
        } else if (rawParsed.html || rawParsed.css || rawParsed.js) {
          console.log('[BACKWARD COMPAT] Converting old format to new format');
          parsedResponse = {
            files: {
              "index.html": rawParsed.html || '',
              "style.css": rawParsed.css || '',
              "script.js": rawParsed.js || ''
            }
          };
        } else {
          throw new Error('Response does not match any expected format');
        }

      } catch (parseError: any) {
        console.error("[JSON PARSE ERROR]", parseError.message);
        console.error("[RAW RESPONSE]", cleanText.substring(0, 500));

        return res.status(500).json({
          error: "AI response format error. Please retry.",
          code: "INVALID_FORMAT"
        });
      }

      // STEP 3: Extract files and create backward-compatible structure
      const htmlContent = parsedResponse.files["index.html"];
      const cssContent = parsedResponse.files["style.css"] || '';
      const jsContent = parsedResponse.files["script.js"] || '';

      // Extract HTML body content for storage (remove DOCTYPE, html, head, body tags if present)
      let bodyContent = htmlContent;
      const bodyMatch = htmlContent.match(/<body[^>]*>([\s\S]*)<\/body>/i);
      if (bodyMatch) {
        bodyContent = bodyMatch[1].trim();
      }

      // STEP 4: Create combined HTML for preview (backward compatibility)
      const combinedHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Generated Website</title>
  <style>
${cssContent}
  </style>
</head>
<body>
${bodyContent}
  <script>
${jsContent}
  </script>
</body>
</html>`;

      // STEP 5: Create files array for storage
      const projectFiles = [
        { name: 'index.html', type: 'html', content: htmlContent },
        { name: 'style.css', type: 'css', content: cssContent },
        { name: 'script.js', type: 'js', content: jsContent }
      ];

      // STEP 6: Save to storage (with userId from authenticated user)
      const generation = await storage.createGeneration({
        userId: req.user!.id,
        prompt,
        generatedHtml: combinedHtml,
        generatedCss: cssContent,
        generatedJs: jsContent,
        files: JSON.stringify(projectFiles)
      });

      return res.json(generation);
    } catch (error: any) {
      console.error("Generation error:", error);

      // Handle specific API errors
      const errorMessage = error?.message?.toLowerCase() || '';

      // 429 Rate Limit - User-friendly message
      if (errorMessage.includes('rate limit') || errorMessage.includes('quota') || error?.status === 429) {
        return res.status(429).json({
          error: "Too many requests. Please wait 30-60 seconds and try again.",
          code: "RATE_LIMIT"
        });
      }

      if (errorMessage.includes('api key') || error?.status === 401 || error?.status === 403) {
        return res.status(401).json({
          error: "Invalid API key. Please check your OpenRouter API key configuration.",
          code: "INVALID_API_KEY"
        });
      }

      if (errorMessage.includes('empty response') || error?.code === 'EMPTY_RESPONSE') {
        return res.status(500).json({
          error: "AI returned an empty response. Please try again.",
          code: "EMPTY_RESPONSE"
        });
      }

      return res.status(500).json({
        error: "Failed to generate website. Please try again.",
        code: "GENERATION_FAILED"
      });
    }
  });

  // Get all generations (filtered by logged-in user)
  app.get("/api/generations", requireAuth, async (req, res) => {
    try {
      const generations = await storage.getGenerations(req.user!.id);
      return res.json(generations);
    } catch (error: any) {
      console.error("Error fetching generations:", error);
      return res.status(500).json({ error: "Failed to fetch generations" });
    }
  });

  // Get single generation
  app.get("/api/generations/:id", async (req, res) => {
    try {
      const generation = await storage.getGeneration(req.params.id);
      if (!generation) {
        return res.status(404).json({ error: "Generation not found" });
      }
      return res.json(generation);
    } catch (error: any) {
      console.error("Error fetching generation:", error);
      return res.status(500).json({ error: "Failed to fetch generation" });
    }
  });

  // Delete generation (owner check)
  app.delete("/api/generations/:id", requireAuth, async (req, res) => {
    try {
      const generation = await storage.getGeneration(req.params.id);
      if (!generation) {
        return res.status(404).json({ error: "Generation not found" });
      }
      if (generation.userId && generation.userId !== req.user!.id) {
        return res.status(403).json({ error: "Not authorized to delete this generation" });
      }
      const deleted = await storage.deleteGeneration(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Generation not found" });
      }
      return res.json({ success: true });
    } catch (error: any) {
      console.error("Error deleting generation:", error);
      return res.status(500).json({ error: "Failed to delete generation" });
    }
  });

  // Download generation as ZIP (owner check)
  app.get("/api/download/:id", requireAuth, async (req, res) => {
    try {
      const generation = await storage.getGeneration(req.params.id);
      if (!generation) {
        return res.status(404).json({ error: "Generation not found" });
      }
      if (generation.userId && generation.userId !== req.user!.id) {
        return res.status(403).json({ error: "Not authorized" });
      }

      // Extract HTML body content (remove DOCTYPE, html, head, body tags)
      let htmlContent = generation.generatedHtml;
      const bodyMatch = htmlContent.match(/<body[^>]*>([\s\S]*)<\/body>/i);
      if (bodyMatch) {
        htmlContent = bodyMatch[1].trim();
      }

      // Create index.html with proper links
      const indexHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Generated Website</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
${htmlContent}
  <script src="script.js"></script>
</body>
</html>`;

      // Set response headers
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="website-${req.params.id}.zip"`);

      // Create ZIP archive
      const archive = archiver('zip', {
        zlib: { level: 9 }
      });

      // Pipe archive to response
      archive.pipe(res);

      // Add files to ZIP
      archive.append(indexHtml, { name: 'index.html' });
      archive.append(generation.generatedCss || '/* No CSS generated */', { name: 'style.css' });
      archive.append(generation.generatedJs || '// No JavaScript generated', { name: 'script.js' });

      // Finalize the archive
      await archive.finalize();
    } catch (error: any) {
      console.error("Error creating ZIP:", error);
      if (!res.headersSent) {
        return res.status(500).json({ error: "Failed to create ZIP file" });
      }
    }
  });

  // ══════════════════════════════════════
  // TEAM ROUTES
  // ══════════════════════════════════════

  // Create a team
  app.post("/api/teams/create", requireAuth, async (req, res) => {
    try {
      const { teamName, password } = req.body;
      if (!teamName || !password) {
        return res.status(400).json({ error: "Team name and password are required" });
      }
      const existing = await storage.getTeamByName(teamName);
      if (existing) {
        return res.status(409).json({ error: "Team name already taken" });
      }
      // If user already in a team, reject
      const existingTeamId = await storage.getTeamIdForUser(req.user!.id);
      if (existingTeamId) {
        return res.status(409).json({ error: "You are already in a team. Leave first." });
      }
      const hash = await hashPassword(password);
      const team = await storage.createTeam(teamName, hash, req.user!.id);
      return res.json({ message: `Team "${teamName}" created successfully.`, teamId: team.id });
    } catch (err: any) {
      console.error("Create team error:", err);
      return res.status(500).json({ error: "Failed to create team" });
    }
  });

  // Join a team
  app.post("/api/teams/join", requireAuth, async (req, res) => {
    try {
      const { teamName, password } = req.body;
      if (!teamName || !password) {
        return res.status(400).json({ error: "Team name and password are required" });
      }
      const team = await storage.getTeamByName(teamName);
      if (!team) {
        return res.status(404).json({ error: "Team not found" });
      }
      const isValid = await comparePassword(password, team.passwordHash);
      if (!isValid) {
        return res.status(401).json({ error: "Incorrect team password" });
      }
      // If user already in a team, reject
      const existingTeamId = await storage.getTeamIdForUser(req.user!.id);
      if (existingTeamId) {
        return res.status(409).json({ error: "You are already in a team. Leave first." });
      }
      await storage.addTeamMember(team.id, req.user!.id);
      return res.json({ message: `Joined team "${teamName}" successfully.`, teamId: team.id });
    } catch (err: any) {
      console.error("Join team error:", err);
      return res.status(500).json({ error: "Failed to join team" });
    }
  });

  // Get my team info (team id + members)
  app.get("/api/teams/myteam", requireAuth, async (req, res) => {
    try {
      const teamId = await storage.getTeamIdForUser(req.user!.id);
      if (!teamId) {
        return res.json({ teamId: null, members: [] });
      }
      const members = await storage.getTeamMembers(teamId);
      return res.json({ teamId, members });
    } catch (err: any) {
      console.error("My team error:", err);
      return res.status(500).json({ error: "Failed to fetch team info" });
    }
  });

  // Get team ID for current user
  app.get("/api/teams/myid", requireAuth, async (req, res) => {
    try {
      const teamId = await storage.getTeamIdForUser(req.user!.id);
      return res.json(teamId);
    } catch (err: any) {
      console.error("Team ID error:", err);
      return res.status(500).json({ error: "Failed to fetch team ID" });
    }
  });

  // Leave a team
  app.delete("/api/teams/leave", requireAuth, async (req, res) => {
    try {
      const teamId = await storage.getTeamIdForUser(req.user!.id);
      if (!teamId) {
        return res.status(404).json({ error: "You are not in a team" });
      }
      const isOwner = await storage.isTeamOwner(req.user!.id);
      await storage.removeTeamMember(req.user!.id);
      if (isOwner) {
        // Owner leaving deletes the whole team
        await storage.deleteTeam(teamId);
        return res.json({ message: "Team disbanded (you were the owner)." });
      }
      return res.json({ message: "You have left the team." });
    } catch (err: any) {
      console.error("Leave team error:", err);
      return res.status(500).json({ error: "Failed to leave team" });
    }
  });

  // Get shared code for a team
  app.get("/api/teams/code/:teamId", requireAuth, async (req, res) => {
    try {
      const teamId = parseInt(req.params.teamId, 10);
      const code = await storage.getTeamCode(teamId);
      if (!code) {
        return res.status(404).json({ error: "Team or code not found" });
      }
      return res.json(code);
    } catch (err: any) {
      console.error("Get team code error:", err);
      return res.status(500).json({ error: "Failed to get team code" });
    }
  });

  // Save shared code for a team
  app.post("/api/teams/code", requireAuth, async (req, res) => {
    try {
      const { teamId, htmlCode, cssCode, jsCode } = req.body;
      if (!teamId) {
        return res.status(400).json({ error: "teamId is required" });
      }
      await storage.updateTeamCode(Number(teamId), htmlCode || "", cssCode || "", jsCode || "");
      return res.json({ message: "Code saved" });
    } catch (err: any) {
      console.error("Save team code error:", err);
      return res.status(500).json({ error: "Failed to save team code" });
    }
  });

  // ══════════════════════════════════════
  // WEBSOCKET SERVER (real-time code sync)
  // ══════════════════════════════════════
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  // Map: teamId -> Set<WebSocket>
  const teamRooms = new Map<number, Set<WebSocket>>();

  wss.on("connection", (ws) => {
    let joinedTeamId: number | null = null;

    ws.on("message", async (rawData) => {
      try {
        const data = JSON.parse(rawData.toString());

        // Client sends { type: "join", teamId } to subscribe to a team room
        if (data.type === "join" && data.teamId) {
          joinedTeamId = Number(data.teamId);
          if (!teamRooms.has(joinedTeamId)) {
            teamRooms.set(joinedTeamId, new Set());
          }
          teamRooms.get(joinedTeamId)!.add(ws);
          return;
        }

        // Client sends { type: "code", teamId, fileType, content } to sync code
        if (data.type === "code" && data.teamId && data.fileType !== undefined) {
          const tId = Number(data.teamId);
          const room = teamRooms.get(tId);
          if (!room) return;

          // Save to DB
          const existing = await storage.getTeamCode(tId);
          if (existing) {
            const html = data.fileType === "html" ? data.content : existing.htmlCode;
            const css = data.fileType === "css" ? data.content : existing.cssCode;
            const js = data.fileType === "js" ? data.content : existing.jsCode;
            await storage.updateTeamCode(tId, html, css, js);
          }

          // Broadcast to all others in the room
          const payload = JSON.stringify({ teamId: tId, fileType: data.fileType, content: data.content });
          room.forEach((client) => {
            if (client !== ws && client.readyState === WebSocket.OPEN) {
              client.send(payload);
            }
          });
        }
      } catch (e) {
        console.error("WS message error:", e);
      }
    });

    ws.on("close", () => {
      if (joinedTeamId !== null) {
        const room = teamRooms.get(joinedTeamId);
        if (room) {
          room.delete(ws);
          if (room.size === 0) teamRooms.delete(joinedTeamId);
        }
      }
    });
  });

  return httpServer;
}
