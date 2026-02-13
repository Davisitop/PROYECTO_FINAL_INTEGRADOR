import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-gauge',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './gauge.component.html',
  styleUrls: ['./gauge.component.css']
})
export class GaugeComponent {
  @Input() value: number = 0;
  @Input() label: string = '';
  @Input() unit: string = '';
  @Input() min: number = 0;
  @Input() max: number = 100;
  @Input() statusText: string = '';
  @Input() tone: 'optimal' | 'warning' | 'critical' = 'optimal';
  Math = Math;
  radius = 40;

  get circumference() {
    return 2 * Math.PI * this.radius;
  }

  get boundedValue(): number {
    return Math.max(this.min, Math.min(this.value, this.max));
  }

  get progress(): number {
    if (this.max <= this.min) {
      return 0;
    }
    return (this.boundedValue - this.min) / (this.max - this.min);
  }

  get dashOffset() {
    return this.circumference * (1 - this.progress);
  }

  get strokeColor(): string {
    if (this.tone === 'critical') {
      return '#dc2626';
    }
    if (this.tone === 'warning') {
      return '#d97706';
    }
    return '#16a34a';
  }

  get textColor(): string {
    if (this.tone === 'critical') {
      return '#991b1b';
    }
    if (this.tone === 'warning') {
      return '#92400e';
    }
    return '#166534';
  }

  get cardClass(): string {
    if (this.tone === 'critical') {
      return 'tone-critical';
    }
    if (this.tone === 'warning') {
      return 'tone-warning';
    }
    return 'tone-optimal';
  }
}
