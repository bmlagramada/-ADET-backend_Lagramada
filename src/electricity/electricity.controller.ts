import {
  Body, Controller, Delete, ForbiddenException, Get, Param, Post, Put, Request, UseGuards,
} from '@nestjs/common';
import { ElectricityService } from './electricity.service';
import type { ElectricityBody } from './electricity.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

type AuthRequest = { user: { userId: number; role: string } };

const isLandlord = (req: AuthRequest) => ['landlord', 'admin'].includes(req.user.role?.toLowerCase());

const requireLandlord = (req: AuthRequest) => {
  if (!isLandlord(req)) throw new ForbiddenException('Only a landlord can manage electricity bills');
};

@UseGuards(JwtAuthGuard)
@Controller('electricity')
export class ElectricityController {
  constructor(private electricityService: ElectricityService) {}

  // Landlords get every bill, tenants only their own
  @Get()
  async getAll(@Request() req: AuthRequest) {
    return isLandlord(req)
      ? this.electricityService.getAll()
      : this.electricityService.getByUser(req.user.userId);
  }

  @Get(':id')
  async getOne(@Request() req: AuthRequest, @Param('id') id: string) {
    requireLandlord(req);
    return this.electricityService.findById(+id);
  }

  @Post()
  async create(@Request() req: AuthRequest, @Body() body: ElectricityBody) {
    requireLandlord(req);
    return this.electricityService.create(body);
  }

  @Put(':id')
  async update(@Request() req: AuthRequest, @Param('id') id: string, @Body() body: ElectricityBody) {
    requireLandlord(req);
    return this.electricityService.update(+id, body);
  }

  @Delete(':id')
  async remove(@Request() req: AuthRequest, @Param('id') id: string) {
    requireLandlord(req);
    return this.electricityService.remove(+id);
  }
}
