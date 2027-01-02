import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { ApiError } from '@/api/errors';
import type { StudentDocument } from '@/api/types';
import type { LoadStatus } from '@/ui/states';

import { stageOf } from './status';

const FIRST_WAIT_MS = 3_000;
const LONGEST_WAIT_MS = 30_000;

type State = { status: LoadStatus; items: readonly StudentDocument[]; error: ApiError | null };

/**
 * The student's documents. While the screen is open and something is still
 * being checked or read, it asks again, less and less often.
 */
export function useDocuments(list: () => Promise<readonly StudentDocument[]>) {
  const [state, setState] = useState<State>({ status: 'loading', items: [], error: null });
  const [version, setVersion] = useState(0);
  const loaded = useRef(false);

  const reload = useCallback(() => {
    if (!loaded.current) setState({ status: 'loading', items: [], error: null });
    setVersion((v) => v + 1);
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let wait = FIRST_WAIT_MS;
      let working = true;
      const again = () => {
        timer = setTimeout(run, wait);
        wait = Math.min(wait * 2, LONGEST_WAIT_MS);
      };
      const run = async () => {
        try {
          const items = await list();
          if (!active) return;
          loaded.current = true;
          setState({ status: 'ready', items, error: null });
          working = items.some((d) => stageOf(d.ingestion).state === 'working');
          if (working) again();
        } catch (e) {
          if (!active) return;
          const error = e instanceof ApiError ? e : new ApiError('INTERNAL_ERROR', 'Something went wrong. Please try again.', null, null);
          // A failed refresh keeps what is on screen; only a first load shows the failure.
          if (loaded.current) {
            if (working) again();
            return;
          }
          setState({ status: error.isNetwork ? 'offline' : 'error', items: [], error });
        }
      };
      void run();
      return () => {
        active = false;
        clearTimeout(timer);
      };
      // `version` restarts the load after an upload or a retry.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [list, version]),
  );

  return { ...state, reload };
}
