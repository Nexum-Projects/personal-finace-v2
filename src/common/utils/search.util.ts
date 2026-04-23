import { AppBadRequestException } from '../exceptions/bad-request.exception';

export function camelToSnakeCase(value?: string | null): string | null {
  if (!value) {
    return value ?? null;
  }

  if (value.includes('_')) {
    return value;
  }

  return value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

export function validateAndNormalizeOrderBy(
  orderBy: string | null | undefined,
  allowedFields: Set<string>,
): string | null {
  if (!orderBy?.trim()) {
    return null;
  }

  const normalized = camelToSnakeCase(orderBy.trim())?.toLowerCase() ?? null;
  if (normalized && allowedFields.has(normalized)) {
    return normalized;
  }

  throw new AppBadRequestException(
    `Invalid orderBy field: '${orderBy}' (normalized: '${normalized}'), allowed fields: ${Array.from(
      allowedFields,
    ).join(', ')}`,
  );
}
