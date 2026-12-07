/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access */
import { Module, RequestMethod } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { LoggerModule as PinoLoggerModule } from 'nestjs-pino';
import type { Params } from 'nestjs-pino';

@Module({
  imports: [
    PinoLoggerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService): Params => {
        const isProduction = config.get('NODE_ENV') === 'production';
        const logLevel = config.get(
          'LOG_LEVEL',
          isProduction ? 'info' : 'debug',
        );

        const targets: Array<{
          target: string;
          level: string;
          options: Record<string, unknown>;
        }> = [];

        if (isProduction) {
          targets.push({
            target: 'pino/file',
            level: logLevel,
            options: { destination: 1 },
          });
        } else {
          targets.push({
            target: 'pino-pretty',
            level: logLevel,
            options: { colorize: true, singleLine: true },
          });
        }

        const logFile = config.get<string>('LOG_FILE');
        if (logFile) {
          targets.push({
            target: 'pino/file',
            level: logLevel,
            options: { destination: logFile, mkdir: true },
          });
        }

        return {
          // Domyślne '*' z nestjs-pino to legacy składnia path-to-regexp -
          // Nest 11 loguje warning LegacyRouteConverter. '{*path}' to
          // odpowiednik w nowej składni (catch-all, łącznie z '/').
          forRoutes: [{ path: '{*path}', method: RequestMethod.ALL }],
          pinoHttp: {
            level: logLevel,
            transport: { targets },
            // Partner name set by ReadAccessGuard, so partner traffic is
            // visible in the request logs (the key itself is redacted).
            customProps: (req) => {
              const partner = (req as { partner?: string }).partner;
              return partner ? { partner } : {};
            },
            redact: [
              'req.headers.authorization',
              'req.headers["x-api-key"]',
              'req.headers["x-internal-api-key"]',
            ],
            serializers: {
              req: (req) => ({
                method: req.method,
                url: req.url,
                remoteAddress: req.remoteAddress,
              }),
              res: (res) => ({
                statusCode: res.statusCode,
              }),
            },
          },
        };
      },
    }),
  ],
})
export class AppLoggerModule {}
