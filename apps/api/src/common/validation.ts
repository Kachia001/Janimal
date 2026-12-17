import { ValidationPipe } from '@nestjs/common'
import type { ValidationError } from 'class-validator'
import { InvalidInputError, type FieldIssue } from './errors/app-error'

function issues(errors: ValidationError[], prefix = ''): FieldIssue[] {
  return errors.flatMap(({ property, constraints, children }) => {
    const field = prefix + property
    const current = constraints ? [{ field, rules: Object.keys(constraints) }] : []
    return [...current, ...issues(children ?? [], field + '.')]
  })
}

export const validation = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
  forbidUnknownValues: true,
  validationError: { target: false, value: false },
  exceptionFactory: (errors) => new InvalidInputError(issues(errors)),
})
