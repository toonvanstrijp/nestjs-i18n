import { HttpStatus, Logger, LoggerService, MiddlewareConsumer } from '@nestjs/common';
import { ValidationArguments, ValidationError } from 'class-validator';
import {
  I18nOptionResolver,
  I18nValidationError,
  I18nValidationException,
  NestMiddlewareConsumer,
  TranslateOptions,
} from '../interfaces';
import { I18nService, } from '../services/i18n.service';
import { Path } from '../types';
import { I18nContext } from "../i18n.context";


type NoInfer<T> = [T][T extends any ? 0 : never];



export const logger = new Logger('I18nService');

/**
 * Logs an error with its message and stack. Nest's `Logger.error(message, stack)`
 * expects a stack *string* as the second argument; passing the Error object
 * itself prints `{ stack: [ {} ] }` and hides the actual cause.
 */
export function logError(log: LoggerService, message: string, error: unknown) {
  const err = error instanceof Error ? error : undefined;
  const detail = err ? err.message : String(error);
  log.error(`${message}: ${detail}`, err?.stack);
}

export function shouldResolve(e: I18nOptionResolver) {
  return typeof e === 'function' || 'use' in e;
}

export function httpStatusToMessage(status: HttpStatus): string {
  const key = HttpStatus[status];

  return key
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function validationErrorToI18n(e: ValidationError): I18nValidationError {
  return {
    property: e.property,
    value: e.value,
    target: e.target,
    contexts: e.contexts,
    children: e?.children?.map(validationErrorToI18n),
    constraints: e.constraints
      ? Object.keys(e.constraints).reduce((result, key) => {
          result[key] = e.constraints![key];
          return result;
        }, {} as Record<string, string>)
      : {},
  };
}

export function i18nValidationErrorFactory(
  errors: ValidationError[],
): I18nValidationException {
  const normalizedErrors = errors.map((e) => {
    return validationErrorToI18n(e);
  });


  const i18n = I18nContext.current();

  if (!i18n) {
    return new I18nValidationException(normalizedErrors);
  }

  return new I18nValidationException(
    formatI18nErrors(normalizedErrors, i18n.service, {
      lang: i18n.lang,
    }),
    undefined,
    true,
  );
}

export function i18nValidationMessage<K = Record<string, unknown>>(
  key: Path<NoInfer<K>>,
  args?: any,
) {
  return (a: ValidationArguments) => {
    const { value, constraints } = a;
    // JSON.stringify throws on a BigInt
    const payload = JSON.stringify({ value, constraints, ...args }, (_, v) =>
      typeof v === 'bigint' ? v.toString() : v,
    );
    return `${key}|${payload}`;
  };
}

export function formatI18nErrors<K = Record<string, unknown>>(
  errors: I18nValidationError[],
  i18n: I18nService<K>,
  options?: TranslateOptions,
): I18nValidationError[] {
  return errors.map((error) => {
    error.children = formatI18nErrors(error.children ?? [], i18n, options);
    error.constraints = Object.keys(error.constraints ?? {}).reduce(
      (result, key) => {
        const rawConstraint = error.constraints![key];
        const separatorIndex = rawConstraint.indexOf('|');
        const translationKey =
          separatorIndex === -1
            ? rawConstraint
            : rawConstraint.slice(0, separatorIndex);
        const argsString =
          separatorIndex === -1 ? '' : rawConstraint.slice(separatorIndex + 1);
        let args: Record<string, any> = {};
        if (argsString) {
          try {
            args = JSON.parse(argsString);
          } catch {
            args = {};
          }
        }
        const constraints = args.constraints
          ? args.constraints.reduce((acc: Record<string, string>, cur: any, index: number) => {
              acc[index.toString()] = cur;
              return acc;
            }, {} as Record<string, string>)
          : error.constraints;
        result[key] = i18n.translate(translationKey as Path<K>, {
          ...options,
          args: {
            property: error.property,
            value: error.value,
            target: error.target,
            contexts: error.contexts,
            ...args,
            constraints,
          },
        });
        return result;
      },
      {} as Record<string, string>,
    );
    return error;
  });
}

export const isNestMiddleware = (
  consumer: MiddlewareConsumer,
): consumer is NestMiddlewareConsumer => {
  return typeof (consumer as any).httpAdapter === 'object';
};

export const usingFastify = (consumer: NestMiddlewareConsumer) => {
  return consumer.httpAdapter.constructor.name
    .toLowerCase()
    .startsWith('fastify');
};
