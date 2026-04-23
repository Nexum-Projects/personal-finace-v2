import { HttpStatus, Type, applyDecorators } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiExtraModels,
  ApiNoContentResponse,
  ApiOkResponse,
  getSchemaPath,
} from '@nestjs/swagger';
import { ErrorDto } from '../dto/error.dto';
import { DetailResponseDto } from '../responses/detail-response.dto';
import { ListResponseDto } from '../responses/list-response.dto';
import { PageMetaDto } from '../responses/page-meta.dto';
import { PageResponseDto } from '../responses/page-response.dto';

type Model = Type<unknown>;

function buildDetailSchema(model: Model) {
  return {
    allOf: [
      { $ref: getSchemaPath(DetailResponseDto) },
      {
        properties: {
          data: {
            $ref: getSchemaPath(model),
          },
        },
      },
    ],
  };
}

function buildListSchema(model: Model) {
  return {
    allOf: [
      { $ref: getSchemaPath(ListResponseDto) },
      {
        properties: {
          data: {
            type: 'array',
            items: {
              $ref: getSchemaPath(model),
            },
          },
        },
      },
    ],
  };
}

function buildPageSchema(model: Model) {
  return {
    allOf: [
      { $ref: getSchemaPath(PageResponseDto) },
      {
        properties: {
          data: {
            type: 'array',
            items: {
              $ref: getSchemaPath(model),
            },
          },
          meta: {
            $ref: getSchemaPath(PageMetaDto),
          },
        },
      },
    ],
  };
}

export function ApiDetailResponse(
  model: Model,
  description: string,
  status: HttpStatus = HttpStatus.OK,
) {
  const responseDecorator =
    status === HttpStatus.CREATED ? ApiCreatedResponse : ApiOkResponse;

  return applyDecorators(
    ApiExtraModels(DetailResponseDto, model),
    responseDecorator({
      description,
      schema: buildDetailSchema(model),
    }),
  );
}

export function ApiListResponse(model: Model, description: string) {
  return applyDecorators(
    ApiExtraModels(ListResponseDto, model),
    ApiOkResponse({
      description,
      schema: buildListSchema(model),
    }),
  );
}

export function ApiPageResponse(model: Model, description: string) {
  return applyDecorators(
    ApiExtraModels(PageResponseDto, PageMetaDto, model),
    ApiOkResponse({
      description,
      schema: buildPageSchema(model),
    }),
  );
}

export function ApiListOrPageResponse(model: Model, description: string) {
  return applyDecorators(
    ApiExtraModels(ListResponseDto, PageResponseDto, PageMetaDto, model),
    ApiOkResponse({
      description,
      schema: {
        oneOf: [buildListSchema(model), buildPageSchema(model)],
      },
    }),
  );
}

export function ApiNoContent(description: string) {
  return ApiNoContentResponse({ description });
}

export function ApiErrorModels() {
  return ApiExtraModels(ErrorDto);
}
