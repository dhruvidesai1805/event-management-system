import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { User, type UserDoc } from "@/models/User";
import type { LoginInput, SignupInput } from "@/validators/auth";
import type { SessionUser } from "@/lib/auth";

const BCRYPT_ROUNDS = 10;

// Compared against when the email is unknown, so a login for a missing account
// takes about as long as one with a wrong password (limits user enumeration).
let dummyHash: Promise<string> | null = null;
function getDummyHash() {
  dummyHash ??= bcrypt.hash("not-a-real-password", BCRYPT_ROUNDS);
  return dummyHash;
}

export function toPublicUser(user: Pick<UserDoc, "_id" | "name" | "email" | "role">): SessionUser {
  return { id: user._id.toString(), name: user.name, email: user.email, role: user.role };
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function signup(input: SignupInput): Promise<SessionUser> {
  await connectDB();
  const passwordHash = await hashPassword(input.password);
  try {
    const user = await User.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: input.role,
    });
    return toPublicUser(user);
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      throw new AppError("EMAIL_IN_USE", 409, "An account with this email already exists.", {
        fieldErrors: { email: ["An account with this email already exists"] },
      });
    }
    throw err;
  }
}

export async function login(input: LoginInput): Promise<SessionUser> {
  await connectDB();
  const user = await User.findOne({ email: input.email }).select("+passwordHash").lean();
  const ok = await bcrypt.compare(input.password, user?.passwordHash ?? (await getDummyHash()));
  if (!user || !ok) {
    throw new AppError("INVALID_CREDENTIALS", 401, "Incorrect email or password.");
  }
  return toPublicUser(user);
}

export function isDuplicateKeyError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code: unknown }).code === 11000
  );
}
