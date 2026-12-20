import {
  Controller,
  Post,
  Body,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';

type Role = 'landlord' | 'tenant';
const ALLOWED_ROLES: Role[] = ['landlord', 'tenant'];

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private usersService: UsersService,
  ) {}

  @Post('register')
  async register(
    @Body() body: { username: string; password: string; role?: string },
  ) {
    const username = body.username?.trim();
    const password = body.password;

    if (!username || !password) {
      throw new BadRequestException('Username and password are required');
    }

    const role = (body.role ?? 'tenant').toLowerCase() as Role;
    if (!ALLOWED_ROLES.includes(role)) {
      throw new BadRequestException('Role must be "landlord" or "tenant"');
    }

    return this.usersService.createUser(username, password, role);
  }

  @Post('login')
  async login(@Body() body: { username: string; password: string }) {
    const user = await this.authService.validateUser(
      body.username,
      body.password,
    );
    if (!user) {
      throw new UnauthorizedException('Invalid username or password');
    }
    return this.authService.login(user);
  }

  @Post('logout')
  async logout(@Body() body: { userId: number }) {
    return this.authService.logout(body.userId);
  }

  @Post('refresh')
  async refresh(@Body() body: { refreshToken: string }) {
    return this.authService.refreshTokens(body.refreshToken);
  }
}