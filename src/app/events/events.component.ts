import { ChangeDetectorRef, Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject } from 'rxjs';
import { takeUntil, finalize } from 'rxjs/operators';
import { IrrigationEventRecord, IrrigationEventService } from '../irrigation-event.service';

@Component({
  selector: 'app-events',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './events.component.html',
  styleUrls: ['./events.component.css']
})
export class EventsComponent implements OnInit, OnDestroy {
  events: IrrigationEventRecord[] = [];
  filteredEvents: IrrigationEventRecord[] = [];
  selectedType: '' | 'irrigation' | 'mode' | 'rain' | 'decision' | 'system' = '';
  dateFrom = '';
  dateTo = '';
  loading = false;
  error = '';

  private destroy$ = new Subject<void>();

  constructor(private irrigationEventService: IrrigationEventService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.loadEvents();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadEvents(): void {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      this.error = 'Inicia sesion para consultar eventos.';
      return;
    }

    try {
      const user = JSON.parse(userStr) as Record<string, string>;
      const userId = user['id'] || user['_id'];
      if (!userId) {
        this.error = 'Usuario invalido.';
        return;
      }

      this.loading = true;
      this.error = '';
      this.irrigationEventService
        .getEvents({ userId, limit: 300 })
        .pipe(
          takeUntil(this.destroy$),
          finalize(() => {
            this.loading = false;
            this.cdr.detectChanges();
          })
        )
        .subscribe({
          next: (data) => {
            this.events = data || [];
            this.applyFilters();
            this.cdr.detectChanges();
          },
          error: (e) => {
            this.error = e?.error?.message || 'No se pudieron cargar los eventos.';
            this.cdr.detectChanges();
          }
        });
    } catch (_e) {
      this.error = 'Error al leer sesion.';
    }
  }

  applyFilters(): void {
    let filtered = [...this.events];
    if (this.selectedType) {
      filtered = filtered.filter((e) => e.type === this.selectedType);
    }
    if (this.dateFrom) {
      filtered = filtered.filter((e) => this.toLocalDate(new Date(e.timestamp)) >= this.dateFrom);
    }
    if (this.dateTo) {
      filtered = filtered.filter((e) => this.toLocalDate(new Date(e.timestamp)) <= this.dateTo);
    }
    this.filteredEvents = filtered;
  }

  clearFilters(): void {
    this.selectedType = '';
    this.dateFrom = '';
    this.dateTo = '';
    this.applyFilters();
  }

  toneClass(event: IrrigationEventRecord): string {
    if (event.type === 'rain') return 'event-tone-rain';
    if (event.type === 'mode') return 'event-tone-mode';
    if (event.type === 'decision') return 'event-tone-decision';
    if (event.type === 'irrigation') return 'event-tone-irrigation';
    return 'event-tone-system';
  }

  private toLocalDate(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
}
