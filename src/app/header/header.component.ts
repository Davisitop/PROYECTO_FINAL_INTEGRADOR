import { Component, EventEmitter, Output, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.css']
})
export class HeaderComponent {
  @Input() user: any = null;
  @Input() currentDate: Date = new Date();
  @Input() currentView: 'dashboard' | 'reports' | 'events' | 'admin-users' | 'admin-reports' | 'admin-pdf' = 'dashboard';
  @Output() signIn = new EventEmitter<void>();
  @Output() register = new EventEmitter<void>();
  @Output() logout = new EventEmitter<void>();
  @Output() viewChange = new EventEmitter<'dashboard' | 'reports' | 'events' | 'admin-users' | 'admin-reports' | 'admin-pdf'>();

  openSignIn() {
    this.signIn.emit();
  }

  openRegister() {
    this.register.emit();
  }

  onLogout() {
    this.logout.emit();
  }

  switchView(view: 'dashboard' | 'reports' | 'events' | 'admin-users' | 'admin-reports' | 'admin-pdf') {
    this.viewChange.emit(view);
  }
}
