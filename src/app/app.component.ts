import { DOCUMENT } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'hub-root',
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
export class AppComponent {
  constructor() {
    const doc = inject(DOCUMENT);
    try {
      const theme = doc.defaultView?.localStorage.getItem('DSTEMA');
      if (theme === 'D' || theme === 'L') {
        doc.documentElement.dataset['theme'] = theme === 'D' ? 'dark' : 'light';
      }
    } catch {
      // Sem armazenamento disponível, o CSS segue o tema do sistema.
    }
  }
}
