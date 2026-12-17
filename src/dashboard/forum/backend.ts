// The forum talks to the server through this one file.
import { supabaseApi } from './supabaseApi';
import type { ForumApi } from './types';

export const api: ForumApi = supabaseApi;
// yk-eof
