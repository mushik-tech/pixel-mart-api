declare module "cors" {
  import type { RequestHandler } from "express";

  export interface CorsOptions {
    origin?: string | RegExp | Array<string | RegExp> | boolean;
    methods?: string | string[];
    allowedHeaders?: string | string[];
    exposedHeaders?: string | string[];
    credentials?: boolean;
    maxAge?: number;
    preflightContinue?: boolean;
    optionsSuccessStatus?: number;
  }

  function cors(options?: CorsOptions): RequestHandler;

  export default cors;
}
