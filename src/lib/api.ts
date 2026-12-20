import { NextResponse } from "next/server";
import { getSessionUser, type SessionUser } from "@/lib/auth";

export class ApiError extends Error {
  status: number;
  /** optional structured detail (e.g. rescale-guardrail conflicts) */
  payload?: unknown;
  constructor(status: number, message: string, payload?: unknown) {
    super(message);
    this.status = status;
    this.payload = payload;
  }
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data as object, { status });
}

export function fail(status: number, message: string, payload?: unknown) {
  return NextResponse.json({ error: message, ...(payload != null ? { payload } : {}) }, { status });
}

/** Wraps a route handler with uniform error handling. */
export function route<Ctx>(fn: (req: Request, ctx: Ctx) => Promise<Response>) {
  return async (req: Request, ctx: Ctx): Promise<Response> => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof ApiError) return fail(e.status, e.message, e.payload);
      console.error("[api]", e);
      return fail(500, "Something went wrong on our side. Please retry.");
    }
  };
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new ApiError(401, "Not authenticated");
  return user;
}

export async function requireRole(...roles: SessionUser["role"][]): Promise<SessionUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) throw new ApiError(403, "You do not have access to this resource");
  return user;
}

export const isStaff = (u: SessionUser) =>
  u.role === "TEACHER" || u.role === "CLASS_TEACHER" || u.role === "ACADEMIC_ADMIN" || u.role === "SUPER_ADMIN" || u.role === "DIRECTOR";

export const isAdmin = (u: SessionUser) => u.role === "ACADEMIC_ADMIN" || u.role === "SUPER_ADMIN" || u.role === "DIRECTOR";

/** Directors see everything but must not edit results or core records. */
export const isDirector = (u: SessionUser) => u.role === "DIRECTOR";

export async function readJson<T>(req: Request): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw new ApiError(400, "Invalid JSON body");
  }
}
