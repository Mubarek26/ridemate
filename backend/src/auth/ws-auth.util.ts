import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Socket } from 'socket.io';

export interface SocketUserData {
  userId: string;
  phone: string;
}

interface AccessJwtPayload {
  sub: string;
  phone: string;
  type: string;
}

/**
 * Verifies the Bearer/handshake JWT for Socket.IO connections and attaches userId/phone to client.data.
 */
export async function authenticateSocketClient(
  client: Socket,
  jwtService: JwtService,
  config: ConfigService,
): Promise<SocketUserData | null> {
  try {
    const authToken =
      typeof client.handshake.auth?.token === 'string' ? client.handshake.auth.token : undefined;
    const headerAuth =
      typeof client.handshake.headers?.authorization === 'string'
        ? client.handshake.headers.authorization
        : undefined;

    const rawToken =
      authToken ?? (headerAuth?.startsWith('Bearer ') ? headerAuth.slice(7).trim() : undefined);

    if (!rawToken) {
      return null;
    }

    const payload = await jwtService.verifyAsync<AccessJwtPayload>(rawToken, {
      secret: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
    });

    if (payload.type !== 'access') {
      return null;
    }

    const userData: SocketUserData = { userId: payload.sub, phone: payload.phone };
    (client.data as SocketUserData).userId = userData.userId;
    (client.data as SocketUserData).phone = userData.phone;
    return userData;
  } catch {
    return null;
  }
}
