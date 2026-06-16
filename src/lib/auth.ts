import { cookies } from "next/headers";
import crypto from "crypto";

const JWT_SECRET = process.env.JWT_SECRET || "learnsphere-ai-secret-key-123456789-super-secure-key";

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  exp: number;
}

/**
 * Sign a payload using HMAC SHA-256.
 */
export function signToken(payload: Omit<SessionPayload, "exp">, expiresInMinutes = 1440): string {
  const exp = Math.floor(Date.now() / 1000) + expiresInMinutes * 60;
  const data = JSON.stringify({ ...payload, exp });
  
  const hmac = crypto.createHmac("sha256", JWT_SECRET);
  hmac.update(data);
  const signature = hmac.digest("base64url");
  
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(data).toString("base64url");
  
  return `${header}.${body}.${signature}`;
}

/**
 * Verify token signature and expiration.
 */
export function verifyToken(token: string): SessionPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    
    const [header, body, signature] = parts;
    
    // Verify signature
    const hmac = crypto.createHmac("sha256", JWT_SECRET);
    const decodedBody = Buffer.from(body, "base64url").toString();
    hmac.update(decodedBody);
    const expectedSignature = hmac.digest("base64url");
    
    if (signature !== expectedSignature) return null;
    
    const payload = JSON.parse(decodedBody) as SessionPayload;
    if (payload.exp < Math.floor(Date.now() / 1000)) {
      return null; // Expired
    }
    
    return payload;
  } catch {
    return null;
  }
}

/**
 * Get current session from request cookies.
 */
export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get("session")?.value;
  if (!token) return null;
  return verifyToken(token);
}

/**
 * Create a session cookie.
 */
export async function setSession(user: { id: string; email: string; name?: string | null }) {
  const token = signToken({
    userId: user.id,
    email: user.email,
    name: user.name || "",
  });
  
  const cookieStore = await cookies();
  cookieStore.set("session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24, // 1 day
  });
}

/**
 * Clear the session cookie.
 */
export async function clearSession() {
  const cookieStore = await cookies();
  cookieStore.set("session", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0, // Immediately delete
  });
}
