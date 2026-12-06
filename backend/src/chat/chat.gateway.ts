import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { authenticateSocketClient, SocketUserData } from '../auth/ws-auth.util';
import { AppLogger } from '../common/logger/app-logger.service';
import { ChatMessageDto, ChatService } from './chat.service';

@WebSocketGateway({
  namespace: '/chat',
  cors: {
    origin: '*',
  },
})
export class ChatGateway implements OnGatewayConnection {
  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly chatService: ChatService,
    private readonly logger: AppLogger,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    const user = await authenticateSocketClient(client, this.jwtService, this.config);
    if (!user) {
      client.disconnect(true);
    }
  }

  @SubscribeMessage('join_trip')
  async handleJoinTrip(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { tripId?: string },
  ) {
    const userId = (client.data as SocketUserData | undefined)?.userId;
    if (!userId || !payload?.tripId) {
      return { ok: false, error: 'Unauthorized or missing tripId' };
    }

    try {
      await this.chatService.assertTripChatMember(userId, payload.tripId);
      await client.join(this.roomName(payload.tripId));
      return { ok: true, tripId: payload.tripId };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'Unable to join trip chat',
      };
    }
  }

  @SubscribeMessage('send_message')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { tripId?: string; body?: string },
  ) {
    const userId = (client.data as SocketUserData | undefined)?.userId;
    if (!userId || !payload?.tripId || typeof payload.body !== 'string') {
      return { ok: false, error: 'Invalid payload' };
    }

    try {
      const message = await this.chatService.sendTextMessage(userId, payload.tripId, payload.body);
      this.server.to(this.roomName(payload.tripId)).emit('new_message', message);
      return { ok: true, message };
    } catch (error) {
      this.logger.warn(
        `send_message failed for user ${userId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
        'ChatGateway',
      );
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'Failed to send message',
      };
    }
  }

  @SubscribeMessage('typing')
  async handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { tripId?: string; isTyping?: boolean },
  ) {
    const userId = (client.data as SocketUserData | undefined)?.userId;
    if (!userId || !payload?.tripId) {
      return;
    }

    try {
      await this.chatService.assertTripChatMember(userId, payload.tripId);
      client.to(this.roomName(payload.tripId)).emit('typing', {
        tripId: payload.tripId,
        userId,
        isTyping: Boolean(payload.isTyping),
      });
    } catch {
      // Ignore unauthorized typing events
    }
  }

  emitNewMessage(tripId: string, message: ChatMessageDto): void {
    this.server?.to(this.roomName(tripId)).emit('new_message', message);
  }

  emitMemberJoined(tripId: string, payload: { userId: string; fullName: string | null }): void {
    this.server?.to(this.roomName(tripId)).emit('member_joined', { tripId, ...payload });
  }

  emitMemberLeft(
    tripId: string,
    payload: { userId: string; fullName: string | null; reason: 'left' | 'removed' },
  ): void {
    this.server?.to(this.roomName(tripId)).emit('member_left', { tripId, ...payload });
  }

  emitTripUpdated(tripId: string, reason: string): void {
    this.server?.to(this.roomName(tripId)).emit('trip_updated', { tripId, reason });
  }

  private roomName(tripId: string): string {
    return `trip:${tripId}`;
  }
}
