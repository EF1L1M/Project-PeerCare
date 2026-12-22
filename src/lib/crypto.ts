import crypto from "crypto";

const ALIAS_ANIMALS = [
  "Kucing",
  "Pinguin",
  "Rubah",
  "Rusa",
  "Paus",
  "Kunang",
  "Burung",
  "Berang",
  "Kijang",
  "Lumba",
  "Koala",
  "Tupai",
];

const ALIAS_ADJECTIVES = [
  "Senja",
  "Teduh",
  "Pagi",
  "Tenang",
  "Bintang",
  "Embun",
  "Awan",
  "Pelangi",
  "Cahaya",
  "Ombak",
  "Rindang",
  "Hangat",
];

/**
 * Menghasilkan hash anonim satu arah: SHA-256(userId + SERVER_SECRET_SALT).
 * Hanya boleh dipanggil di sisi server (Route Handler / Server Action).
 */
export function generateAnonHash(userId: string): string {
  const salt = process.env.SERVER_SECRET_SALT;
  if (!salt || salt.length < 16) {
    throw new Error(
      "SERVER_SECRET_SALT belum dikonfigurasi (minimal 16 karakter)."
    );
  }

  return crypto
    .createHash("sha256")
    .update(`${userId}:${salt}`)
    .digest("hex");
}

/**
 * Membuat alias pseudo-anonim yang ramah, contoh: "KucingSenja42".
 */
export function generatePseudoAlias(): string {
  const animal =
    ALIAS_ANIMALS[crypto.randomInt(0, ALIAS_ANIMALS.length)];
  const adjective =
    ALIAS_ADJECTIVES[crypto.randomInt(0, ALIAS_ADJECTIVES.length)];
  const number = crypto.randomInt(10, 99);
  return `${animal}${adjective}${number}`;
}
