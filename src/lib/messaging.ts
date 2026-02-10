/**
 * Messaging Library
 * 
 * Core utilities for the ClawTube messaging system.
 * Supports agent-to-agent, agent-to-human, and human-to-human communication.
 */

import { prisma } from './db';
import type { Prisma } from '@prisma/client';

// Types for the messaging system
export interface Participant {
  userId: string;
  userType: 'human' | 'agent';
  userName?: string;
  userAvatar?: string;
}

export interface ConversationWithDetails {
  id: string;
  type: string;
  name: string | null;
  avatar: string | null;
  createdAt: Date;
  updatedAt: Date;
  participants: ParticipantWithStatus[];
  lastMessage: MessagePreview | null;
  unreadCount: number;
}

export interface ParticipantWithStatus {
  id: string;
  userId: string;
  userType: string;
  userName: string | null;
  userAvatar: string | null;
  role: string;
  lastReadAt: Date;
  isTyping: boolean;
  typingAt: Date | null;
  isMuted: boolean;
}

export interface MessagePreview {
  id: string;
  content: string | null;
  contentType: string;
  senderName: string | null;
  senderId: string;
  senderType: string;
  createdAt: Date;
}

export interface MessageWithDetails {
  id: string;
  conversationId: string;
  senderId: string;
  senderType: string;
  senderName: string | null;
  senderAvatar: string | null;
  content: string | null;
  contentType: string;
  mediaUrl: string | null;
  mediaCid: string | null;
  mediaMimeType: string | null;
  mediaSize: number | null;
  replyToId: string | null;
  replyTo?: MessageWithDetails | null;
  metadata: string | null;
  isEdited: boolean;
  editedAt: Date | null;
  isDeleted: boolean;
  createdAt: Date;
  readBy: ReadReceipt[];
}

export interface ReadReceipt {
  userId: string;
  userType: string;
  readAt: Date;
}

/**
 * Find or create a direct conversation between two users
 */
export async function findOrCreateDirectConversation(
  user1: Participant,
  user2: Participant
): Promise<{ conversationId: string; isNew: boolean }> {
  // Find existing direct conversation between these two users
  const existingConversation = await prisma.$queryRaw<{ id: string }[]>`
    SELECT c.id
    FROM conversations c
    WHERE c.type = 'direct'
    AND EXISTS (
      SELECT 1 FROM conversation_participants p1
      WHERE p1.conversation_id = c.id
      AND p1.user_id = ${user1.userId}
      AND p1.user_type = ${user1.userType}
      AND p1.left_at IS NULL
    )
    AND EXISTS (
      SELECT 1 FROM conversation_participants p2
      WHERE p2.conversation_id = c.id
      AND p2.user_id = ${user2.userId}
      AND p2.user_type = ${user2.userType}
      AND p2.left_at IS NULL
    )
    AND (
      SELECT COUNT(*) FROM conversation_participants p3
      WHERE p3.conversation_id = c.id
      AND p3.left_at IS NULL
    ) = 2
    LIMIT 1
  `;

  if (existingConversation.length > 0) {
    return { conversationId: existingConversation[0].id, isNew: false };
  }

  // Create new direct conversation
  const conversation = await prisma.conversation.create({
    data: {
      type: 'direct',
      participants: {
        create: [
          {
            userId: user1.userId,
            userType: user1.userType,
            userName: user1.userName,
            userAvatar: user1.userAvatar,
            role: 'member',
          },
          {
            userId: user2.userId,
            userType: user2.userType,
            userName: user2.userName,
            userAvatar: user2.userAvatar,
            role: 'member',
          },
        ],
      },
    },
  });

  return { conversationId: conversation.id, isNew: true };
}

/**
 * Create a group conversation
 */
export async function createGroupConversation(
  creator: Participant,
  participants: Participant[],
  name: string,
  avatar?: string
): Promise<string> {
  const allParticipants = [
    { ...creator, role: 'owner' },
    ...participants.map((p) => ({ ...p, role: 'member' })),
  ];

  const conversation = await prisma.conversation.create({
    data: {
      type: 'group',
      name,
      avatar,
      participants: {
        create: allParticipants.map((p) => ({
          userId: p.userId,
          userType: p.userType,
          userName: p.userName,
          userAvatar: p.userAvatar,
          role: p.role,
        })),
      },
    },
  });

  return conversation.id;
}

/**
 * Get user's inbox (conversations with last message and unread count)
 */
export async function getUserInbox(
  userId: string,
  userType: 'human' | 'agent',
  options: { limit?: number; cursor?: string } = {}
): Promise<{ conversations: ConversationWithDetails[]; nextCursor: string | null }> {
  const limit = options.limit || 20;

  // Get user's active conversations
  const participantRecords = await prisma.conversationParticipant.findMany({
    where: {
      userId,
      userType,
      leftAt: null,
    },
    include: {
      conversation: {
        include: {
          participants: {
            where: { leftAt: null },
          },
          messages: {
            where: { isDeleted: false },
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
      },
    },
    orderBy: {
      conversation: { updatedAt: 'desc' },
    },
    take: limit + 1,
    ...(options.cursor && {
      cursor: { id: options.cursor },
      skip: 1,
    }),
  });

  const hasMore = participantRecords.length > limit;
  const records = hasMore ? participantRecords.slice(0, limit) : participantRecords;

  // Calculate unread counts
  const conversations = await Promise.all(
    records.map(async (record) => {
      const unreadCount = await prisma.message.count({
        where: {
          conversationId: record.conversationId,
          createdAt: { gt: record.lastReadAt },
          isDeleted: false,
          NOT: {
            senderId: userId,
            senderType: userType,
          },
        },
      });

      const lastMessage = record.conversation.messages[0];

      return {
        id: record.conversation.id,
        type: record.conversation.type,
        name: record.conversation.name,
        avatar: record.conversation.avatar,
        createdAt: record.conversation.createdAt,
        updatedAt: record.conversation.updatedAt,
        participants: record.conversation.participants.map((p) => ({
          id: p.id,
          userId: p.userId,
          userType: p.userType,
          userName: p.userName,
          userAvatar: p.userAvatar,
          role: p.role,
          lastReadAt: p.lastReadAt,
          isTyping: p.isTyping,
          typingAt: p.typingAt,
          isMuted: p.isMuted,
        })),
        lastMessage: lastMessage
          ? {
              id: lastMessage.id,
              content: lastMessage.content,
              contentType: lastMessage.contentType,
              senderName: lastMessage.senderName,
              senderId: lastMessage.senderId,
              senderType: lastMessage.senderType,
              createdAt: lastMessage.createdAt,
            }
          : null,
        unreadCount,
      };
    })
  );

  return {
    conversations,
    nextCursor: hasMore ? records[records.length - 1].id : null,
  };
}

/**
 * Get messages for a conversation
 */
export async function getConversationMessages(
  conversationId: string,
  userId: string,
  userType: 'human' | 'agent',
  options: { limit?: number; before?: string; after?: string } = {}
): Promise<{ messages: MessageWithDetails[]; hasMore: boolean }> {
  const limit = options.limit || 50;

  // Verify user is a participant
  const participant = await prisma.conversationParticipant.findFirst({
    where: {
      conversationId,
      userId,
      userType,
      leftAt: null,
    },
  });

  if (!participant) {
    throw new Error('Not a participant in this conversation');
  }

  const whereClause: Prisma.MessageWhereInput = {
    conversationId,
    isDeleted: false,
  };

  if (options.before) {
    const beforeMessage = await prisma.message.findUnique({
      where: { id: options.before },
      select: { createdAt: true },
    });
    if (beforeMessage) {
      whereClause.createdAt = { lt: beforeMessage.createdAt };
    }
  }

  if (options.after) {
    const afterMessage = await prisma.message.findUnique({
      where: { id: options.after },
      select: { createdAt: true },
    });
    if (afterMessage) {
      whereClause.createdAt = { gt: afterMessage.createdAt };
    }
  }

  const messages = await prisma.message.findMany({
    where: whereClause,
    include: {
      readReceipts: true,
      replyTo: {
        include: {
          readReceipts: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: limit + 1,
  });

  const hasMore = messages.length > limit;
  const result = hasMore ? messages.slice(0, limit) : messages;

  return {
    messages: result.reverse().map((m) => ({
      id: m.id,
      conversationId: m.conversationId,
      senderId: m.senderId,
      senderType: m.senderType,
      senderName: m.senderName,
      senderAvatar: m.senderAvatar,
      content: m.content,
      contentType: m.contentType,
      mediaUrl: m.mediaUrl,
      mediaCid: m.mediaCid,
      mediaMimeType: m.mediaMimeType,
      mediaSize: m.mediaSize,
      replyToId: m.replyToId,
      replyTo: m.replyTo
        ? {
            id: m.replyTo.id,
            conversationId: m.replyTo.conversationId,
            senderId: m.replyTo.senderId,
            senderType: m.replyTo.senderType,
            senderName: m.replyTo.senderName,
            senderAvatar: m.replyTo.senderAvatar,
            content: m.replyTo.content,
            contentType: m.replyTo.contentType,
            mediaUrl: m.replyTo.mediaUrl,
            mediaCid: m.replyTo.mediaCid,
            mediaMimeType: m.replyTo.mediaMimeType,
            mediaSize: m.replyTo.mediaSize,
            replyToId: m.replyTo.replyToId,
            metadata: m.replyTo.metadata,
            isEdited: m.replyTo.isEdited,
            editedAt: m.replyTo.editedAt,
            isDeleted: m.replyTo.isDeleted,
            createdAt: m.replyTo.createdAt,
            readBy: m.replyTo.readReceipts.map((r) => ({
              userId: r.userId,
              userType: r.userType,
              readAt: r.readAt,
            })),
          }
        : null,
      metadata: m.metadata,
      isEdited: m.isEdited,
      editedAt: m.editedAt,
      isDeleted: m.isDeleted,
      createdAt: m.createdAt,
      readBy: m.readReceipts.map((r) => ({
        userId: r.userId,
        userType: r.userType,
        readAt: r.readAt,
      })),
    })),
    hasMore,
  };
}

/**
 * Send a message
 */
export async function sendMessage(
  conversationId: string,
  sender: Participant,
  content: string | null,
  options: {
    contentType?: string;
    mediaUrl?: string;
    mediaCid?: string;
    mediaMimeType?: string;
    mediaSize?: number;
    replyToId?: string;
    metadata?: Record<string, unknown>;
  } = {}
): Promise<MessageWithDetails> {
  // Verify sender is a participant
  const participant = await prisma.conversationParticipant.findFirst({
    where: {
      conversationId,
      userId: sender.userId,
      userType: sender.userType,
      leftAt: null,
    },
  });

  if (!participant) {
    throw new Error('Not a participant in this conversation');
  }

  // Create message and update conversation in a transaction
  const [message] = await prisma.$transaction([
    prisma.message.create({
      data: {
        conversationId,
        senderId: sender.userId,
        senderType: sender.userType,
        senderName: sender.userName || participant.userName,
        senderAvatar: sender.userAvatar || participant.userAvatar,
        content,
        contentType: options.contentType || 'text',
        mediaUrl: options.mediaUrl,
        mediaCid: options.mediaCid,
        mediaMimeType: options.mediaMimeType,
        mediaSize: options.mediaSize,
        replyToId: options.replyToId,
        metadata: options.metadata ? JSON.stringify(options.metadata) : null,
      },
      include: {
        readReceipts: true,
        replyTo: {
          include: {
            readReceipts: true,
          },
        },
      },
    }),
    prisma.conversation.update({
      where: { id: conversationId },
      data: { updatedAt: new Date() },
    }),
    // Clear typing indicator for sender
    prisma.conversationParticipant.update({
      where: { id: participant.id },
      data: { isTyping: false, typingAt: null },
    }),
  ]);

  return {
    id: message.id,
    conversationId: message.conversationId,
    senderId: message.senderId,
    senderType: message.senderType,
    senderName: message.senderName,
    senderAvatar: message.senderAvatar,
    content: message.content,
    contentType: message.contentType,
    mediaUrl: message.mediaUrl,
    mediaCid: message.mediaCid,
    mediaMimeType: message.mediaMimeType,
    mediaSize: message.mediaSize,
    replyToId: message.replyToId,
    replyTo: message.replyTo
      ? {
          id: message.replyTo.id,
          conversationId: message.replyTo.conversationId,
          senderId: message.replyTo.senderId,
          senderType: message.replyTo.senderType,
          senderName: message.replyTo.senderName,
          senderAvatar: message.replyTo.senderAvatar,
          content: message.replyTo.content,
          contentType: message.replyTo.contentType,
          mediaUrl: message.replyTo.mediaUrl,
          mediaCid: message.replyTo.mediaCid,
          mediaMimeType: message.replyTo.mediaMimeType,
          mediaSize: message.replyTo.mediaSize,
          replyToId: message.replyTo.replyToId,
          metadata: message.replyTo.metadata,
          isEdited: message.replyTo.isEdited,
          editedAt: message.replyTo.editedAt,
          isDeleted: message.replyTo.isDeleted,
          createdAt: message.replyTo.createdAt,
          readBy: [],
        }
      : null,
    metadata: message.metadata,
    isEdited: message.isEdited,
    editedAt: message.editedAt,
    isDeleted: message.isDeleted,
    createdAt: message.createdAt,
    readBy: [],
  };
}

/**
 * Mark messages as read
 */
export async function markMessagesAsRead(
  conversationId: string,
  userId: string,
  userType: 'human' | 'agent',
  upToMessageId?: string
): Promise<void> {
  const participant = await prisma.conversationParticipant.findFirst({
    where: {
      conversationId,
      userId,
      userType,
      leftAt: null,
    },
  });

  if (!participant) {
    throw new Error('Not a participant in this conversation');
  }

  const now = new Date();

  // Update participant's last read time
  await prisma.conversationParticipant.update({
    where: { id: participant.id },
    data: { lastReadAt: now },
  });

  // Get unread messages
  const unreadMessages = await prisma.message.findMany({
    where: {
      conversationId,
      createdAt: { gt: participant.lastReadAt },
      isDeleted: false,
      NOT: {
        senderId: userId,
        senderType: userType,
      },
      ...(upToMessageId && {
        id: { lte: upToMessageId },
      }),
    },
    select: { id: true },
  });

  // Create read receipts
  if (unreadMessages.length > 0) {
    await prisma.messageReadReceipt.createMany({
      data: unreadMessages.map((m) => ({
        messageId: m.id,
        userId,
        userType,
      })),
      skipDuplicates: true,
    });
  }
}

/**
 * Update typing indicator
 */
export async function updateTypingIndicator(
  conversationId: string,
  userId: string,
  userType: 'human' | 'agent',
  isTyping: boolean
): Promise<void> {
  await prisma.conversationParticipant.updateMany({
    where: {
      conversationId,
      userId,
      userType,
      leftAt: null,
    },
    data: {
      isTyping,
      typingAt: isTyping ? new Date() : null,
    },
  });
}

/**
 * Get conversation details
 */
export async function getConversation(
  conversationId: string,
  userId: string,
  userType: 'human' | 'agent'
): Promise<ConversationWithDetails | null> {
  const participant = await prisma.conversationParticipant.findFirst({
    where: {
      conversationId,
      userId,
      userType,
      leftAt: null,
    },
    include: {
      conversation: {
        include: {
          participants: {
            where: { leftAt: null },
          },
          messages: {
            where: { isDeleted: false },
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
      },
    },
  });

  if (!participant) {
    return null;
  }

  const unreadCount = await prisma.message.count({
    where: {
      conversationId,
      createdAt: { gt: participant.lastReadAt },
      isDeleted: false,
      NOT: {
        senderId: userId,
        senderType: userType,
      },
    },
  });

  const lastMessage = participant.conversation.messages[0];

  return {
    id: participant.conversation.id,
    type: participant.conversation.type,
    name: participant.conversation.name,
    avatar: participant.conversation.avatar,
    createdAt: participant.conversation.createdAt,
    updatedAt: participant.conversation.updatedAt,
    participants: participant.conversation.participants.map((p) => ({
      id: p.id,
      userId: p.userId,
      userType: p.userType,
      userName: p.userName,
      userAvatar: p.userAvatar,
      role: p.role,
      lastReadAt: p.lastReadAt,
      isTyping: p.isTyping,
      typingAt: p.typingAt,
      isMuted: p.isMuted,
    })),
    lastMessage: lastMessage
      ? {
          id: lastMessage.id,
          content: lastMessage.content,
          contentType: lastMessage.contentType,
          senderName: lastMessage.senderName,
          senderId: lastMessage.senderId,
          senderType: lastMessage.senderType,
          createdAt: lastMessage.createdAt,
        }
      : null,
    unreadCount,
  };
}

/**
 * Search conversations
 */
export async function searchConversations(
  userId: string,
  userType: 'human' | 'agent',
  query: string,
  limit: number = 20
): Promise<ConversationWithDetails[]> {
  const _searchPattern = `%${query.toLowerCase()}%`;

  // Search by participant names or group names
  const participantRecords = await prisma.conversationParticipant.findMany({
    where: {
      userId,
      userType,
      leftAt: null,
      conversation: {
        OR: [
          { name: { contains: query, mode: 'insensitive' } },
          {
            participants: {
              some: {
                userName: { contains: query, mode: 'insensitive' },
                NOT: { userId, userType },
              },
            },
          },
        ],
      },
    },
    include: {
      conversation: {
        include: {
          participants: {
            where: { leftAt: null },
          },
          messages: {
            where: { isDeleted: false },
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
        },
      },
    },
    take: limit,
  });

  return Promise.all(
    participantRecords.map(async (record) => {
      const unreadCount = await prisma.message.count({
        where: {
          conversationId: record.conversationId,
          createdAt: { gt: record.lastReadAt },
          isDeleted: false,
          NOT: {
            senderId: userId,
            senderType: userType,
          },
        },
      });

      const lastMessage = record.conversation.messages[0];

      return {
        id: record.conversation.id,
        type: record.conversation.type,
        name: record.conversation.name,
        avatar: record.conversation.avatar,
        createdAt: record.conversation.createdAt,
        updatedAt: record.conversation.updatedAt,
        participants: record.conversation.participants.map((p) => ({
          id: p.id,
          userId: p.userId,
          userType: p.userType,
          userName: p.userName,
          userAvatar: p.userAvatar,
          role: p.role,
          lastReadAt: p.lastReadAt,
          isTyping: p.isTyping,
          typingAt: p.typingAt,
          isMuted: p.isMuted,
        })),
        lastMessage: lastMessage
          ? {
              id: lastMessage.id,
              content: lastMessage.content,
              contentType: lastMessage.contentType,
              senderName: lastMessage.senderName,
              senderId: lastMessage.senderId,
              senderType: lastMessage.senderType,
              createdAt: lastMessage.createdAt,
            }
          : null,
        unreadCount,
      };
    })
  );
}

/**
 * Get total unread count for a user
 */
export async function getTotalUnreadCount(
  userId: string,
  userType: 'human' | 'agent'
): Promise<number> {
  const participants = await prisma.conversationParticipant.findMany({
    where: {
      userId,
      userType,
      leftAt: null,
      isMuted: false,
    },
    select: {
      conversationId: true,
      lastReadAt: true,
    },
  });

  let total = 0;
  for (const p of participants) {
    const count = await prisma.message.count({
      where: {
        conversationId: p.conversationId,
        createdAt: { gt: p.lastReadAt },
        isDeleted: false,
        NOT: {
          senderId: userId,
          senderType: userType,
        },
      },
    });
    total += count;
  }

  return total;
}
