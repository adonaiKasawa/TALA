import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module.js';
import { VideosModule } from '../videos/videos.module.js';
import { StoryMedia } from './story-media.js';
import { StoriesService } from './stories.service.js';
import { StoriesController } from './stories.controller.js';

@Module({
  imports: [DatabaseModule, VideosModule],
  providers: [StoriesService, StoryMedia],
  controllers: [StoriesController],
})
export class StoriesModule {}
