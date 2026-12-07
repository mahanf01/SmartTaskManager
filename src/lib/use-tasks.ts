"use client";

import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "./api-client";
import type { TaskDto } from "./task-types";

/**
 * Lädt eine Aufgabenliste und stellt `change` bereit: führt eine Änderung aus und
 * lädt danach neu, damit die Liste sofort wieder richtig sortiert ist (US5).
 */
export function useTasks(buildUrl: () => string) {
  const [tasks, setTasks] = useState<TaskDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    api<{ tasks: TaskDto[] }>(buildUrl())
      .then((data) => active && setTasks(data.tasks))
      .catch((err) => active && setError(errorMessage(err)));
    return () => {
      active = false;
    };
    // buildUrl wird bei jedem Laden neu aufgerufen, damit `today` nach Mitternacht stimmt
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  const change = useCallback(async (action: () => Promise<unknown>): Promise<boolean> => {
    setError(null);
    try {
      await action();
      setVersion((v) => v + 1);
      return true;
    } catch (err) {
      setError(errorMessage(err));
      return false;
    }
  }, []);

  return { tasks, error, change };
}
