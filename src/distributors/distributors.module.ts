import { Module } from '@nestjs/common';
import { DistributorsController } from './distributors.controller';
import { DistributorsService } from './distributors.service';
import { DistributorsRepository } from './distributors.repository';

@Module({
  controllers: [DistributorsController],
  providers: [DistributorsService, DistributorsRepository],
})
export class DistributorsModule {}
