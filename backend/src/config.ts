
function readRequired(name: string): string {
  const value = process.env[name];
  if (value === undefined || value.trim() === "") {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value;
}

function readPositiveInteger(name: string, defaultValue: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === "") {
    return defaultValue;
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`Environment variable ${name} must be a positive integer`);
  }
  return value;
}

function readJwtSecret(): string {
  const secret = readRequired("JWT_SECRET");
  if (secret.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters long");
  }
  return secret;
}

function readPort(): number {
  const port = readPositiveInteger("PORT", 4000);
  if (port > 65535) {
    throw new Error("PORT must be between 1 and 65535");
  }
  return port;
}

export const config = {
  port: readPort(),
  databaseUrl: readRequired("DATABASE_URL"),
  jwtSecret: readJwtSecret(),
  jwtExpiresInSeconds: readPositiveInteger("JWT_EXPIRES_IN_SECONDS", 3600),
  passwordHashRounds: readPositiveInteger("PASSWORD_HASH_ROUNDS", 12),
} as const;