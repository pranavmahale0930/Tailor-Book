import type { Request, Response, NextFunction } from 'express';
import type { AnyZodObject, ZodEffects } from 'zod';

type AnySchema = AnyZodObject | ZodEffects<AnyZodObject>;

export function validateBody(schema: AnySchema) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return next(result.error);
    }
    req.body = result.data;
    return next();
  };
}

export function validateQuery(schema: AnySchema) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      return next(result.error);
    }
    req.query = result.data as Request['query'];
    return next();
  };
}
