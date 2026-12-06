import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, UseGuards } from '@nestjs/common';
import { IsBoolean } from 'class-validator';
import { Public } from '../common/decorators/public.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { AdminApiKeyGuard } from './admin.guard';

class SetBanDto {
  @IsBoolean()
  isBanned!: boolean;
}

@Public()
@UseGuards(AdminApiKeyGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('reports')
  listReports() {
    return this.prisma.report.findMany({
      include: {
        reporter: { select: { id: true, fullName: true, phone: true } },
        reportedUser: {
          select: { id: true, fullName: true, phone: true, isBanned: true, noShowCount: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  @Patch('users/:id/ban')
  setUserBan(@Param('id', ParseUUIDPipe) id: string, @Body() dto: SetBanDto) {
    return this.prisma.user.update({
      where: { id },
      data: { isBanned: dto.isBanned },
      select: { id: true, phone: true, fullName: true, isBanned: true },
    });
  }
}
