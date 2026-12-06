import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { OnGatewayConnection, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { authenticateSocketClient } from '../auth/ws-auth.util';

export interface RealtimeNotificationDto {
  id: string;
  userId: string;
  type: string;
  payload: unknown;
  readAt: Date | null;
  createdAt: Date;
}

@WebSocketGateway({
  namespace: '/notifications',
  cors: {
    origin: '*',
  },
})
export class NotificationsGateway implements OnGatewayConnection {
  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    const user = await authenticateSocketClient(client, this.jwtService, this.config);
    if (!user) {
      client.disconnect(true);
      return;
    }
    await client.join(this.userRoom(user.userId));
  }

  emitNotification(userId: string, notification: RealtimeNotificationDto): void {
    this.server?.to(this.userRoom(userId)).emit('notification', notification);
  }

  private userRoom(userId: string): string {
    return `user:${userId}`;
  }
}
