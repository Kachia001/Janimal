import {
  LayoutDashboard,
  MessagesSquare,
  ClipboardList,
  UsersRound,
  PawPrint,
  MessageSquareText,
} from '@lucide/vue'

export const ADMIN_MENU = [
  { to: '/admin', title: '운영 현황', icon: LayoutDashboard },
  { to: '/admin/chat', title: '상담 채팅', icon: MessagesSquare },
  { to: '/admin/applications', title: '입양 신청', icon: ClipboardList },
  { to: '/admin/users', title: '이용자 관리', icon: UsersRound },
  { to: '/admin/animals', title: '동물 관리', icon: PawPrint },
  { to: '/admin/greeting', title: '채팅 인사말 설정', icon: MessageSquareText },
]
