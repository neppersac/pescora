import { useSyncExternalStore } from 'react'
import { getAllLoteReviews, subscribeToLoteReviews } from '../services/reviewService'

export default function useLoteReviews() {
  return useSyncExternalStore(subscribeToLoteReviews, getAllLoteReviews, getAllLoteReviews)
}
