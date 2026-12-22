import { Global, Module } from '@nestjs/common';
import { createRedisClient, REDIS_CLIENT, RedisService } from './redis.service';

@Global()
@Module({
  providers: [
    RedisService,
    { provide: REDIS_CLIENT, useFactory: createRedisClient },
  ],
  exports: [RedisService],
})
export class RedisModule {}
