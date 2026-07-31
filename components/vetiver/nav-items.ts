import {
  LayoutDashboard,
  Compass,
  Users,
  BarChart3,
  CalendarDays,
  PenLine,
  Library,
  Image,
  BookOpen,
  LineChart,
  Settings,
  MessageSquare,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Только для администратора */
  adminOnly?: boolean;
};

/** Карта разделов — по разделу 12.2 ТЗ и ARCHITECTURE.md (раздел 4). */
export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/strategy", label: "Стратегия", icon: Compass },
  { href: "/competitors", label: "Конкуренты", icon: Users },
  { href: "/competitors/analysis", label: "Анализ конкурентов", icon: BarChart3 },
  { href: "/plan", label: "Контент-план", icon: CalendarDays },
  { href: "/create", label: "Создание контента", icon: PenLine },
  { href: "/library", label: "Библиотека", icon: Library },
  { href: "/media", label: "Медиа", icon: Image },
  { href: "/knowledge", label: "База знаний", icon: BookOpen },
  { href: "/analytics", label: "Аналитика", icon: LineChart },
  { href: "/settings", label: "Настройки", icon: Settings },
  { href: "/chat", label: "AI-чат", icon: MessageSquare },
];
