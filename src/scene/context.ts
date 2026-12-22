import { createContext, use } from 'react';
import type { SceneEngine } from './engine';

export const EngineContext = createContext<SceneEngine | null>(null);
export const useEngine = (): SceneEngine | null => use(EngineContext);
