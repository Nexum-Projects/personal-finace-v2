import { ApiProperty } from '@nestjs/swagger';

export class PageMetaDto {
  @ApiProperty({
    example: 1,
  })
  public readonly page: number;

  @ApiProperty({
    example: 10,
  })
  public readonly limit: number;

  @ApiProperty({
    example: 25,
  })
  public readonly totalObjects: number;

  @ApiProperty({
    example: 3,
  })
  public readonly totalPages: number;

  @ApiProperty({
    example: true,
  })
  public readonly hasPreviousPage: boolean;

  @ApiProperty({
    example: false,
  })
  public readonly hasNextPage: boolean;

  constructor(
    page: number,
    limit: number,
    totalObjects: number,
  ) {
    this.page = page;
    this.limit = limit;
    this.totalObjects = totalObjects;
    this.totalPages =
      totalObjects === 0 ? 1 : Math.ceil(totalObjects / Math.max(limit, 1));
    this.hasPreviousPage = page > 1;
    this.hasNextPage = page < this.totalPages;
  }
}
