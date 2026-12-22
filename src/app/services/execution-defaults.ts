import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Recurrence, ScheduleBrowser, scheduleBrowsers, scheduleRecurrences } from '../models/workspace.models';

interface ExecutionPreferences {
  browser: ScheduleBrowser;
  recurrence: Recurrence;
}

const storageKey = 'hub.executionDefaults';

@Injectable({ providedIn: 'root' })
export class ExecutionDefaults {
  private readonly document = inject(DOCUMENT);

  read(): ExecutionPreferences {
    let saved: Partial<ExecutionPreferences> | null = null;
    try {
      saved = JSON.parse(this.document.defaultView?.localStorage.getItem(storageKey) ?? 'null');
    } catch {
      // An unavailable or invalid preference should not prevent opening the form.
    }
    return {
      browser: scheduleBrowsers.find((browser) => browser === saved?.browser) ?? 'CHROME',
      recurrence: scheduleRecurrences.find((recurrence) => recurrence === saved?.recurrence) ?? 'ONCE',
    };
  }

  save(preferences: ExecutionPreferences): boolean {
    try {
      const storage = this.document.defaultView?.localStorage;
      if (!storage) return false;
      storage.setItem(storageKey, JSON.stringify(preferences));
      return true;
    } catch {
      return false;
    }
  }
}
