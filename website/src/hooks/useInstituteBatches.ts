import { useQuery } from '@tanstack/react-query';
import { orgApi } from '../lib/orgApi';
import { useAuthStore } from '../stores/authStore';

export function useInstituteBatches() {
  const userId = useAuthStore((state) => state.user?.id);
  const orgId = useAuthStore((state) => state.organization?.id);
  const role = useAuthStore((state) => state.organization?.role);
  return useQuery({
    queryKey: ['institute-batches', orgId, userId, role],
    queryFn: ({ signal }) => orgApi.getBatches(signal),
    enabled: Boolean(userId && orgId),
  });
}
