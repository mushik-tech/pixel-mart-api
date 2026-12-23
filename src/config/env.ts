import { config as loadDotenv } from 'dotenv';

const DEFAULT_PORT = 5000;
const ENV_FILE_URL = new URL('../../.env', import.meta.url);

export interface AppConfig {
  readonly nodeEnv: string;
  readonly port: number;
  readonly clientUrl: string;
  readonly mongodbUri: string;
}

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigurationError';
  }
}

/**
 * Loads `.env` (when present) through dotenv and validates the configuration
 * required by the current application foundation. Error messages list variable
 * names and rules only; values are never echoed.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  loadDotenv({ path: ENV_FILE_URL, quiet: true });

  const problems: string[] = [];

  const nodeEnv = env.NODE_ENV?.trim() || 'development';

  const rawPort = env.PORT?.trim();
  let port = DEFAULT_PORT;
  if (rawPort) {
    const parsedPort = Number(rawPort);
    if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
      problems.push('PORT must be an integer between 1 and 65535');
    } else {
      port = parsedPort;
    }
  }

  const rawClientUrl = env.CLIENT_URL?.trim() ?? '';
  let clientUrl = '';
  if (!rawClientUrl) {
    problems.push('CLIENT_URL is required');
  } else {
    try {
      const parsedUrl = new URL(rawClientUrl);
      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        problems.push('CLIENT_URL must use http or https');
      } else {
        clientUrl = parsedUrl.origin;
      }
    } catch {
      problems.push('CLIENT_URL must be a valid URL');
    }
  }

  const mongodbUri = env.MONGODB_URI?.trim() ?? '';
  if (!mongodbUri) {
    problems.push('MONGODB_URI is required');
  } else if (!mongodbUri.startsWith('mongodb://') && !mongodbUri.startsWith('mongodb+srv://')) {
    problems.push('MONGODB_URI must start with mongodb:// or mongodb+srv://');
  }

  if (problems.length > 0) {
    throw new ConfigurationError(`Invalid environment configuration:\n- ${problems.join('\n- ')}`);
  }

  return Object.freeze({ nodeEnv, port, clientUrl, mongodbUri });
}
