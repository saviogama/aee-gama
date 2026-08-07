import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import type { components } from '../../openapi/generated/schema';
import { ChildrenService } from '../application/children.service';
import { ChildInputDto } from './child-input.dto';
import { ListChildrenQueryDto } from './list-children-query.dto';

const childIdPipe = new ParseUUIDPipe({
  errorHttpStatusCode: HttpStatus.NOT_FOUND,
});

@Controller('children')
export class ChildrenController {
  constructor(private readonly children: ChildrenService) {}

  @Get()
  list(
    @Query() query: ListChildrenQueryDto,
  ): Promise<components['schemas']['ChildPage']> {
    return this.children.list(query);
  }

  @Post()
  create(
    @Body() input: ChildInputDto,
  ): Promise<components['schemas']['ChildDetails']> {
    return this.children.create(input);
  }

  @Get(':childId')
  get(
    @Param('childId', childIdPipe) childId: string,
  ): Promise<components['schemas']['ChildDetails']> {
    return this.children.get(childId);
  }

  @Put(':childId')
  update(
    @Param('childId', childIdPipe) childId: string,
    @Body() input: ChildInputDto,
  ): Promise<components['schemas']['ChildDetails']> {
    return this.children.update(childId, input);
  }

  @Delete(':childId')
  @HttpCode(204)
  delete(@Param('childId', childIdPipe) childId: string): Promise<void> {
    return this.children.delete(childId);
  }

  @Post(':childId/archive')
  @HttpCode(200)
  archive(
    @Param('childId', childIdPipe) childId: string,
  ): Promise<components['schemas']['ChildDetails']> {
    return this.children.archive(childId);
  }

  @Get(':childId/public-link')
  getPublicLink(
    @Param('childId', childIdPipe) childId: string,
  ): Promise<components['schemas']['PublicLink']> {
    return this.children.getPublicLink(childId);
  }

  @Post(':childId/public-link/regenerate')
  @HttpCode(200)
  regeneratePublicLink(
    @Param('childId', childIdPipe) childId: string,
  ): Promise<components['schemas']['PublicLink']> {
    return this.children.regeneratePublicLink(childId);
  }

  @Post(':childId/public-link/revoke')
  @HttpCode(200)
  revokePublicLink(
    @Param('childId', childIdPipe) childId: string,
  ): Promise<components['schemas']['PublicLink']> {
    return this.children.revokePublicLink(childId);
  }
}
