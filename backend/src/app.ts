import express from "express";
import cors from "cors";
import helmet from "helmet";
import { PrismaClient } from "@prisma/client";
import { z } from "zod";
import geoip from "geoip-lite";
import dotenv from "dotenv";
import { generateShortcode, isValidShortcode } from "./utils.js";
import { Log, requestLogger, errorLogger } from "../../logging-middleware/src/index.js";

// Load environment variables
dotenv.config();

const app = express();
const prisma = new PrismaClient();

// Configuration
const PORT = parseInt(process.env.PORT || "4000", 10);
const BASE_HOSTNAME = process.env.BASE_HOSTNAME || "localhost";
const BASE_PORT = process.env.BASE_PORT || "4000";

// Authentication configuration for logging
const authConfig = {
  email: process.env.TEST_EMAIL!,
  name: process.env.TEST_NAME!,
  rollNo: process.env.TEST_ROLLNO!,
  accessCode: process.env.TEST_ACCESS_CODE!,
  clientID: process.env.TEST_CLIENT_ID!,
  clientSecret: process.env.TEST_CLIENT_SECRET!
};

// Middleware setup
app.use(helmet());
app.use(cors({ 
  origin: ["http://localhost:3000"],
  credentials: true 
}));
app.use(express.json({ limit: '10mb' }));

// Custom logging middleware (no console.log allowed)
app.use(requestLogger(authConfig));

// Health check endpoint
app.get("/health", async (_req, res) => {
  await Log("backend", "info", "handler", "Health check requested", authConfig);
  res.json({ 
    ok: true, 
    timestamp: new Date().toISOString(),
    service: "URL Shortener API"
  });
});

// Validation schemas
const CreateUrlSchema = z.object({
  url: z.string().url("Invalid URL format"),
  validity: z.number().int().positive().optional().default(30), // minutes
  shortcode: z.string().optional().refine(
    (val) => !val || isValidShortcode(val),
    "Shortcode must be 3-20 alphanumeric characters"
  )
});

// Create short URL endpoint
app.post("/shorturls", async (req, res, next) => {
  try {
    await Log("backend", "info", "controller", "Creating new short URL", authConfig);
    
    const parsed = CreateUrlSchema.parse(req.body);
    const { url, validity, shortcode } = parsed;

    let code = shortcode;
    
    // Handle custom shortcode
    if (shortcode) {
      const existing = await prisma.shortUrl.findUnique({ 
        where: { shortcode } 
      });
      
      if (existing) {
        await Log("backend", "warn", "service", `Shortcode collision: ${shortcode}`, authConfig);
        return res.status(409).json({ 
          error: "Shortcode already exists",
          details: "Please choose a different shortcode"
        });
      }
    } else {
      // Generate unique shortcode
      let attempts = 0;
      do {
        code = generateShortcode(6);
        attempts++;
        if (attempts > 10) {
          await Log("backend", "error", "service", "Failed to generate unique shortcode", authConfig);
          return res.status(500).json({ error: "Failed to generate unique shortcode" });
        }
      } while (await prisma.shortUrl.findUnique({ where: { shortcode: code } }));
    }

    // Calculate expiry time
    const now = new Date();
    const expiry = new Date(now.getTime() + validity * 60 * 1000);

    // Create the short URL record
    const shortUrl = await prisma.shortUrl.create({
      data: {
        url,
        shortcode: code!,
        expiry
      }
    });

    await Log("backend", "info", "service", `Created shortcode: ${code} for URL: ${url}`, authConfig);

    res.status(201).json({
      shortLink: `http://${BASE_HOSTNAME}:${BASE_PORT}/${shortUrl.shortcode}`,
      shortcode: shortUrl.shortcode,
      originalUrl: shortUrl.url,
      expiry: shortUrl.expiry.toISOString(),
      createdAt: shortUrl.createdAt.toISOString()
    });

  } catch (error) {
    if (error instanceof z.ZodError) {
      await Log("backend", "warn", "controller", `Validation error: ${error.message}`, authConfig);
      return res.status(400).json({ 
        error: "Validation failed",
        details: error.errors 
      });
    }
    next(error);
  }
});

// Get URL statistics endpoint
app.get("/shorturls/:shortcode", async (req, res, next) => {
  try {
    const { shortcode } = req.params;
    
    await Log("backend", "info", "controller", `Fetching stats for shortcode: ${shortcode}`, authConfig);
    
    const shortUrl = await prisma.shortUrl.findUnique({
      where: { shortcode },
      include: {
        clicks: {
          orderBy: { timestamp: "desc" },
          take: 100 // Limit to last 100 clicks for performance
        }
      }
    });

    if (!shortUrl) {
      await Log("backend", "warn", "handler", `Shortcode not found: ${shortcode}`, authConfig);
      return res.status(404).json({ error: "Short URL not found" });
    }

    const totalClicks = shortUrl.clicks.length;
    const isExpired = new Date() > shortUrl.expiry;

    res.json({
      shortcode: shortUrl.shortcode,
      originalURL: shortUrl.url,
      createdAt: shortUrl.createdAt.toISOString(),
      expiry: shortUrl.expiry.toISOString(),
      isExpired,
      totalClicks,
      clicks: shortUrl.clicks.map(click => ({
        id: click.id,
        timestamp: click.timestamp.toISOString(),
        referrer: click.referrer || "Direct",
        location: click.location || "Unknown",
        userAgent: click.userAgent ? 
          click.userAgent.substring(0, 100) + (click.userAgent.length > 100 ? "..." : "") : 
          "Unknown"
      }))
    });

  } catch (error) {
    next(error);
  }
});

// Redirect to original URL (main shortening functionality)
app.get("/:shortcode", async (req, res, next) => {
  try {
    const { shortcode } = req.params;
    
    // Skip non-shortcode routes (like favicon.ico)
    if (shortcode.includes('.') || shortcode === 'favicon.ico') {
      return res.status(404).json({ error: "Not found" });
    }
    
    await Log("backend", "info", "handler", `Redirect requested for: ${shortcode}`, authConfig);
    
    const shortUrl = await prisma.shortUrl.findUnique({
      where: { shortcode }
    });

    if (!shortUrl) {
      await Log("backend", "warn", "handler", `Redirect failed - not found: ${shortcode}`, authConfig);
      return res.status(404).json({ error: "Short URL not found" });
    }

    // Check if expired
    if (new Date() > shortUrl.expiry) {
      await Log("backend", "warn", "handler", `Redirect failed - expired: ${shortcode}`, authConfig);
      return res.status(410).json({ 
        error: "Short URL has expired",
        expiredAt: shortUrl.expiry.toISOString()
      });
    }

    // Extract client information for analytics
    const forwardedFor = req.headers["x-forwarded-for"] as string;
    const ip = forwardedFor?.split(",")[0]?.trim() 
      || req.socket.remoteAddress 
      || "unknown";
    
    const userAgent = req.headers["user-agent"] || "unknown";
    const referrer = req.headers["referer"] || null;
    
    // Get location from IP (best effort)
    let location = "Unknown";
    try {
      const geo = geoip.lookup(ip);
      if (geo) {
        location = `${geo.country}${geo.city ? ', ' + geo.city : ''}`;
      }
    } catch (geoError) {
      // Ignore geo lookup errors
    }

    // Track the click event
    try {
      await prisma.clickEvent.create({
        data: {
          shortUrlId: shortUrl.id,
          referrer,
          location,
          ip: ip.substring(0, 45), // Limit IP length for storage
          userAgent: userAgent.substring(0, 500) // Limit user agent length
        }
      });
    } catch (clickError) {
      // Don't fail the redirect if click tracking fails
      await Log("backend", "error", "handler", `Click tracking failed: ${clickError}`, authConfig);
    }

    await Log("backend", "info", "handler", `Successful redirect: ${shortcode} -> ${shortUrl.url}`, authConfig);

    // Perform the redirect
    res.redirect(shortUrl.url);

  } catch (error) {
    next(error);
  }
});

// Frontend logging proxy endpoint
app.post("/proxy/logs", async (req, res) => {
  try {
    const { level, package: pkg, message } = req.body;
    
    // Validate the log request
    if (!level || !pkg || !message) {
      return res.status(400).json({ 
        success: false, 
        error: "Missing required fields: level, package, message" 
      });
    }
    
    const logId = await Log("frontend", level, pkg, message, authConfig);
    
    res.json({ 
      success: true, 
      logID: logId 
    });
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: "Internal logging error" 
    });
  }
});

// Global error handling
app.use(errorLogger(authConfig));

app.use((err: any, _req: any, res: any, _next: any) => {
  const status = err.status || 500;
  const message = err.message || "Internal Server Error";
  
  res.status(status).json({ 
    error: message,
    timestamp: new Date().toISOString()
  });
});

// Handle 404 for unmatched routes
app.use((_req, res) => {
  res.status(404).json({ 
    error: "Endpoint not found",
    timestamp: new Date().toISOString()
  });
});

// Start the server
const server = app.listen(PORT, () => {
  Log("backend", "info", "config", `Server started on http://${BASE_HOSTNAME}:${PORT}`, authConfig);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  await Log("backend", "info", "config", "Server shutting down gracefully", authConfig);
  server.close(() => {
    prisma.$disconnect();
    process.exit(0);
  });
});

process.on('SIGINT', async () => {
  await Log("backend", "info", "config", "Server interrupted, shutting down", authConfig);
  server.close(() => {
    prisma.$disconnect();
    process.exit(0);
  });
});
