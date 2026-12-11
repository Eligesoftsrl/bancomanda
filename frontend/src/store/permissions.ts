import { useAuthStore } from './authStore';

export type Section = 'orders' | 'menu' | 'dishes' | 'customers' | 'reports';

export const SECTIONS: { id: Section; label: string; icon: string; route: string; path: string }[] = [
  { id: 'orders', label: 'Ordini', icon: 'receipt', route: 'index', path: '/' },
  { id: 'menu', label: 'Menu', icon: 'restaurant', route: 'menu', path: '/menu' },
  { id: 'dishes', label: 'Piatti', icon: 'fast-food', route: 'dishes', path: '/dishes' },
  { id: 'customers', label: 'Clienti', icon: 'people', route: 'customers', path: '/customers' },
  { id: 'reports', label: 'Report e cucina', icon: 'bar-chart', route: 'reports', path: '/reports' },
];

export const sectionOfRoute = (route: string) => SECTIONS.find((s) => s.route === route)?.id;

// Il titolare vede tutto; il team solo ciò che ha scelto il titolare (il server applica le stesse regole)
export const usePermissions = () => {
  const user = useAuthStore((s) => s.user);
  const isOwner = user?.role !== 'staff';
  const allowed = isOwner ? SECTIONS.map((s) => s.id) : ((user?.permissions?.sections || []) as Section[]);
  return {
    isOwner,
    revenue: isOwner || !!user?.permissions?.revenue,
    cashCollect: isOwner || !!user?.permissions?.cashCollect,
    can: (s?: Section) => !s || allowed.includes(s),
    firstPath: SECTIONS.find((s) => allowed.includes(s.id))?.path || '/',
  };
};
