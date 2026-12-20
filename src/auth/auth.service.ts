import { Injectable, UnauthorizedException } from '@nestjs/common';
import { UsersService } from '../users/users.service';
import * as bcrypt from 'bcryptjs';
import { JwtService } from '@nestjs/jwt';
import * as jwt from 'jsonwebtoken';

const REFRESH_SECRET = process.env.JWT_REFRESH_TOKEN_SECRET || 'refresh_secret';
const REFRESH_EXPIRES = process.env.JWT_REFRESH_TOKEN_EXPIRES_IN || '7d';

type AuthUser = { id: number; username: string; role: string };

@Injectable()
export class AuthService {
  constructor(private usersService: UsersService, private jwtService: JwtService) {}

  async validateUser(username: string, pass: string) {
    const user = await this.usersService.findByUsername(username);
    if (!user) return null;
    const valid = await bcrypt.compare(pass, user.password);
    if (valid) return { id: user.id, username: user.username, role: user.role };
    return null;
  }

  /** Creates both tokens (with role) and saves the refresh token. */
  private async issueTokens(user: AuthUser) {
    const payload = { sub: user.id, username: user.username, role: user.role };

    const accessToken = this.jwtService.sign(payload);
    const refreshToken = jwt.sign(payload, REFRESH_SECRET, {
      expiresIn: REFRESH_EXPIRES,
    } as jwt.SignOptions);

    await this.usersService.setRefreshToken(user.id, refreshToken);

    return {
      accessToken,
      refreshToken,
      user: { id: user.id, username: user.username, role: user.role },
    };
  }

  async login(user: AuthUser) {
    return this.issueTokens(user);
  }

  async logout(userId: number) {
    if (userId) await this.usersService.setRefreshToken(userId, null);
    return { ok: true };
  }

  async refreshTokens(refreshToken: string) {
    try {
      jwt.verify(refreshToken, REFRESH_SECRET);

      const found = await this.usersService.findByRefreshToken(refreshToken);
      if (!found) throw new UnauthorizedException('Invalid refresh token');

      return this.issueTokens({ id: found.id, username: found.username, role: found.role });
    } catch {
      throw new UnauthorizedException('Could not refresh tokens');
    }
  }
}