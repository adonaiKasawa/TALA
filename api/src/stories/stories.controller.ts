import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { z } from 'zod';
import {
  CurrentPrincipal,
  OptionalAuth,
  type Principal,
} from '../auth/auth.metadata.js';
import { profileUsername } from '../profiles/profile.schema.js';
import { StoryMedia } from './story-media.js';
import { highlightInput, StoriesService } from './stories.service.js';

const uuid = z.uuid();

@Controller()
export class StoriesController {
  constructor(
    private readonly stories: StoriesService,
    private readonly media: StoryMedia,
  ) {}

  @OptionalAuth()
  @Get('feed/stories')
  home(@CurrentPrincipal() actor?: Principal) {
    return this.stories.home(actor);
  }

  @OptionalAuth()
  @Get('profiles/:username/stories')
  list(
    @Param('username') username: string,
    @CurrentPrincipal() actor?: Principal,
  ) {
    return this.stories.list(profileUsername.parse(username), actor);
  }

  @Get('me/stories')
  archive(@CurrentPrincipal() actor: Principal) {
    return this.stories.archive(actor);
  }

  @Post('stories')
  async publish(@Req() req: Request, @CurrentPrincipal() actor: Principal) {
    const owner = await this.stories.owner(actor);
    let caption: string;
    try {
      caption = decodeURIComponent(req.get('x-story-caption') || '');
    } catch {
      throw new BadRequestException('Légende invalide.');
    }
    const value = z.string().trim().max(220).parse(caption);
    return this.stories.publish(
      owner,
      value,
      await this.media.fromRequest(req),
    );
  }

  @Delete('stories/:id')
  remove(@Param('id') id: string, @CurrentPrincipal() actor: Principal) {
    return this.stories.remove(uuid.parse(id), actor);
  }

  @Post('me/story-highlights')
  createHighlight(
    @Body() input: unknown,
    @CurrentPrincipal() actor: Principal,
  ) {
    return this.stories.saveHighlight(
      undefined,
      highlightInput.parse(input),
      actor,
    );
  }

  @Put('me/story-highlights/:id')
  updateHighlight(
    @Param('id') id: string,
    @Body() input: unknown,
    @CurrentPrincipal() actor: Principal,
  ) {
    return this.stories.saveHighlight(
      uuid.parse(id),
      highlightInput.parse(input),
      actor,
    );
  }

  @Delete('me/story-highlights/:id')
  removeHighlight(
    @Param('id') id: string,
    @CurrentPrincipal() actor: Principal,
  ) {
    return this.stories.removeHighlight(uuid.parse(id), actor);
  }

  @OptionalAuth()
  @Get('stories/:id/media')
  async read(
    @Param('id') id: string,
    @Req() req: Request,
    @Res() res: Response,
    @CurrentPrincipal() actor?: Principal,
  ) {
    const story = await this.stories.media(uuid.parse(id), actor);
    const range = req.get('range');
    let start = 0;
    let end = story.size - 1;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (match?.[1]) {
        start = Number(match[1]);
        if (match[2]) end = Math.min(Number(match[2]), end);
      } else if (match?.[2]) {
        start = Math.max(0, story.size - Number(match[2]));
      } else {
        start = -1;
      }
      if (
        !Number.isSafeInteger(start) ||
        !Number.isSafeInteger(end) ||
        start < 0 ||
        start > end
      ) {
        res.setHeader('Content-Range', 'bytes */' + story.size);
        res.status(416).end();
        return;
      }
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${story.size}`);
    }
    res.setHeader('Content-Type', story.mime);
    res.setHeader('Content-Length', end - start + 1);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Vary', 'Authorization');
    if (req.method === 'HEAD') res.end();
    else res.end(story.media.subarray(start, end + 1));
  }
}
