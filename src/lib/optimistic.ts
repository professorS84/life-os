import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { toast } from './toast'

/**
 * The one mutation pattern of the app:
 * 1. apply `update` to the cached list immediately, 2. call the repository function,
 * 3. on error roll the cache back and show `errorMessage`, 4. always refetch to converge with the server.
 * `invalidate` lists other keys that depend on the change (e.g. balances computed in SQL); they are refetched too.
 * Mutations are not retried: a rejected write (constraint, trigger) rolls back once and shows the error.
 */
export function useOptimisticMutation<TVars, TCache, TData = unknown>(options: {
  queryKey: QueryKey
  mutationFn: (vars: TVars) => Promise<TData>
  update: (cached: TCache, vars: TVars) => TCache
  errorMessage: string
  onSuccess?: (data: TData, vars: TVars) => void
  invalidate?: QueryKey[]
}) {
  const queryClient = useQueryClient()
  const { queryKey } = options
  return useMutation({
    mutationFn: options.mutationFn,
    onMutate: async (vars: TVars) => {
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData<TCache>(queryKey)
      if (previous !== undefined) queryClient.setQueryData(queryKey, options.update(previous, vars))
      return { previous }
    },
    onError: (_error, _vars, context) => {
      if (context?.previous !== undefined) queryClient.setQueryData(queryKey, context.previous)
      toast(options.errorMessage, { tone: 'error' })
    },
    onSuccess: options.onSuccess,
    onSettled: () =>
      Promise.all(
        [queryKey, ...(options.invalidate ?? [])].map((key) =>
          queryClient.invalidateQueries({ queryKey: key }),
        ),
      ),
  })
}
