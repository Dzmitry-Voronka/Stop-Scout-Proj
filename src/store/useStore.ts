import { container } from '../di/container';
import { createAppStore } from './createAppStore';

// The one global store of the app. Components read small parts of it with selectors, for example
// useStore((state) => state.favoriteStops), so they re-render only when that part changes.
export const useStore = createAppStore(container.stopRepository);
