import { FriendshipSource, PrismaClient } from "@prisma/client";
import { prisma as defaultPrisma } from "@/server/db";
import { DomainError } from "@/server/services/provider.service";
import type {
  FriendSummaryDTO,
  InvitePreviewDTO,
} from "@/server/dto/search.dto";

export class FriendshipService {
  constructor(private readonly db: PrismaClient = defaultPrisma) {}

  async listFriends(userId: string): Promise<FriendSummaryDTO[]> {
    const rows = await this.db.friendship.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: {
        createdAt: true,
        friend: {
          select: {
            id: true,
            displayName: true,
            region: true,
            _count: { select: { endorsements: true } },
          },
        },
      },
    });

    return rows.map((row) => ({
      id: row.friend.id,
      displayName: row.friend.displayName,
      region: row.friend.region,
      pocketCount: row.friend._count.endorsements,
      connectedAt: row.createdAt.toISOString(),
    }));
  }

  async getInvitePreview(
    inviterId: string,
    viewerUserId?: string | null
  ): Promise<InvitePreviewDTO> {
    const inviter = await this.db.user.findUnique({
      where: { id: inviterId },
      select: {
        id: true,
        displayName: true,
        region: true,
        _count: { select: { endorsements: true } },
      },
    });

    if (!inviter) {
      return { inviter: null, alreadyFriends: false, isSelf: false };
    }

    const isSelf = viewerUserId === inviter.id;
    let alreadyFriends = false;

    if (viewerUserId && !isSelf) {
      const existing = await this.db.friendship.findUnique({
        where: {
          userId_friendId: { userId: viewerUserId, friendId: inviter.id },
        },
        select: { userId: true },
      });
      alreadyFriends = Boolean(existing);
    }

    return {
      inviter: {
        id: inviter.id,
        displayName: inviter.displayName,
        region: inviter.region,
        pocketCount: inviter._count.endorsements,
      },
      alreadyFriends,
      isSelf,
    };
  }

  async connectFriends(
    userAId: string,
    userBId: string,
    source: FriendshipSource = FriendshipSource.INVITE_LINK
  ): Promise<{ created: boolean }> {
    if (userAId === userBId) {
      throw new DomainError("SELF_INVITE", "無法加入自己為好友");
    }

    const [userA, userB] = await Promise.all([
      this.db.user.findUnique({ where: { id: userAId }, select: { id: true } }),
      this.db.user.findUnique({ where: { id: userBId }, select: { id: true } }),
    ]);

    if (!userA || !userB) {
      throw new DomainError("USER_NOT_FOUND", "找不到對應的用戶帳號");
    }

    const existing = await this.db.friendship.findUnique({
      where: { userId_friendId: { userId: userAId, friendId: userBId } },
      select: { userId: true },
    });

    if (existing) {
      return { created: false };
    }

    await this.db.$transaction([
      this.db.friendship.upsert({
        where: { userId_friendId: { userId: userAId, friendId: userBId } },
        update: {},
        create: { userId: userAId, friendId: userBId, source },
      }),
      this.db.friendship.upsert({
        where: { userId_friendId: { userId: userBId, friendId: userAId } },
        update: {},
        create: { userId: userBId, friendId: userAId, source },
      }),
    ]);

    return { created: true };
  }
}

export const friendshipService = new FriendshipService();
