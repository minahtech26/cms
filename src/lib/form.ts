import { zodResolver } from "@hookform/resolvers/zod";
import type { FieldValues, Resolver } from "react-hook-form";
import type { ZodType } from "zod";

/**
 * Small adapter so forms whose schema uses `z.coerce` for numeric fields still
 * receive a strongly-typed react-hook-form resolver. The runtime behaviour is
 * unchanged; only the input/output generic mismatch is normalised.
 */
export function formResolver<T extends FieldValues>(schema: ZodType): Resolver<T> {
  return zodResolver(schema as never) as unknown as Resolver<T>;
}
