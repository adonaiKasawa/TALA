import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Put,
  Query,
} from '@nestjs/common';
import { z } from 'zod';
import { CurrentPrincipal, type Principal } from '../auth/auth.metadata.js';
import { CreatorService } from './creator.service.js';
import {
  creatorQuery,
  creatorCommentsQuery,
  periodQuery,
} from './creator.schema.js';
@Controller('me/creator')
export class CreatorController {
  constructor(private readonly service: CreatorService) {}
  @Get('comments') comments(
    @CurrentPrincipal() actor: Principal,
    @Query() query: unknown,
  ) {
    return this.service.comments(actor, creatorCommentsQuery.parse(query));
  }
  @Put('comments/:id') pin(
    @CurrentPrincipal() actor: Principal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.service.moderateComment(
      z.uuid().parse(id),
      z.object({ pinned: z.boolean() }).strict().parse(body).pinned,
      actor,
    );
  }
  @Delete('comments/:id') remove(
    @CurrentPrincipal() actor: Principal,
    @Param('id') id: string,
  ) {
    return this.service.moderateComment(z.uuid().parse(id), null, actor);
  }
  @Get('overview') overview(
    @CurrentPrincipal() actor: Principal,
    @Query() query: unknown,
  ) {
    return this.service.overview(actor, Number(periodQuery.parse(query).days));
  }
  @Get('videos') videos(
    @CurrentPrincipal() actor: Principal,
    @Query() query: unknown,
  ) {
    return this.service.videos(actor, creatorQuery.parse(query));
  }
}
