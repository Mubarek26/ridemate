import { ConsoleLogger, Injectable } from '@nestjs/common';

interface StructuredLogEntry {
  timestamp: string;
  level: string;
  context?: string;
  message: string;
  meta?: Record<string, unknown>;
}

/**
 * Structured JSON logger for backend observability.
 */
@Injectable()
export class AppLogger extends ConsoleLogger {
  private writeJson(
    level: string,
    message: unknown,
    context?: string,
    meta?: Record<string, unknown>,
  ): void {
    const entry: StructuredLogEntry = {
      timestamp: new Date().toISOString(),
      level,
      context: context ?? this.context,
      message: typeof message === 'string' ? message : JSON.stringify(message),
      ...(meta ? { meta } : {}),
    };
    const line = JSON.stringify(entry);
    if (level === 'error') {
      process.stderr.write(`${line}\n`);
    } else {
      process.stdout.write(`${line}\n`);
    }
  }

  override log(message: unknown, context?: string): void {
    this.writeJson('info', message, context);
  }

  override warn(message: unknown, context?: string): void {
    this.writeJson('warn', message, context);
  }

  override error(message: unknown, stack?: string, context?: string): void {
    this.writeJson('error', message, context, stack ? { stack } : undefined);
  }

  override debug(message: unknown, context?: string): void {
    if (process.env.NODE_ENV !== 'production') {
      this.writeJson('debug', message, context);
    }
  }
}
