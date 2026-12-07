import { applyDecorators } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { ReferenceObject, SchemaObject } from '@nestjs/swagger';
import { partnerSchemaRef } from './partner-openapi.schemas';

type PartnerEndpointOptions = {
  tag: string;
  summary: string;
  description?: string;
  response: SchemaObject | ReferenceObject;
  notFound?: string;
};

const errorSchema = partnerSchemaRef('Error');

/**
 * OpenAPI metadata for an endpoint published in the partner spec. Only
 * documentation: access control stays with ReadAccessGuard.
 */
export const PartnerEndpoint = ({
  tag,
  summary,
  description,
  response,
  notFound,
}: PartnerEndpointOptions) =>
  applyDecorators(
    ApiTags(tag),
    ApiOperation({ summary, description }),
    ApiOkResponse({ schema: response }),
    ApiUnauthorizedResponse({
      description: 'Brak klucza albo nieprawidłowy klucz.',
      schema: errorSchema,
    }),
    ApiTooManyRequestsResponse({
      description:
        'Przekroczony limit zapytań (patrz nagłówek Retry-After-<okno>).',
      schema: errorSchema,
    }),
    ...(notFound
      ? [ApiNotFoundResponse({ description: notFound, schema: errorSchema })]
      : []),
  );
