import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { ElectricityService } from './electricity.service';
import { ElectricityController } from './electricity.controller';
import { DatabaseModule } from '../database/database.module';

@Module({
  imports: [DatabaseModule, PassportModule.register({ defaultStrategy: 'jwt' })],
  controllers: [ElectricityController],
  providers: [ElectricityService],
})
export class ElectricityModule {}
